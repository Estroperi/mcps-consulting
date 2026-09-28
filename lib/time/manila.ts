/**
 * Manila time, whoever is reading and wherever the server runs.
 *
 * MCPS books in Coach Tina's working day, 8:00 AM – 5:00 PM in Manila. A
 * slot is a Manila clock time ("08:30"), a blocked day is a Manila date,
 * and a booking is that date and time in Manila.
 *
 * Nothing here asks the machine what timezone it is in. The server runs on
 * Vercel in UTC, and `setHours(8, 30)` there meant 8:30 in London — which
 * a browser in Manila then showed as 4:30 PM. Everything that turns a date
 * and a slot into an instant, or an instant back into a day and a slot,
 * goes through these instead.
 *
 * The Philippines keeps no daylight saving, so Manila is UTC+8 all year
 * and a fixed offset is exact.
 */

export const MANILA_TZ = "Asia/Manila";

const OFFSET = "+08:00";
const OFFSET_MS = 8 * 60 * 60 * 1000;
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^(\d{1,2}):(\d{2})$/;

type When = Date | string | number;

/** The instant moved so its UTC fields read as Manila's. */
function asManila(at: When): Date {
  return new Date(new Date(at).getTime() + OFFSET_MS);
}

/** The Manila date of an instant: "2026-10-12". Today when left out. */
export function manilaYmd(at: When = Date.now()): string {
  return asManila(at).toISOString().slice(0, 10);
}

/** The Manila clock time of an instant: "08:30". */
export function manilaHHMM(at: When): string {
  return asManila(at).toISOString().slice(11, 16);
}

/**
 * The instant a Manila date and clock time name — "2026-10-12" and "08:30"
 * is 00:30 UTC. Null when either is malformed or the date doesn't exist.
 */
export function manilaInstant(ymd: string, hhmm = "00:00"): Date | null {
  const t = HHMM.exec(hhmm);
  if (!YMD.test(ymd) || !t) return null;
  const h = Number(t[1]);
  const m = Number(t[2]);
  if (h > 23 || m > 59) return null;
  const d = new Date(`${ymd}T${String(h).padStart(2, "0")}:${t[2]}:00${OFFSET}`);
  // "2026-02-30" parses to March 2nd in some engines; a date that doesn't
  // exist is refused rather than quietly moved.
  if (Number.isNaN(d.getTime()) || manilaYmd(d) !== ymd) return null;
  return d;
}

/** A Manila date some days on (or back, with a negative n). */
export function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** An instant written out on Manila's clock, whatever the reader's device says. */
export function formatManila(
  at: When,
  options: Intl.DateTimeFormatOptions,
  locale = "en-US",
): string {
  return new Date(at).toLocaleString(locale, { ...options, timeZone: MANILA_TZ });
}

/**
 * The date a month-grid cell shows, as "YYYY-MM-DD". A cell is a label on
 * a calendar page, not an instant, so it is read off the fields it was
 * built from — the same on every device.
 */
export function cellYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The first of the month Manila is in today, as a local Date for a month grid. */
export function manilaMonthStart(at: When = Date.now()): Date {
  const [y, m] = manilaYmd(at).split("-").map(Number);
  return new Date(y!, m! - 1, 1);
}
