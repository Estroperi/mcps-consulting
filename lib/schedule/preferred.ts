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

const ALSO_OK = /^Also OK:\s*(.+?)\.\s*(?:\n+|$)/i;

/** "9:00 AM" → "09:00". Returns null for anything that isn't a time. */
function from12h(s: string): string | null {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(s.trim());
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return `${String(h).padStart(2, "0")}:${m[2]}`;
}

/** "HH:MM" of an ISO timestamp, in the viewer's local time. */
export function localHHMM(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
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

/** The notes as the customer wrote them, without the "Also OK" line. */
export function notesWithoutPreferred(notes?: string | null): string {
  return (notes ?? "").replace(ALSO_OK, "").trim();
}
