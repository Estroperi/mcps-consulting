import "server-only";
import { CalendarConnections, type CalendarConnection } from "@/lib/gcal/connections";
import {
  accessToken,
  cancelEvent,
  createMeetEvent,
  freeBusy,
  gcalConfigured,
  GrantRevoked,
  moveEvent,
  type Busy,
} from "@/lib/gcal/google";
import { BOOKABLE_SLOTS } from "@/lib/schedule/slots";
import { addDays, manilaInstant, manilaYmd } from "@/lib/time/manila";

/**
 * What the rest of the site asks of Google Calendar. Every function here
 * degrades to "no change from before" when Google isn't set up, nobody has
 * connected, or Google is unreachable — the booking calendar must never
 * go down because Google did.
 */

const SLOT_MIN = 30;

export function gcalReady(): boolean {
  return gcalConfigured();
}

async function withToken<T>(userId: string, fn: (token: string) => Promise<T>): Promise<T | null> {
  const refresh = await CalendarConnections.refreshTokenOf(userId);
  if (!refresh) return null;
  try {
    return await fn(await accessToken(refresh));
  } catch (e) {
    if (e instanceof GrantRevoked) {
      await CalendarConnections.markReconnect(userId, "Google stopped accepting access. Reconnect.");
      return null;
    }
    throw e;
  }
}

/* ─── Busy times, cached a minute so the month grid isn't 30 calls ───── */

const busyCache = new Map<string, { at: number; value: Busy[] | null }>();
const BUSY_TTL = 60_000;

/** null = couldn't read this calendar (not "free"). */
async function busyOf(c: CalendarConnection, from: Date, to: Date): Promise<Busy[] | null> {
  const k = `${c.user_id}|${from.getTime()}|${to.getTime()}`;
  const hit = busyCache.get(k);
  if (hit && Date.now() - hit.at < BUSY_TTL) return hit.value;
  let value: Busy[] | null = null;
  try {
    value = await withToken(c.user_id, (t) => freeBusy(t, from, to));
  } catch {
    value = null;
  }
  busyCache.set(k, { at: Date.now(), value });
  return value;
}

export function forgetBusyCache() {
  busyCache.clear();
}

function overlaps(busy: Busy[], start: number, end: number): boolean {
  return busy.some((b) => b.start < end && b.end > start);
}

/**
 * Slots customers can't book because of Google Calendar, by Manila day.
 *
 * Rule: a slot closes only when EVERY consultant who connected a calendar
 * and takes bookings is busy then — one free consultant can still take
 * it. A calendar we can't read doesn't close anything (the confirm step
 * checks again), so a Google outage never empties the booking page.
 */
export async function googleBusySlots(fromDay: string, days: number): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!gcalConfigured()) return out;
  const takers = (await CalendarConnections.list()).filter(
    (c) => c.status === "connected" && c.takes_bookings,
  );
  if (!takers.length) return out;

  const from = manilaInstant(fromDay)!;
  const to = manilaInstant(addDays(fromDay, days))!;
  const all = await Promise.all(takers.map((c) => busyOf(c, from, to)));
  const readable = all.filter((b): b is Busy[] => b !== null);
  // Someone's calendar couldn't be read: they might be free, so close
  // nothing rather than guess. The confirm step checks again.
  if (readable.length < takers.length) return out;

  for (let i = 0; i < days; i++) {
    const day = addDays(fromDay, i);
    const closed: string[] = [];
    for (const s of BOOKABLE_SLOTS) {
      const start = manilaInstant(day, s)!.getTime();
      const end = start + SLOT_MIN * 60_000;
      if (readable.every((b) => overlaps(b, start, end))) closed.push(s);
    }
    if (closed.length) out.set(day, closed);
  }
  return out;
}

export async function googleBusyOn(day: string): Promise<string[]> {
  return (await googleBusySlots(day, 1)).get(day) ?? [];
}

/* ─── Consultant's own view: how packed is each day ─────────────────── */

export type DayLoad = {
  day: string;
  /** Busy minutes inside the bookable day (8:00–5:00, lunch skipped). */
  busyMinutes: number;
  openSlots: string[];
  /** Busy blocks as "HH:MM–HH:MM" Manila, for the tooltip. */
  blocks: { start: string; end: string }[];
};

export type ConsultantLoad = {
  user_id: string;
  name: string;
  google_email: string;
  status: CalendarConnection["status"] | "unreadable";
  takes_bookings: boolean;
  days: DayLoad[];
};

const hhmm = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-GB", { timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit" });

export async function scheduleLoad(days = 14): Promise<ConsultantLoad[]> {
  if (!gcalConfigured()) return [];
  const conns = await CalendarConnections.list();
  const today = manilaYmd();
  const from = manilaInstant(today)!;
  const to = manilaInstant(addDays(today, days))!;

  return Promise.all(
    conns.map(async (c): Promise<ConsultantLoad> => {
      const base = {
        user_id: c.user_id,
        name: c.user_name || c.user_email,
        google_email: c.google_email,
        takes_bookings: c.takes_bookings,
      };
      const busy = c.status === "connected" ? await busyOf(c, from, to) : null;
      if (!busy) {
        return { ...base, status: c.status === "connected" ? "unreadable" : c.status, days: [] };
      }
      const list: DayLoad[] = [];
      for (let i = 0; i < days; i++) {
        const day = addDays(today, i);
        const dayStart = manilaInstant(day)!.getTime();
        const dayEnd = dayStart + 86_400_000;
        const openSlots: string[] = [];
        let busyMinutes = 0;
        for (const s of BOOKABLE_SLOTS) {
          const st = manilaInstant(day, s)!.getTime();
          if (overlaps(busy, st, st + SLOT_MIN * 60_000)) busyMinutes += SLOT_MIN;
          else openSlots.push(s);
        }
        const blocks = busy
          .filter((b) => b.start < dayEnd && b.end > dayStart)
          .map((b) => ({ start: hhmm(Math.max(b.start, dayStart)), end: hhmm(Math.min(b.end, dayEnd - 60_000)) }));
        list.push({ day, busyMinutes, openSlots, blocks });
      }
      return { ...base, status: "connected", days: list };
    }),
  );
}

/* ─── Approving a booking: event + Meet link on a consultant's calendar ─ */

/**
 * Which calendar the session goes on: the approver's own if they've
 * connected one, otherwise the first consultant taking bookings who is
 * free at that time, otherwise the first connected one.
 */
async function pickOwner(approverId: string, start: Date, minutes: number) {
  const conns = (await CalendarConnections.list()).filter((c) => c.status === "connected");
  const own = conns.find((c) => c.user_id === approverId);
  if (own) return own;
  const s = start.getTime();
  const e = s + minutes * 60_000;
  for (const c of conns.filter((x) => x.takes_bookings)) {
    const busy = await busyOf(c, new Date(s), new Date(e));
    if (busy && !overlaps(busy, s, e)) return c;
  }
  return conns[0] ?? null;
}

export async function makeMeetForBooking(input: {
  bookingId: string;
  approverId: string;
  start: Date;
  minutes: number;
  customerName: string;
  customerEmail: string;
  topic: string;
}): Promise<{ link: string; ownerId: string; ownerEmail: string } | { error: string }> {
  if (!gcalConfigured()) return { error: "Google Calendar isn't set up on this site yet." };
  const owner = await pickOwner(input.approverId, input.start, input.minutes);
  if (!owner) return { error: "No consultant has connected Google Calendar yet. Paste a meeting link instead." };
  try {
    const made = await withToken(owner.user_id, (t) =>
      createMeetEvent(t, {
        bookingId: input.bookingId,
        summary: `MCPS · ${input.topic} with ${input.customerName}`,
        description: `Booked through the MCPS Consulting website.\nCustomer: ${input.customerName} (${input.customerEmail})`,
        start: input.start,
        minutes: input.minutes,
        attendee: input.customerEmail,
      }),
    );
    if (!made) return { error: `${owner.user_name || owner.user_email}'s Google Calendar needs reconnecting. Paste a link this time.` };
    await CalendarConnections.linkBooking(input.bookingId, made.eventId, owner.user_id);
    forgetBusyCache();
    return { link: made.meetLink, ownerId: owner.user_id, ownerEmail: owner.google_email };
  } catch (e) {
    return { error: `Google couldn't make the Meet link (${(e as Error).message}). Paste a link instead.` };
  }
}

/** Keep the calendar event in step when a booking moves or is cancelled. Best effort. */
export async function syncBookingEvent(bookingId: string, change: { cancel: true } | { start: Date; minutes: number }) {
  if (!gcalConfigured()) return;
  const link = await CalendarConnections.bookingEvent(bookingId);
  if (!link) return;
  try {
    await withToken(link.ownerId, (t) =>
      "cancel" in change ? cancelEvent(t, link.eventId) : moveEvent(t, link.eventId, change.start, change.minutes),
    );
    forgetBusyCache();
  } catch {
    /* the booking itself already changed; the calendar is a courtesy */
  }
}
