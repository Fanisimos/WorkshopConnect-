import type { getWorkshopAttendance } from "@/features/attendance/queries";
import { shortName } from "@/lib/names";

export type LiveCheckIns = {
  count: number;
  /** Most recent first, at most 8, names shortened for a projected screen. */
  arrivals: { id: string; name: string; at: string }[];
};

export const LIVE_ARRIVALS = 8;

export function toLive(rows: Awaited<ReturnType<typeof getWorkshopAttendance>>): LiveCheckIns {
  return {
    count: rows.length,
    arrivals: rows
      .slice(-LIVE_ARRIVALS)
      .reverse()
      .map((r) => ({
        id: r.id,
        name: shortName(r.student?.full_name ?? ""),
        at: r.checked_in_at,
      })),
  };
}
