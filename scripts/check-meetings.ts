/**
 * Harness for the meeting-plan arithmetic.
 *
 *   npx tsx scripts/check-meetings.ts
 *
 * The replacement maths is the part worth pinning down: "how many extra
 * sessions do we owe" is not the same as "how many were missed", and the
 * difference only shows up once some of the plan is still unplayed.
 */

import {
  computeProgress,
  detailState,
  requiredNextBooking,
} from "../lib/meetings";
import type { Meeting, MeetingAttendance } from "../lib/db/store";

let failures = 0;

function m(
  seq: number,
  opts: { at?: string | null; att?: MeetingAttendance; replaces?: string } = {},
): Meeting {
  return {
    id: `m${seq}`,
    leadId: "lead-x",
    seq,
    title: "",
    scheduledAt: opts.at === undefined ? null : opts.at,
    attendance: opts.att ?? null,
    attendanceMarkedAt: opts.att ? "2026-09-01T00:00:00Z" : null,
    attendanceMarkedBy: opts.att ? "Coach Tina" : null,
    replacesMeetingId: opts.replaces ?? null,
    minutes: null,
    aiSummary: null,
    minutesLocked: false,
    createdAt: "2026-08-01T00:00:00Z",
  };
}

const PAST = "2026-08-01T02:00:00Z";
const SOON = "2026-12-01T02:00:00Z";

function check(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) console.log(`      got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
}

/* 1 — a clean run partway through */
{
  const plan = [
    m(1, { at: PAST, att: "present" }),
    m(2, { at: PAST, att: "present" }),
    m(3, { at: SOON }),
    m(4),
  ];
  const p = computeProgress(plan, 4);
  check("clean run · percent", p.percent, 50);
  check("clean run · owes nothing extra", p.replacementsNeeded, 0);
  check("clean run · not complete", p.complete, false);
}

/* 2 — a no-show, but the plan still has room to absorb it */
{
  const plan = [
    m(1, { at: PAST, att: "present" }),
    m(2, { at: PAST, att: "no_show" }),
    m(3, { at: SOON }),
    m(4),
  ];
  const p = computeProgress(plan, 4);
  // 4 contracted, 1 delivered, 2 still unplayed → 1 short.
  check("absorbed no-show · owes one", p.replacementsNeeded, 1);
  check("absorbed no-show · percent", p.percent, 25);
}

/* 3 — the replacement is added, and the debt clears */
{
  const plan = [
    m(1, { at: PAST, att: "present" }),
    m(2, { at: PAST, att: "no_show" }),
    m(3, { at: SOON }),
    m(4),
    m(5, { replaces: "m2" }),
  ];
  const p = computeProgress(plan, 4);
  check("after replacement · owes nothing", p.replacementsNeeded, 0);
  check("after replacement · plan exceeds contract", p.planned, 5);
  // The denominator must NOT move — the client agreed to 4.
  check("after replacement · contracted unchanged", p.contracted, 4);
}

/* 4 — every contracted session delivered */
{
  const plan = [
    m(1, { at: PAST, att: "present" }),
    m(2, { at: PAST, att: "present" }),
  ];
  const p = computeProgress(plan, 2);
  check("finished · 100%", p.percent, 100);
  check("finished · complete", p.complete, true);
}

/* 5 — delivered via a replacement after a miss: still 100%, not 66% */
{
  const plan = [
    m(1, { at: PAST, att: "present" }),
    m(2, { at: PAST, att: "no_show" }),
    m(3, { at: PAST, att: "present", replaces: "m2" }),
  ];
  const p = computeProgress(plan, 2);
  check("made good · 100%", p.percent, 100);
  check("made good · complete", p.complete, true);
  check("made good · one miss on record", p.noShows, 1);
}

/* 6 — no contract count yet: report nothing, don't invent 0% */
{
  const p = computeProgress([], 0);
  check("no plan · percent", p.percent, 0);
  check("no plan · not complete", p.complete, false);
  check("no plan · owes nothing", p.replacementsNeeded, 0);
}

/* 7 — gating on the details page */
{
  check("gate · unscheduled", detailState(m(1)).open, false);
  check("gate · booked but unmarked", detailState(m(1, { at: SOON })).open, false);
  const done = detailState(m(1, { at: PAST, att: "present" }));
  check("gate · resolved opens", done.open, true);
  check("gate · resolved is editable", done.open && done.mode, "add");
  const locked = { ...m(1, { at: PAST, att: "present" }), minutesLocked: true };
  const l = detailState(locked);
  check("gate · shared minutes are read-only", l.open && l.mode, "view");
}

/* 8 — which session must be booked next */
{
  const plan = [
    m(1, { at: PAST, att: "present" }),
    m(2),
    m(3, { at: SOON }),
  ];
  // 3 is booked far out, but 2 is what the client is waiting on.
  check("next booking", requiredNextBooking(plan)?.seq, 2);
}

console.log(failures === 0 ? "\nAll cases passed." : `\n${failures} failed.`);
process.exit(failures === 0 ? 0 : 1);
