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
  /** Lowest-numbered meeting with no date yet — the one to book next. */
  nextUnscheduled: Meeting | null;
  /** Earliest booked meeting still waiting to be marked. */
  nextToMark: Meeting | null;
};

export function computeProgress(
  meetings: Meeting[],
  contracted: number,
): MeetingProgress {
  const ordered = [...meetings].sort((a, b) => a.seq - b.seq);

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
    return { open: false, reason: "Set a date and time first." };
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
  const ordered = [...meetings].sort((a, b) => a.seq - b.seq);
  const lastResolved = [...ordered].reverse().find((m) => m.attendance);
  const after = lastResolved
    ? ordered.filter((m) => m.seq > lastResolved.seq)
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

export const ATTENDANCE_LABEL: Record<MeetingAttendance, string> = {
  present: "Present",
  no_show: "No show",
};
