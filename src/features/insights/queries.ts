import "server-only";

import { getOrganiserWorkshops } from "@/features/workshops/queries";
import { createClient } from "@/lib/supabase/server";

import { buildImpactReport, type PeriodKey } from "./report";

/**
 * Everything the impact report needs, as the logged-in organiser. RLS limits
 * every table to their own workshops, so no filters are needed for privacy.
 * Only ids and numbers are read: no names or comments go into the report.
 */
export async function getImpactReport(organiserId: string, period: PeriodKey) {
  const supabase = await createClient();
  const [workshops, attendance, feedback, pulse, requests] = await Promise.all([
    getOrganiserWorkshops(organiserId),
    supabase.from("attendance").select("workshop_id, student_id"),
    supabase.from("feedback").select("workshop_id, rating"),
    supabase.from("learning_pulse_responses").select("workshop_id, confidence_before, confidence_after, support_topic"),
    supabase.from("resource_requests").select("workshop_id, topic, status, created_at, fulfilled_at"),
  ]);
  if (attendance.error || feedback.error || pulse.error || requests.error) throw new Error("Could not load the report");
  return buildImpactReport({
    workshops,
    attendance: attendance.data,
    feedback: feedback.data,
    pulse: pulse.data,
    requests: requests.data,
    now: new Date(),
    period,
  });
}
