import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { buttonClasses } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { PrintButton } from "@/components/ui/print-button";
import { Stat } from "@/components/ui/stat";
import { formatChange, formatScore } from "@/features/insights/compute";
import { PulseDisclaimer } from "@/features/insights/panels";
import { getImpactReport } from "@/features/insights/queries";
import { formatHours, formatPercent, parsePeriod, PERIODS } from "@/features/insights/report";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Impact report" };

/**
 * One printable page summarising an organiser's workshops for the department
 * that funds them: reach, engagement, follow-up and what students still need.
 * Numbers only: no student names or comments.
 */
export default async function ImpactReportPage({ searchParams }: PageProps<"/organiser/report">) {
  const user = await requireRole("organiser");
  const period = parsePeriod((await searchParams).period);
  const periodLabel = PERIODS.find((p) => p.key === period)!.label;
  const report = await getImpactReport(user.id, period);
  const csvHref = `/organiser/report/csv?period=${period}`;

  return (
    <div className="space-y-8 print:space-y-6">
      <div className="hidden print:block">
        <p className="text-sm text-ink-muted">
          Workshop Connect+ · {user.fullName} · generated {formatDate(new Date().toISOString())}
        </p>
      </div>

      <PageHeader
        title="Impact report"
        description={`${periodLabel} · ${report.workshopsHeld} workshop${report.workshopsHeld === 1 ? "" : "s"} held. Numbers only: no student names or comments.`}
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <PrintButton />
            <a href={csvHref} className={buttonClasses("secondary")} download>
              Download CSV
            </a>
          </div>
        }
      />

      <nav aria-label="Report period" className="-mt-2 flex gap-1 overflow-x-auto print:hidden">
        {PERIODS.map((p) => (
          <Link
            key={p.key}
            href={p.key === "all" ? "/organiser/report" : `/organiser/report?period=${p.key}`}
            aria-current={period === p.key ? "page" : undefined}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap",
              period === p.key ? "bg-brand-50 text-brand-800" : "text-ink-muted hover:bg-slate-100 hover:text-ink",
            )}
          >
            {p.label}
          </Link>
        ))}
      </nav>

      {report.workshopsHeld === 0 ? (
        <EmptyState
          title="No workshops in this period"
          description="Published workshops appear here once they have started. Try a longer period."
        />
      ) : (
        <>
          <ReportSection title="Reach">
            <Stat label="Workshops held" value={report.workshopsHeld} />
            <Stat label="Check-ins" value={report.checkIns} />
            <Stat label="Students reached" value={report.studentsReached} hint="different students" />
            <Stat label="Returning students" value={report.returningStudents} hint="came to 2 or more" />
          </ReportSection>

          <ReportSection title="Engagement">
            <Stat
              label="Gave feedback"
              value={formatPercent(report.feedbackRate)}
              hint={`${report.feedback.count} of ${report.checkIns} check-ins`}
            />
            <Stat label="Average rating" value={`${formatScore(report.feedback.average)} / 5`} />
            <Stat
              label="Did the Learning Pulse"
              value={formatPercent(report.pulseRate)}
              hint={`${report.pulse.count} of ${report.checkIns} check-ins`}
            />
            <Stat
              label="Confidence change"
              value={formatChange(report.pulse.averageChange)}
              hint={`${report.pulse.increased} felt more confident`}
            />
          </ReportSection>

          <ReportSection title="Follow-up">
            <Stat
              label="Requests answered"
              value={`${report.requests.fulfilled} of ${report.requests.total}`}
              hint={report.requests.total ? formatPercent(report.requests.fulfilled / report.requests.total) : undefined}
            />
            <Stat label="Typical time to answer" value={formatHours(report.requests.medianHoursToFulfil)} hint="median" />
            <Stat label="Still open" value={report.requests.open} />
          </ReportSection>

          {report.pulse.count > 0 && <PulseDisclaimer />}

          <section aria-labelledby="needs-heading" className="break-inside-avoid">
            <Card className="p-5">
              <h2 id="needs-heading" className="font-semibold text-ink">
                What students still need help with
              </h2>
              <p className="text-sm text-ink-muted">Topics named in the Learning Pulse or in resource requests.</p>
              {report.topics.length === 0 ? (
                <p className="mt-4 text-sm text-ink-muted">No topics mentioned in this period.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <caption className="sr-only">Top learning needs</caption>
                    <thead className="text-xs tracking-wide text-ink-muted uppercase">
                      <tr>
                        <th scope="col" className="py-2 pr-3 font-medium">Topic</th>
                        <th scope="col" className="px-2 py-2 text-right font-medium sm:px-3">Mentions</th>
                        <th scope="col" className="px-2 py-2 text-right font-medium sm:px-3">Workshops</th>
                        <th scope="col" className="py-2 pl-2 text-right font-medium sm:pl-3">
                          Open<span className="sr-only sm:not-sr-only"> requests</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {report.topics.slice(0, 5).map((t) => (
                        <tr key={t.key}>
                          <th scope="row" className="py-2.5 pr-3 font-medium text-ink">{t.label}</th>
                          <td className="px-2 py-2.5 text-right tabular-nums sm:px-3">{t.total}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums sm:px-3">{t.workshops}</td>
                          <td className="py-2.5 pl-2 text-right tabular-nums sm:pl-3">{t.openRequests}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </section>

          <section aria-labelledby="workshops-heading">
            <Card className="p-5">
              <h2 id="workshops-heading" className="font-semibold text-ink">
                Workshop by workshop
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[36rem] text-left text-sm">
                  <caption className="sr-only">Results for each workshop, newest first</caption>
                  <thead className="text-xs tracking-wide text-ink-muted uppercase">
                    <tr>
                      <th scope="col" className="py-2 pr-3 font-medium">Workshop</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Checked in</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Rating</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Confidence</th>
                      <th scope="col" className="py-2 pl-3 text-right font-medium">Requests</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {report.rows.map((r) => (
                      <tr key={r.id} className="break-inside-avoid">
                        <th scope="row" className="py-2.5 pr-3 font-normal">
                          <Link href={`/organiser/workshops/${r.id}/insights`} className="font-medium text-ink hover:text-brand-800">
                            {r.title}
                          </Link>
                          <span className="block text-xs text-ink-muted">{formatDate(r.starts_at)}</span>
                        </th>
                        <td className="px-3 py-2.5 text-right tabular-nums">{r.attended}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatScore(r.averageRating)}
                          {r.ratings > 0 && <span className="text-xs text-ink-muted"> ({r.ratings})</span>}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{formatChange(r.averageChange)}</td>
                        <td className="py-2.5 pl-3 text-right tabular-nums">
                          {r.requests}
                          {r.openRequests > 0 && <span className="text-xs text-amber-800"> ({r.openRequests} open)</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

function ReportSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="break-inside-avoid">
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-ink-muted uppercase">{title}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 print:grid-cols-4">{children}</div>
    </section>
  );
}
