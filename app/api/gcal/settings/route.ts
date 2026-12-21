import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { CalendarConnections } from "@/lib/gcal/connections";
import { revoke } from "@/lib/gcal/google";
import { forgetBusyCache } from "@/lib/gcal/schedule";

export const dynamic = "force-dynamic";

const Body = z.union([
  z.object({ action: z.literal("disconnect") }),
  z.object({ action: z.literal("takes_bookings"), on: z.boolean() }),
]);

/** POST /api/gcal/settings — a consultant manages their own link only. */
export async function POST(req: Request) {
  let user;
  try {
    user = await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid input" }, { status: 400 });

  if (parsed.data.action === "disconnect") {
    const token = await CalendarConnections.refreshTokenOf(user.id);
    if (token) await revoke(token);
    await CalendarConnections.remove(user.id);
  } else {
    await CalendarConnections.setTakesBookings(user.id, parsed.data.on);
  }
  forgetBusyCache();
  return NextResponse.json({ ok: true });
}
