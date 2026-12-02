import "server-only";

import { createClient } from "@/lib/supabase/server";

/** The logged-in user's request for organiser access, or null (RLS: own row only). */
export async function getMyAccessRequest() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organiser_access_requests")
    .select("reason, status, created_at, decided_at")
    .maybeSingle();
  if (error) throw new Error("Could not load your request");
  return data;
}
