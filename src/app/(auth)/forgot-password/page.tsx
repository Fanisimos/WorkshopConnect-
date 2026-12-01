import type { Metadata } from "next";

import { Alert } from "@/components/ui/alert";
import { ForgotPasswordForm } from "@/features/auth/password-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const params = await searchParams;

  return (
    <>
      <h1 className="text-xl font-semibold text-ink">Reset your password</h1>
      <p className="mt-1 mb-6 text-sm text-ink-muted">
        Enter the email you signed up with and we&apos;ll send you a link to choose a new password.
      </p>
      {params.error === "link" && (
        <Alert tone="error" className="mb-5">
          That link has expired or was already used. Links work once, on the device where you asked for them. Request a
          new one below.
        </Alert>
      )}
      <ForgotPasswordForm />
    </>
  );
}
