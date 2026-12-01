"use server";

import { redirect } from "next/navigation";

import { getCurrentUser, homePathFor, safeNextPath } from "@/lib/auth";
import { env } from "@/lib/env";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

import { forgotPasswordSchema, resetPasswordSchema, signInSchema, signUpSchema } from "./schema";

type AuthError = { code?: string; status?: number; name?: string } | null | undefined;

/** Supabase couldn't be reached at all (e.g. the free-tier project is paused). */
function isUnreachable(error: AuthError): boolean {
  return Boolean(error && (error.status === 0 || error.name === "AuthRetryableFetchError"));
}

/** Turn Supabase Auth errors into safe, helpful messages (no internal detail). */
function authErrorMessage(error: AuthError): string {
  if (isUnreachable(error)) return "We can't reach the login service right now. Please try again in a minute.";
  switch (error?.code) {
    case "invalid_credentials":
      return "Email or password is incorrect.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Try logging in instead.";
    case "weak_password":
      return "That password is too weak. Use at least 8 characters with a mix of letters and numbers.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many attempts. Please wait a minute and try again.";
    case "email_not_confirmed":
      return "Please confirm your email address before logging in.";
    case "same_password":
      return "Choose a password that's different from your current one.";
    default:
      return "Something went wrong. Please try again.";
  }
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formValues(formData);
  const values = { email: raw.email ?? "" }; // never echo the password back
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    return { message: authErrorMessage(error), values };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  redirect(safeNextPath(raw.next) ?? homePathFor(profile?.role ?? "student"));
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formValues(formData);
  const values = { fullName: raw.fullName ?? "", email: raw.email ?? "" };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    // full_name is copied into profiles by a database trigger.
    // A "role" here would be ignored: every new account is a student.
    options: { data: { full_name: parsed.data.fullName } },
  });
  if (error) {
    return { message: authErrorMessage(error), values };
  }

  if (!data.session) {
    // Email confirmation is enabled on this Supabase project.
    return {
      ok: true,
      message: "Account created. Check your email to confirm your address, then log in.",
    };
  }

  redirect(safeNextPath(raw.next) ?? "/dashboard");
}

export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formValues(formData);
  const values = { email: raw.email ?? "" };
  const parsed = forgotPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${env.siteUrl}/auth/confirm?next=/reset-password`,
  });
  // Report outages and rate limits, but otherwise give the same answer whether
  // or not the account exists, so nobody can find out which emails are registered.
  if (error && (isUnreachable(error) || error.code?.startsWith("over_"))) {
    return { message: authErrorMessage(error), values };
  }
  return { ok: true, message: "If an account exists for that email, we've sent a link to reset your password." };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const parsed = resetPasswordSchema.safeParse(formValues(formData));
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) }; // never echo passwords back
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { message: authErrorMessage(error) };
  return { ok: true, message: "Your password has been changed." };
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
