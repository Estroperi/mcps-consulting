/**
 * The meeting plan: what an engagement owes, and how far along it is.
 *
 * All pure functions over the meeting rows. Nothing here touches the
 * database, which is what lets the arithmetic be tested on its own — and
 * the arithmetic is the part that has to be right, because it drives a
 * percentage the customer sees and a "you owe them another session"
 * prompt the admin acts on.
 */

import type { Meeting, MeetingAttendance } from "@/lib/db/store";

export type MeetingProgress = {
  /** What the contract bought. The denominator. */
  contracted: number;
  /** Sessions actually delivered. */
  present: number;
  noShows: number;
  /** Rows in the plan — can exceed `contracted` once replacements exist. */
  planned: number;
  /** Marked neither present nor absent yet. */
  pending: number;
  /** 0–100, present ÷ contracted. */
  percent: number;
  complete: boolean;
  /**
   * Extra sessions that must be added for the client to still receive
   * everything they contracted for.
   *
   * Not simply "the number of no-shows": if the plan still has unmarked
   * sessions left, those already cover part of the shortfall. Only what
   * can't be met by what remains needs a new row.
   */
  replacementsNeeded: number;
  /** First meeting, in delivery order, with no date yet — the one to book next. */
  nextUnscheduled: Meeting | null;
  /** Earliest booked meeting still waiting to be marked. */
  nextToMark: Meeting | null;
};

/**
 * The sessions in the order they are delivered.
 *
 * A replacement is added at the end of the plan (it gets the next free
 * sequence number) but it is delivered in the place of the session it
 * stands in for: the make-up for a missed 2nd meeting comes before the
 * 3rd, not after the 10th. So each replacement sits straight under the
 * meeting it replaces — and under that replacement, its own replacement
 * if the client missed the make-up too.
 */
export function deliveryOrder(meetings: Meeting[]): Meeting[] {
  const bySeq = [...meetings].sort((a, b) => a.seq - b.seq);
  const ids = new Set(bySeq.map((m) => m.id));
  const replacementsOf = new Map<string, Meeting[]>();
  for (const m of bySeq) {
    if (m.replacesMeetingId && ids.has(m.replacesMeetingId)) {
      replacementsOf.set(m.replacesMeetingId, [
        ...(replacementsOf.get(m.replacesMeetingId) ?? []),
        m,
      ]);
    }
  }

  const out: Meeting[] = [];
  const seen = new Set<string>();
  const place = (m: Meeting) => {
    if (seen.has(m.id)) return;
    seen.add(m.id);
    out.push(m);
    for (const r of replacementsOf.get(m.id) ?? []) place(r);
  };
  // Planned sessions first, each followed by whatever stands in for it.
  for (const m of bySeq) {
    if (!m.replacesMeetingId || !ids.has(m.replacesMeetingId)) place(m);
  }
  // Anything left over (a replacement chain with no root) keeps its place.
  for (const m of bySeq) place(m);
  return out;
}

export function computeProgress(
  meetings: Meeting[],
  contracted: number,
): MeetingProgress {
  const ordered = deliveryOrder(meetings);

  const present = ordered.filter((m) => m.attendance === "present").length;
  const noShows = ordered.filter((m) => m.attendance === "no_show").length;
  const pending = ordered.filter((m) => !m.attendance).length;

  // A contracted count of zero means nobody has established it yet.
  // Reporting 0% would be a claim; reporting nothing is the truth.
  const percent =
    contracted > 0 ? Math.min(100, Math.round((present / contracted) * 100)) : 0;

  const replacementsNeeded =
    contracted > 0 ? Math.max(0, contracted - present - pending) : 0;

  return {
    contracted,
    present,
    noShows,
    planned: ordered.length,
    pending,
    percent,
    complete: contracted > 0 && present >= contracted,
    replacementsNeeded,
    nextUnscheduled: ordered.find((m) => !m.scheduledAt && !m.attendance) ?? null,
    nextToMark:
      ordered
        .filter((m) => m.scheduledAt && !m.attendance)
        .sort(
          (a, b) =>
            new Date(a.scheduledAt!).getTime() -
            new Date(b.scheduledAt!).getTime(),
        )[0] ?? null,
  };
}

/**
 * Whether a meeting's detail page can be opened yet.
 *
 * Minutes describe something that happened. A meeting with no date, or
 * one nobody has confirmed the client turned up to, hasn't happened —
 * so there is nothing to write up, and the page stays shut.
 */
export function detailState(
  m: Meeting,
): { open: false; reason: string } | { open: true; mode: "add" | "view" } {
  if (!m.scheduledAt) {
    return { open: false, reason: "Set a schedule first" };
  }
  if (!m.attendance) {
    return { open: false, reason: "Mark attendance first." };
  }
  // Once the write-up has been shared it becomes the record: files can
  // still be added, the minutes can't be rewritten.
  return { open: true, mode: m.minutesLocked ? "view" : "add" };
}

/**
 * The next meeting that *must* carry a date before booking runs ahead.
 *
 * Advance-booking later sessions is fine — clients plan months out. What
 * isn't fine is the session immediately after the last one that happened
 * having no date, because that's the one the client is waiting on.
 */
export function requiredNextBooking(meetings: Meeting[]): Meeting | null {
  const ordered = deliveryOrder(meetings);
  const lastResolved = [...ordered].reverse().find((m) => m.attendance);
  const after = lastResolved
    ? ordered.slice(ordered.indexOf(lastResolved) + 1)
    : ordered;
  return after.find((m) => !m.scheduledAt) ?? null;
}

/** Ordinal label — "1st meeting", "2nd meeting". */
export function meetingLabel(m: Meeting): string {
  if (m.title.trim()) return m.title;
  return `${ordinal(m.seq)} meeting`;
}

export function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** Colours used by the in-lead calendar. Booking console has its own. */
export function meetingTone(
  m: Meeting,
): "booked" | "present" | "no_show" | "unscheduled" {
  if (m.attendance === "present") return "present";
  if (m.attendance === "no_show") return "no_show";
  if (m.scheduledAt) return "booked";
  return "unscheduled";
}

/**
 * What the Session Tracker calls the two outcomes.
 *
 * "No show" read as the client failing to turn up, when a session can
 * fall through for plenty of other reasons — and when the contact person
 * misses one their employees attend, it still went ahead. The team asked
 * for another word (9 October 2026); this pair says only whether the
 * session pushed through. Provisional until the client's contact (Raya)
 * answers on contracts and onsite attendance — change it here, it's used
 * everywhere. The stored values stay present / no_show.
 */
export const ATTENDANCE_LABEL: Record<MeetingAttendance, string> = {
  present: "Held",
  no_show: "Didn't push through",
};

/**
 * The core reasons a session doesn't push through, for its no-show report
 * (client, 10 October 2026). The admin ticks every one that applies;
 * "Others" adds their own words. Stored joined with "; " in
 * missed_reason (migration 029).
 */
export const OTHER_REASON = "Others";
export const NO_SHOW_REASONS = [
  "Last-minute cancellation due to an emergency",
  "Unforeseen circumstances",
  "Client no-show",
  "Participants unavailable due to work demands",
  "Client asked to reschedule",
  "Coach Tina unavailable",
  "Holiday, office closure or work suspension",
  "Weather disturbance or natural calamity",
  "Technical problems (internet, platform or power)",
  "Venue not available",
  OTHER_REASON,
] as const;

/** The reasons as stored: the list's words, and "Others: …" for the admin's own. */
export function reasonsText(picked: string[], other: string): string {
  return picked
    .map((r) => (r === OTHER_REASON ? `${OTHER_REASON}: ${other.trim()}` : r))
    .join("; ");
}

/** The stored reasons back as ticks, and the admin's own words. */
export function reasonsFrom(stored: string | null | undefined): { picked: string[]; other: string } {
  const parts = (stored ?? "").split(";").map((x) => x.trim()).filter(Boolean);
  const picked: string[] = [];
  let other = "";
  for (const part of parts) {
    if (part.startsWith(`${OTHER_REASON}:`)) {
      picked.push(OTHER_REASON);
      other = part.slice(OTHER_REASON.length + 1).trim();
    } else picked.push(part);
  }
  return { picked, other };
}

/**
 * Where a session that didn't push through goes by default: the same
 * time a week later, or — when that has already gone by — the next
 * weekday from tomorrow at the same hour. "YYYY-MM-DD" and the hour, on
 * Manila's calendar. The admin can change either before saving.
 */
export function suggestReschedule(
  scheduledAt: string,
  now: number = Date.now(),
): { date: string; hour: number } {
  const MANILA = 8 * 3_600_000;
  const DAY = 86_400_000;
  const was = new Date(new Date(scheduledAt).getTime() + MANILA);
  const hour = was.getUTCHours();
  let at = was.getTime() + 7 * DAY;
  if (at - MANILA <= now) {
    const today = new Date(now + MANILA);
    at = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), hour) + DAY;
  }
  let d = new Date(at);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d = new Date(d.getTime() + DAY);
  return { date: d.toISOString().slice(0, 10), hour };
}
