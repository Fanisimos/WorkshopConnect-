import type { Metadata } from "next";
import Link from "next/link";

import { SupportLink } from "@/components/layout/support-link";
import { Alert } from "@/components/ui/alert";
import { Card, PageHeader } from "@/components/ui/card";
import { AccessRequestForm } from "@/features/access/access-form";
import { getMyAccessRequest } from "@/features/access/queries";
import { formatDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Request organiser access" };

/** Students (e.g. staff who signed up normally) ask an admin for organiser access. */
export default async function OrganiserAccessPage({ searchParams }: PageProps<"/organiser-access">) {
  const [request, { sent }] = await Promise.all([getMyAccessRequest(), searchParams]);

  return (
    <div className="mx-auto max-w-2xl">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm">
        <Link href="/dashboard" className="text-ink-muted hover:text-ink">
          ← Back to dashboard
        </Link>
      </nav>
      <PageHeader
        title="Request organiser access"
        description="Organiser accounts are for staff who run workshops. They can create workshops, show check-in QR codes and see feedback."
      />

      {!request ? (
        <Card className="p-5 sm:p-6">
          <p className="mb-5 text-sm text-ink-muted">
            An administrator checks every request before giving access, so students&apos; feedback only ever goes to real
            organisers.
          </p>
          <AccessRequestForm />
        </Card>
      ) : request.status === "pending" ? (
        <Alert tone={sent ? "success" : "info"} title={sent ? "Request sent" : "Request waiting for approval"}>
          You asked on {formatDate(request.created_at)}. An administrator will check it. Once it&apos;s approved, you&apos;ll
          see the organiser pages the next time you open Workshop Connect+.
        </Alert>
      ) : request.status === "declined" ? (
        <Alert tone="warning" title="Request not approved">
          Your request wasn&apos;t approved. If you think this is a mistake, please get in touch.
          <SupportLink className="mt-2" />
        </Alert>
      ) : (
        <Alert tone="success" title="Request approved">
          Reload the page to open the organiser pages.
        </Alert>
      )}
    </div>
  );
}
