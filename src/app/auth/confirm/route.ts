import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { safeNextPath } from "@/lib/paths";
import { createClient } from "@/lib/supabase/server";

// Only the email-link types this app sends.
const ALLOWED_TYPES: EmailOtpType[] = ["recovery", "signup", "email"];

/**
 * Landing point for links in Supabase emails (password reset).
 * Accepts both formats Supabase can send:
 *  - ?code=…            (default template, PKCE: works in the browser that asked for the link)
 *  - ?token_hash=…&type= (custom template: works on any device; see README)
 * On success the user has a session and is sent on to `next`.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next")) ?? "/";
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type && ALLOWED_TYPES.includes(type)) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }

  redirect(ok ? next : "/forgot-password?error=link");
}
