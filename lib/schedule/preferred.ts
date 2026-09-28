/**
 * The customer's preferred times for one booking.
 *
 * A customer picks up to three times when they book. The first is the
 * slot the booking holds; the other two are fallbacks the admin can
 * confirm instead. They are stored as `preferred_times` ("HH:MM", in the
 * order picked).
 *
 * Bookings made before that column existed carried the fallbacks inside
 * the notes, as a first line reading "Also OK: 9:00 AM, 10:30 AM." — and
 * a database that has not had migration 017 applied still stores them
 * that way. Both are read here, so the admin sees the same three choices
 * whichever way a booking was saved.
 */

import { manilaHHMM, manilaInstant, manilaYmd } from "@/lib/time/manila";

const ALSO_OK = /^Also OK:\s*(.+?)\.\s*(?:\n+|$)/i;

/** "9:00 AM" → "09:00". Returns null for anything that isn't a time. */
function from12h(s: string): string | null {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(s.trim());
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

/**
 * "HH:MM" of an ISO timestamp, on Manila's clock — the one the slots are
 * in. Read off the viewer's own clock, a server in UTC saw 8:30 AM as
 * "00:30" and lost the slot from the customer's list of times.
 */
export function localHHMM(iso: string): string {
  return manilaHHMM(iso);
}

export function to12h(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hr = ((h + 11) % 12) + 1;
  return `${hr}:${String(m).padStart(2, "0")} ${period}`;
}

/**
 * Up to three "HH:MM" choices, first pick first. The slot the booking
 * currently holds is always included, so a booking the admin has already
 * moved still lists the time it is on now.
 */
export function preferredTimesOf(b: {
  scheduled_at: string;
  preferred_times?: string[] | null;
  notes?: string | null;
}): string[] {
  const current = localHHMM(b.scheduled_at);
  let picks: string[] = b.preferred_times?.length ? [...b.preferred_times] : [];

  if (picks.length === 0) {
    const m = ALSO_OK.exec(b.notes ?? "");
    const alternates = m
      ? m[1].split(",").map(from12h).filter((t): t is string => Boolean(t))
      : [];
    picks = [current, ...alternates];
  }

  if (!picks.includes(current)) picks.unshift(current);
  return [...new Set(picks)].slice(0, 3);
}

type Timed = { scheduled_at: string; preferred_times?: string[] | null; notes?: string | null };

/** When one of a booking's times falls — every pick is on the booking's own day. */
export function slotInstant(b: Timed, hhmm: string): Date | null {
  return manilaInstant(manilaYmd(b.scheduled_at), hhmm);
}

/** The customer's times that haven't come round yet — the only ones still worth answering with. */
export function openTimesOf(b: Timed, now: number = Date.now()): string[] {
  return preferredTimesOf(b).filter((t) => (slotInstant(b, t)?.getTime() ?? 0) > now);
}

/**
 * A request nobody answered before its date went by. There is nothing left
 * to decide — approving a meeting that can no longer happen, or rejecting
 * one, tells the customer nothing — so it is shown as expired and the
 * console offers no decision on it.
 */
export function hasLapsed(
  b: Timed & { status: string },
  now: number = Date.now(),
): boolean {
  return b.status === "pending" && openTimesOf(b, now).length === 0;
}

/**
 * The booking requests on a Manila date, each with the times it is using:
 * every time a pending request offered — any of them may be the one the
 * admin approves — and the one time an approved booking holds. Requests
 * whose date has gone by are left out; nobody is deciding them any more.
 *
 * Time with a request on it can't be blocked. The team asked for that on
 * 29 September 2026: blocking used to decline the request by itself,
 * which answered the customer before anyone had looked at it.
 */
export function requestsOn<B extends Timed & { status: string }>(
  bookings: B[],
  day: string,
  now: number = Date.now(),
): { booking: B; times: string[] }[] {
  return bookings
    .filter(
      (b) =>
        (b.status === "pending" || b.status === "confirmed") &&
        manilaYmd(b.scheduled_at) === day &&
        !hasLapsed(b, now),
    )
    .map((b) => ({
      booking: b,
      times: b.status === "pending" ? preferredTimesOf(b) : [manilaHHMM(b.scheduled_at)],
    }));
}

/** The notes as the customer wrote them, without the "Also OK" line. */
export function notesWithoutPreferred(notes?: string | null): string {
  return (notes ?? "").replace(ALSO_OK, "").trim();
}
