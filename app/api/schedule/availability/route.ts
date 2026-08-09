import { NextResponse } from "next/server";
import { Bookings, ScheduleBlocks } from "@/lib/db/store";

/**
 * GET /api/schedule/availability?date=YYYY-MM-DD
 *
 * What can't be booked on that local day, and why:
 *   taken   — someone else already has the slot
 *   blocked — the team took the time off the calendar
 *   fullDay — the whole date is closed
 *
 * The two are reported separately so the picker can say "booked" and
 * "unavailable" rather than lumping both under one grey square. The
 * reason a block was made is deliberately not returned — that's an
 * internal note, not something a customer needs.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const dateStr = url.searchParams.get("date");
  if (!dateStr) {
    return NextResponse.json({ ok: false, error: "date is required" }, { status: 400 });
  }

  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return NextResponse.json({ ok: false, error: "Invalid date" }, { status: 400 });
  }

  const [taken, blocks] = await Promise.all([
    Bookings.takenSlotsOn(date),
    ScheduleBlocks.forDate(dateStr),
  ]);

  const fullDay = blocks.some((b) => b.time === null);
  const blocked = blocks
    .map((b) => b.time)
    .filter((t): t is string => t !== null);

  return NextResponse.json({ ok: true, taken, blocked, fullDay });
}
