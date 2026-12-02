"use server";

import { redirect } from "next/navigation";

import { assertRole } from "@/lib/auth";
import { fieldErrorsFrom, formValues, type FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

import { accessRequestSchema } from "./schema";

/**
 * A student asks to become an organiser. Only the reason is sent: who is
 * asking comes from the session and the status starts as pending (both set
 * by the database). Approval is admin-only, outside the app.
 */
export async function requestOrganiserAccess(_prev: FormState, formData: FormData): Promise<FormState> {
  await assertRole("student");
  const raw = formValues(formData);
  const values = { reason: raw.reason ?? "" };
  const parsed = accessRequestSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.from("organiser_access_requests").insert({ reason: parsed.data.reason });
  if (error?.code === "23505") return { message: "You've already sent a request.", values };
  if (error) return { message: "Could not send your request. Please try again.", values };

  redirect("/organiser-access?sent=1");
}
