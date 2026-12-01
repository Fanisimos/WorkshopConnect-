import { env } from "@/lib/env";

/** "Need help? Email …" — renders nothing unless NEXT_PUBLIC_SUPPORT_EMAIL is set. */
export function SupportLink({ className }: { className?: string }) {
  if (!env.supportEmail) return null;
  return (
    <p className={className}>
      Need help?{" "}
      <a href={`mailto:${env.supportEmail}`} className="font-medium text-brand-700 hover:underline">
        {env.supportEmail}
      </a>
    </p>
  );
}
