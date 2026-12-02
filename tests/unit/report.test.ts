import { describe, expect, it } from "vitest";

import { buildImpactReport, formatHours, formatPercent, parsePeriod, toCsv } from "@/features/insights/report";

const now = new Date("2026-12-02T12:00:00Z");
const w = (id: string, starts_at: string, status = "completed") => ({ id, title: `Workshop ${id}`, starts_at, status, attendanceCount: 0 });

const workshops = [
  w("a", "2026-11-12T14:00:00Z"),
  w("b", "2026-11-26T14:00:00Z", "published"),
  w("old", "2026-06-01T10:00:00Z"),
  w("draft", "2026-11-20T10:00:00Z", "draft"),
  w("cancelled", "2026-11-21T10:00:00Z", "cancelled"),
  w("future", "2026-12-20T10:00:00Z", "published"),
];
const attendance = [
  { workshop_id: "a", student_id: "s1" },
  { workshop_id: "a", student_id: "s2" },
  { workshop_id: "a", student_id: "s3" },
  { workshop_id: "a", student_id: "s4" },
  { workshop_id: "b", student_id: "s1" },
  { workshop_id: "b", student_id: "s5" },
  { workshop_id: "old", student_id: "s9" },
];
const feedback = [
  { workshop_id: "a", rating: 4 },
  { workshop_id: "a", rating: 2 },
  { workshop_id: "b", rating: 5 },
];
const pulse = [
  { workshop_id: "a", confidence_before: 2, confidence_after: 4, support_topic: "SQL JOINs" },
  { workshop_id: "b", confidence_before: 3, confidence_after: 3, support_topic: "sql joins" },
];
const requests = [
  { workshop_id: "a", topic: "SQL JOINs", status: "fulfilled" as const, created_at: "2026-11-12T15:00:00Z", fulfilled_at: "2026-11-13T15:00:00Z" },
  { workshop_id: "a", topic: "GROUP BY", status: "fulfilled" as const, created_at: "2026-11-12T15:00:00Z", fulfilled_at: "2026-11-12T17:00:00Z" },
  { workshop_id: "b", topic: "GROUP BY", status: "pending" as const, created_at: "2026-11-26T15:00:00Z", fulfilled_at: null },
];

describe("buildImpactReport", () => {
  const input = { workshops, attendance, feedback, pulse, requests, now };

  it("counts only workshops that have taken place (no drafts, cancelled or future)", () => {
    const r = buildImpactReport({ ...input, period: "all" });
    expect(r.workshopsHeld).toBe(3);
    expect(r.rows.map((x) => x.id)).toEqual(["b", "a", "old"]); // newest first
  });

  it("limits everything to the chosen period", () => {
    const r = buildImpactReport({ ...input, period: "30d" });
    expect(r.workshopsHeld).toBe(2);
    expect(r.checkIns).toBe(6);
    expect(r.studentsReached).toBe(5);
    expect(r.returningStudents).toBe(1); // s1 came to both
  });

  it("computes response rates, ratings and confidence change", () => {
    const r = buildImpactReport({ ...input, period: "30d" });
    expect(r.feedbackRate).toBeCloseTo(3 / 6);
    expect(r.feedback.average).toBeCloseTo(11 / 3);
    expect(r.pulseRate).toBeCloseTo(2 / 6);
    expect(r.pulse.averageChange).toBe(1);
    expect(r.rows.find((x) => x.id === "a")).toMatchObject({ attended: 4, ratings: 2, averageRating: 3, averageChange: 2 });
  });

  it("reports requests answered and the median time to answer", () => {
    const r = buildImpactReport({ ...input, period: "30d" });
    expect(r.requests).toEqual({ total: 3, fulfilled: 2, open: 1, medianHoursToFulfil: 13 }); // 24 h and 2 h
  });

  it("groups topics across workshops and counts the workshops they came up in", () => {
    const r = buildImpactReport({ ...input, period: "30d" });
    const joins = r.topics.find((t) => t.key === "sql joins")!;
    expect(joins.total).toBe(3);
    expect(joins.workshops).toBe(2);
  });

  it("handles no data", () => {
    const r = buildImpactReport({ workshops: [], attendance: [], feedback: [], pulse: [], requests: [], now, period: "all" });
    expect(r.feedbackRate).toBeNull();
    expect(r.requests.medianHoursToFulfil).toBeNull();
  });
});

describe("report formatting", () => {
  it("parses unknown periods as all time", () => {
    expect(parsePeriod("90d")).toBe("90d");
    expect(parsePeriod("forever")).toBe("all");
    expect(parsePeriod(undefined)).toBe("all");
  });

  it("formats percentages and durations", () => {
    expect(formatPercent(0.5)).toBe("50%");
    expect(formatPercent(null)).toBe("–");
    expect(formatHours(0.5)).toBe("under an hour");
    expect(formatHours(1)).toBe("1 hour");
    expect(formatHours(13)).toBe("13 hours");
    expect(formatHours(72)).toBe("3 days");
  });

  it("writes CSV with quoting and blocks spreadsheet formulas", () => {
    expect(toCsv([["Title", "Rating"], ['SQL, "JOINs"', 4.5], ["=HYPERLINK(1)", null], [-0.5, "-x"]])).toBe(
      'Title,Rating\r\n"SQL, ""JOINs""",4.5\r\n\'=HYPERLINK(1),\r\n-0.5,\'-x\r\n',
    );
  });
});
