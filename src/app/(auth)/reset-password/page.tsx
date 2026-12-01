import type { Metadata } from "next";

import { ResetPasswordForm } from "@/features/auth/password-forms";
import { homePathFor, requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose a new password" };

/** Reached from the reset email (which signs the user in) or while logged in. */
export default async function ResetPasswordPage() {
  const user = await requireUser();

  return (
    <>
      <h1 className="text-xl font-semibold text-ink">Choose a new password</h1>
      <p className="mt-1 mb-6 text-sm text-ink-muted">
        For <span className="font-medium text-ink">{user.email ?? user.fullName}</span>.
      </p>
      <ResetPasswordForm homeHref={homePathFor(user.role)} />
    </>
  );
}
