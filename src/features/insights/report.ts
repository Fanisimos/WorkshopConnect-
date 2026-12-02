import { summariseFeedback, summarisePulse, topicDemand, type FeedbackSummary, type PulseSummary, type TopicDemand } from "./compute";

/**
 * Impact report: everything an organiser's department would want to show
 * about their workshops over a period. Pure function over rows that RLS has
 * already limited to the organiser's own workshops.
 */

export type ReportWorkshop = { id: string; title: string; starts_at: string; status: string; attendanceCount: number };
type AttendanceRow = { workshop_id: string; student_id: string };
type FeedbackRow = { workshop_id: string; rating: number };
type PulseRow = { workshop_id: string; confidence_before: number; confidence_after: number; support_topic: string | null };
type RequestRow = {
  workshop_id: string;
  topic: string | null;
  status: "pending" | "in_progress" | "fulfilled";
  created_at: string;
  fulfilled_at: string | null;
};

export const PERIODS = [
  { key: "all", label: "All time", days: null },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 90 days", days: 90 },
  { key: "12m", label: "Last 12 months", days: 365 },
] as const;
export type PeriodKey = (typeof PERIODS)[number]["key"];

export function parsePeriod(value: unknown): PeriodKey {
  return PERIODS.some((p) => p.key === value) ? (value as PeriodKey) : "all";
}

export type ReportRow = {
  id: string;
  title: string;
  starts_at: string;
  status: string;
  attended: number;
  ratings: number;
  averageRating: number | null;
  pulseResponses: number;
  averageChange: number | null;
  requests: number;
  openRequests: number;
};

export type ImpactReport = {
  workshopsHeld: number;
  checkIns: number;
  studentsReached: number;
  /** students who came to two or more of these workshops */
  returningStudents: number;
  feedback: FeedbackSummary;
  /** share of check-ins that left a rating, 0..1, or null with no check-ins */
  feedbackRate: number | null;
  pulse: PulseSummary;
  pulseRate: number | null;
  requests: { total: number; fulfilled: number; open: number; medianHoursToFulfil: number | null };
  topics: TopicDemand[];
  rows: ReportRow[];
};

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function buildImpactReport(input: {
  workshops: ReportWorkshop[];
  attendance: AttendanceRow[];
  feedback: FeedbackRow[];
  pulse: PulseRow[];
  requests: RequestRow[];
  now: Date;
  period: PeriodKey;
}): ImpactReport {
  const days = PERIODS.find((p) => p.key === input.period)?.days ?? null;
  const since = days === null ? null : input.now.getTime() - days * 24 * 60 * 60 * 1000;

  // Workshops that have actually taken place in the period.
  const held = input.workshops.filter((w) => {
    if (w.status === "draft" || w.status === "cancelled") return false;
    const start = new Date(w.starts_at).getTime();
    return start <= input.now.getTime() && (since === null || start >= since);
  });
  const ids = new Set(held.map((w) => w.id));
  const inPeriod = <T extends { workshop_id: string }>(rows: T[]) => rows.filter((r) => ids.has(r.workshop_id));

  const attendance = inPeriod(input.attendance);
  const feedback = inPeriod(input.feedback);
  const pulse = inPeriod(input.pulse);
  const requests = inPeriod(input.requests);

  const visits = new Map<string, number>();
  attendance.forEach((a) => visits.set(a.student_id, (visits.get(a.student_id) ?? 0) + 1));

  const hoursToFulfil = requests
    .filter((r) => r.status === "fulfilled" && r.fulfilled_at)
    .map((r) => (new Date(r.fulfilled_at!).getTime() - new Date(r.created_at).getTime()) / 3_600_000);

  const rows: ReportRow[] = [...held]
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at))
    .map((w) => {
      const f = feedback.filter((x) => x.workshop_id === w.id);
      const p = pulse.filter((x) => x.workshop_id === w.id);
      const r = requests.filter((x) => x.workshop_id === w.id);
      return {
        id: w.id,
        title: w.title,
        starts_at: w.starts_at,
        status: w.status,
        attended: attendance.filter((a) => a.workshop_id === w.id).length,
        ratings: f.length,
        averageRating: mean(f.map((x) => x.rating)),
        pulseResponses: p.length,
        averageChange: mean(p.map((x) => x.confidence_after - x.confidence_before)),
        requests: r.length,
        openRequests: r.filter((x) => x.status !== "fulfilled").length,
      };
    });

  const checkIns = attendance.length;
  return {
    workshopsHeld: held.length,
    checkIns,
    studentsReached: visits.size,
    returningStudents: [...visits.values()].filter((n) => n >= 2).length,
    feedback: summariseFeedback(feedback),
    feedbackRate: checkIns ? Math.min(1, feedback.length / checkIns) : null,
    pulse: summarisePulse(pulse),
    pulseRate: checkIns ? Math.min(1, pulse.length / checkIns) : null,
    requests: {
      total: requests.length,
      fulfilled: requests.filter((r) => r.status === "fulfilled").length,
      open: requests.filter((r) => r.status !== "fulfilled").length,
      medianHoursToFulfil: median(hoursToFulfil),
    },
    topics: topicDemand(pulse, requests),
    rows,
  };
}

/** "62%", or "–". */
export function formatPercent(value: number | null): string {
  return value === null ? "–" : `${Math.round(value * 100)}%`;
}

/** "under an hour", "5 hours", "3 days", or "–". */
export function formatHours(hours: number | null): string {
  if (hours === null) return "–";
  if (hours < 1) return "under an hour";
  if (hours < 48) {
    const h = Math.round(hours);
    return `${h} hour${h === 1 ? "" : "s"}`;
  }
  return `${Math.round(hours / 24)} days`;
}

/**
 * CSV for spreadsheets. Cells that start with = + - @ are prefixed with an
 * apostrophe so a spreadsheet never runs them as formulas (CSV injection).
 */
export function toCsv(rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    if (v === null) return "";
    let s = String(v);
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
