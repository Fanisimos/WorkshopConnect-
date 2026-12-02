import { toLive } from "@/features/attendance/live";
import { getWorkshopAttendance } from "@/features/attendance/queries";
import { getOrganiserWorkshop } from "@/features/workshops/queries";
import { getCurrentUser } from "@/lib/auth";

/** Polled by the projected QR page. Owner only (and RLS returns nothing to anyone else). */
export async function GET(_request: Request, ctx: RouteContext<"/organiser/workshops/[id]/qr/live">) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user || user.role !== "organiser") return Response.json({ error: "Not authorised" }, { status: 403 });
  const workshop = await getOrganiserWorkshop(id, user.id);
  if (!workshop) return Response.json({ error: "Not found" }, { status: 404 });

  return Response.json(toLive(await getWorkshopAttendance(workshop.id)), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
