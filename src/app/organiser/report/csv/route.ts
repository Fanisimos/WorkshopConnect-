import { getImpactReport } from "@/features/insights/queries";
import { parsePeriod, toCsv } from "@/features/insights/report";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/dates";

const round = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);

/** One row per workshop held in the period, for spreadsheets. Owner's data only (RLS). */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "organiser") return new Response("Not authorised", { status: 403 });

  const period = parsePeriod(new URL(request.url).searchParams.get("period"));
  const report = await getImpactReport(user.id, period);

  const csv = toCsv([
    [
      "Date",
      "Workshop",
      "Status",
      "Checked in",
      "Ratings",
      "Average rating (1-5)",
      "Learning Pulse responses",
      "Average confidence change (self-reported)",
      "Requests",
      "Open requests",
    ],
    ...report.rows.map((r) => [
      formatDate(r.starts_at),
      r.title,
      r.status,
      r.attended,
      r.ratings,
      round(r.averageRating),
      r.pulseResponses,
      round(r.averageChange),
      r.requests,
      r.openRequests,
    ]),
  ]);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="workshop-impact-report-${period}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
