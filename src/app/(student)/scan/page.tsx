import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

import { PageHeader } from "@/components/ui/card";
import { QrScanner } from "@/features/attendance/qr-scanner";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Scan to check in" };

/**
 * In-app QR scanner. Scanning here keeps the student in the browser they're
 * already logged in to, so check-in needs no second login.
 */
export default async function ScanPage() {
  // QR codes point at the configured site URL; also accept the host serving
  // this page (e.g. a preview deploy). Nothing else is ever followed.
  const allowedHosts = [...new Set([new URL(env.siteUrl).host, (await headers()).get("host") ?? ""].filter(Boolean))];

  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Scan to check in" description="Scanning here keeps you logged in, so you're checked in straight away." />
      <QrScanner allowedHosts={allowedHosts} />
      <p className="mt-6 text-center text-xs text-ink-muted">
        Camera not working? Your phone&apos;s camera app can scan the code too. Or{" "}
        <Link href="/dashboard" className="font-medium text-brand-700 hover:underline">
          go back to your dashboard
        </Link>
        .
      </p>
    </div>
  );
}
