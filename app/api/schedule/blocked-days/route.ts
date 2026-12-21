import { NextResponse } from "next/server";
import { Bookings, ScheduleBlocks } from "@/lib/db/store";
import { isDayFull } from "@/lib/schedule/slots";
import { addDays, manilaInstant, manilaYmd } from "@/lib/time/manila";
import { googleBusySlots } from "@/lib/gcal/schedule";

// Takes no parameters, so Next would otherwise try to prerender it at
// build time — where there's no store to read.
export const dynamic = "force-dynamic";

/** How far ahead the month grid looks. Six months covers every page of
 *  the calendar anyone realistically flips to. */
const HORIZON_DAYS = 183;
const GOOGLE_HORIZON_DAYS = 60;

/**
 * GET /api/schedule/blocked-days
 *
 * Dates from today forward with nothing left to book, as YYYY-MM-DD. The
 * picker fades these on the month grid so a customer never clicks into a
 * day only to find every slot gone.
 *
 * A day is here for either of two reasons, and the customer isn't told
 * which: the team closed it outright, or every slot on it is taken or
 * blocked one at a time. The second used to be missed — a day booked
 * solid still looked open until you clicked it.
 *
 * The calendar is public on purpose: anyone looking, signed in or not,
 * sees the same faded days. Nothing about who holds a slot is returned.
 */
export async function GET() {
  // From the start of today in Manila, not in the server's own timezone.
  const today = manilaYmd();
  const from = manilaInstant(today)!;
  const to = manilaInstant(addDays(today, HORIZON_DAYS))!;

  const [blocks, taken, googleBusy] = await Promise.all([
    ScheduleBlocks.listUpcoming(),
    Bookings.takenSlotsInRange(from, to),
    // Google's busy times only matter for the next ~2 months; one
    // freeBusy call covers it (Google caps a query at about that).
    googleBusySlots(today, GOOGLE_HORIZON_DAYS).catch(() => new Map<string, string[]>()),
  ]);

  const closed = new Set<string>();
  const offByDay = new Map<string, Set<string>>();
  const off = (day: string) => {
    const s = offByDay.get(day) ?? new Set<string>();
    offByDay.set(day, s);
    return s;
  };

  for (const b of blocks) {
    if (b.time === null) closed.add(b.date);
    else off(b.date).add(b.time);
  }
  for (const [day, times] of taken) for (const t of times) off(day).add(t);
  for (const [day, times] of googleBusy) for (const t of times) off(day).add(t);

  for (const [day, times] of offByDay) if (isDayFull(times)) closed.add(day);

  return NextResponse.json(
    { ok: true, days: [...closed].sort() },
    { headers: { "cache-control": "no-store" } },
  );
}
