import { NextResponse } from "next/server";
import { ScheduleBlocks } from "@/lib/db/store";

// Takes no parameters, so Next would otherwise try to prerender it at
// build time — where there's no store to read.
export const dynamic = "force-dynamic";

/**
 * GET /api/schedule/blocked-days
 *
 * Dates from today forward that are closed entirely, as YYYY-MM-DD.
 * The picker greys these out on the month grid so a customer never
 * clicks into a day only to find every slot unavailable.
 *
 * Single-slot blocks aren't here — those come back per-day from
 * /api/schedule/availability, since the day itself is still bookable.
 */
export async function GET() {
  const days = await ScheduleBlocks.blockedDays();
  return NextResponse.json(
    { ok: true, days },
    { headers: { "cache-control": "no-store" } },
  );
}
