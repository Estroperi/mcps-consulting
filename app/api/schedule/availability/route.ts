import { NextResponse } from "next/server";
import { Bookings, ScheduleBlocks } from "@/lib/db/store";
import { BOOKABLE_SLOTS } from "@/lib/schedule/slots";
import { manilaInstant } from "@/lib/time/manila";
import { googleBusyOn } from "@/lib/gcal/schedule";

/**
 * GET /api/schedule/availability?date=YYYY-MM-DD
 *
 * What can't be booked on that Manila day, and why:
 *   taken   — someone else already has the slot
 *   blocked — the team took the time off the calendar
 *   fullDay — the whole date is closed
 *   past    — the time has already gone (today, or a day before it)
 *
 * They are reported separately so the picker can say "booked" and
 * "unavailable" rather than lumping both under one grey square. The
 * reason a block was made is deliberately not returned — that's an
 * internal note, not something a customer needs.
 *
 * "Past" is decided here, on Manila's clock, rather than by the
 * customer's device, which may be set to another timezone.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const dateStr = url.searchParams.get("date");
  if (!dateStr) {
    return NextResponse.json({ ok: false, error: "date is required" }, { status: 400 });
  }
  if (!manilaInstant(dateStr)) {
    return NextResponse.json({ ok: false, error: "Invalid date" }, { status: 400 });
  }

  const [taken, blocks, googleBusy] = await Promise.all([
    Bookings.takenSlotsOn(dateStr),
    ScheduleBlocks.forDate(dateStr),
    // Consultants' real Google Calendars (migration 034). Shown to the
    // customer as plain "unavailable", like a block: no event details.
    googleBusyOn(dateStr).catch(() => [] as string[]),
  ]);

  const fullDay = blocks.some((b) => b.time === null);
  const blocked = [
    ...new Set([
      ...blocks.map((b) => b.time).filter((t): t is string => t !== null),
      ...googleBusy,
    ]),
  ];

  const now = Date.now();
  const past = BOOKABLE_SLOTS.filter(
    (s) => (manilaInstant(dateStr, s)?.getTime() ?? 0) <= now,
  );

  return NextResponse.json({ ok: true, taken, blocked, fullDay, past });
}
