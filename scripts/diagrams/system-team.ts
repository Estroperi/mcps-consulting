/**
 * The team's swimlane, as data.
 *
 * The team drew the whole-system swimlane themselves (15 October 2026).
 * On 8 December 2026 they asked for it generalized: fewer boxes, the
 * system's own steps moved into a System partition at the end, the lines
 * put in order, and the team's flows, names and terms kept. So this is
 * their drawing with three kinds of change, each listed in the viewer:
 *
 *   Moved to System   what the web system does by itself, as the activity
 *                     diagrams already show it (MP-01, MP-06, MP-07,
 *                     MP-12, MP-13): Send Account Confirmation, Record Session
 *                     Attendance, Generate E-Certificate, Record Customer
 *                     Payment, Generate Receipt, Compile Sales.
 *   Removed           detail inside one step, and branches the system no
 *                     longer has: Select Discussion Topics, Start Course,
 *                     Download E-Certificate, Mark Inquiry as Read, View
 *                     Bookings for Selected Date, Pick Preferred Time,
 *                     Select Rejection Reason, the appointment's Send
 *                     Meeting Link by Email (the link is shown in My
 *                     Profile, not emailed), Read Contract Details, Set
 *                     Synchronous Course for Session (it is part of Issue
 *                     Course Code), the AI summary of the minutes (the
 *                     live AI is off), Set Course as Asynchronous or
 *                     Synchronous, Save to User Records, Show No Records
 *                     for Period (the period list only offers years that
 *                     have sales).
 *   Kept              every partition, every other step and name, every
 *                     handoff between people.
 *
 * Every action name still has to be a DFD process or sub-process, a step
 * of an activity diagram, or one of the team's own names (TEAM_WORDING),
 * and every level-1 process still needs a box (checkTeamVocabulary).
 *
 * Rows are a schedule: a handoff is drawn along the gap above the row it
 * lands on, so the receiving box always sits lower than the box that
 * sends. Rows are also chosen so a handoff to the System crosses as few
 * running lines as it can: the System is the last partition, so its
 * handoffs pass through everything between.
 */

import type { NodeKind, SysEdge, SysLane, SysNode } from "./system";
import { PROCESSES } from "./model";
import { LEVEL2 } from "./level2";
import { MAJORS } from "./major";

export const TEAM_LANES: SysLane[] = [
  { id: "customer", name: "CUSTOMER", cols: 9 },
  { id: "admin", name: "CONSULTANT", cols: 13 },
  { id: "accountant", name: "ACCOUNTANT", cols: 4 },
  /* The system's own steps, in a partition at the end (Sya, 7 and
     8 December 2026). */
  { id: "system", name: "SYSTEM", cols: 2 },
];

const N: SysNode[] = [];
const E: SysEdge[] = [];

type Opt = { added?: boolean; span?: number; spanFrom?: number; state?: string };
const node = (id: string, lane: string, col: number, row: number, kind: NodeKind, text?: string, o: Opt = {}) => {
  N.push({ id, lane, col, row, kind, text, state: o.state, span: o.span, spanFrom: o.spanFrom, added: o.added });
};
const act = (id: string, lane: string, col: number, row: number, text: string, added = false) =>
  node(id, lane, col, row, "action", text, { added });
const obj = (id: string, lane: string, col: number, row: number, text: string, state: string, added = false) =>
  node(id, lane, col, row, "object", text, { state, added });
const fin = (id: string, lane: string, col: number, row: number, added = false) =>
  node(id, lane, col, row, "final", undefined, { added });
const e = (from: string, to: string, guard?: string, o: { atRow?: number; added?: boolean } = {}) =>
  E.push({ from, to, guard, ...o });

/* ── Customer ───────────────────────────────────────────────────────── */

node("c-start", "customer", 5, 0, "start");
act("c-open", "customer", 5, 1, "Open the Web System");
node("c-acct", "customer", 5, 2, "decision");
act("c-reg", "customer", 6, 3, "Register Account");
act("c-conf", "customer", 6, 5, "Confirm Email Address", true);
act("c-login", "customer", 5, 6, "Log In");
node("c-fork", "customer", 5, 7, "fork");

act("c-vpd", "customer", 0, 8, "View Project Document");
act("c-browse", "customer", 3, 8, "Browse Services Content");
act("c-ai", "customer", 7, 8, "Utilize AI Assistance and Send Inquiry");

/* What a customer can do once browsing: the team's nested fork. */
node("c-bfork", "customer", 3, 9, "fork", undefined, { spanFrom: 1, span: 6 });
act("c-fb", "customer", 1, 10, "Submit Feedback");
fin("c-fbf", "customer", 1, 11);
act("c-enroll", "customer", 2, 10, "Enroll Course");
act("c-book", "customer", 3, 10, "Book an Appointment");
act("c-prof", "customer", 4, 10, "Manage Profile");
act("c-event", "customer", 6, 10, "Register Event");

/* Utilize AI Assistance and Send Inquiry. */
node("c-aid", "customer", 7, 9, "decision");
obj("c-rec", "customer", 7, 10, "Chatbot Recommendation", "issued");
fin("c-recf", "customer", 7, 11);
act("c-sinq", "customer", 8, 10, "Send Inquiry");
obj("c-iresp", "customer", 8, 13, "Inquiry Response", "issued");
fin("c-irespf", "customer", 8, 14);

/* Book an Appointment: the decision comes back with the meeting link on
   it, and the customer reads both on View Appointment Status. */
act("c-sel", "customer", 3, 11, "Select Date and Three Times");
act("c-req", "customer", 3, 12, "Request Booking");
obj("c-bdec", "customer", 3, 19, "Booking Decision", "issued");
act("c-status", "customer", 3, 20, "View Appointment Status");
fin("c-statusf", "customer", 3, 21);

/* Manage Profile. */
act("c-myp", "customer", 4, 11, "View My Profile and Progress", true);
node("c-pd", "customer", 4, 12, "decision");
act("c-pw", "customer", 4, 13, "Update Password");
fin("c-pwf", "customer", 4, 14);
act("c-del", "customer", 5, 13, "Delete Account");
fin("c-delf", "customer", 5, 14);

/* Register Event. */
obj("c-elink", "customer", 6, 15, "Meeting Link", "issued");
fin("c-elinkf", "customer", 6, 16);

/* Enroll Course: asynchronous opens at once; synchronous waits for the
   session's code, and the system records the attendance. */
node("c-ed", "customer", 2, 22, "decision");
obj("c-code", "customer", 3, 22, "Session Code", "issued", true);
act("c-enter", "customer", 3, 23, "Enter Session Code");
node("c-em", "customer", 2, 25, "decision");
act("c-take", "customer", 2, 26, "Take Lesson");
act("c-cert", "customer", 2, 28, "View E-Certificate");
fin("c-certf", "customer", 2, 29);

/* View Project Document: progress, the issued invoice, and paying it. */
obj("c-prog", "customer", 0, 22, "Project Progress", "issued");
obj("c-inv", "customer", 0, 23, "Issued Invoice", "issued");
act("c-vinv", "customer", 0, 24, "View Invoice");
act("c-pay", "customer", 0, 25, "Send Invoice Payment", true);

e("c-start", "c-open");
e("c-open", "c-acct");
e("c-acct", "c-reg", "no account yet");
e("c-acct", "c-login", "has an account");
e("c-reg", "s-conf", undefined, { added: true });
e("s-conf", "c-conf", undefined, { added: true });
e("c-conf", "c-login", undefined, { added: true });
e("c-login", "c-fork");
for (const t of ["c-vpd", "c-browse", "c-ai"]) e("c-fork", t);
e("c-browse", "c-bfork");
for (const t of ["c-fb", "c-enroll", "c-book", "c-prof", "c-event"]) e("c-bfork", t);
e("c-fb", "c-fbf");

e("c-ai", "c-aid");
e("c-aid", "c-rec", "answer found");
e("c-aid", "c-sinq", "cannot answer");
e("c-rec", "c-recf");
e("c-iresp", "c-irespf");

e("c-book", "c-sel");
e("c-sel", "c-req");
e("c-bdec", "c-status");
e("c-status", "c-statusf");

e("c-prof", "c-myp", undefined, { added: true });
e("c-myp", "c-pd", undefined, { added: true });
e("c-pd", "c-pw", "change password");
e("c-pd", "c-del", "delete account");
e("c-pw", "c-pwf");
e("c-del", "c-delf");

e("c-elink", "c-elinkf");

e("c-enroll", "c-ed");
e("c-ed", "c-enter", "synchronous");
e("c-ed", "c-em", "asynchronous");
e("c-code", "c-enter", undefined, { added: true });
e("c-enter", "s-att", undefined, { added: true });
e("s-att", "c-em", undefined, { added: true });
e("c-em", "c-take");
e("c-take", "s-cert", "all lessons done", { added: true });
e("s-cert", "c-cert", undefined, { added: true });
e("c-cert", "c-certf");

e("c-vpd", "c-prog");
e("c-prog", "c-inv");
e("c-inv", "c-vinv");
e("c-vinv", "c-pay", undefined, { added: true });
e("c-pay", "s-rcp", undefined, { added: true });

/* ── Consultant ─────────────────────────────────────────────────────── */

node("a-start", "admin", 6, 5, "start");
act("a-login", "admin", 6, 6, "Log In to the Web System");
node("a-fork", "admin", 6, 7, "fork");

/* Manage Inquiry. */
act("a-inq", "admin", 0, 8, "Manage Inquiry");
act("a-vinq", "admin", 0, 11, "View Inquiry");
act("a-email", "admin", 0, 12, "Send Email Response");
fin("a-emailf", "admin", 0, 13);

/* Manage Services Content. */
act("a-msc", "admin", 1, 8, "Manage Services Content");
node("a-md1", "admin", 1, 9, "decision");
act("a-pub", "admin", 1, 10, "Publish Content");
act("a-edit", "admin", 2, 10, "Edit or Delete Content");
node("a-mm1", "admin", 1, 11, "decision");
act("a-vreg", "admin", 1, 12, "View Event Registrant");
act("a-link", "admin", 1, 13, "Send Meeting Link by Email");
fin("a-linkf", "admin", 1, 14);

/* Manage Appointment. */
act("a-appt", "admin", 3, 8, "Manage Appointment");
node("a-ad", "admin", 3, 9, "decision");
act("a-blk", "admin", 4, 10, "Block Schedule");
fin("a-blkf", "admin", 4, 11);
act("a-vbr", "admin", 3, 17, "View Booking Request");
act("a-roa", "admin", 3, 18, "Reject or Approve Appointment");
fin("a-roaf", "admin", 3, 19);

/* Manage Project Progress: the employees and the courses, and a held
   session's code. */
act("a-mpp", "admin", 7, 8, "Manage Project Progress");
act("a-anp", "admin", 7, 9, "Add New Project");
act("a-apc", "admin", 7, 10, "Attach Project Contract");
act("a-roster", "admin", 7, 11, "Add Registered Employees to Team Roster", true);
act("a-conn", "admin", 7, 12, "Connect Course to Project", true);
act("a-plan", "admin", 7, 13, "Set Meeting Plan");
act("a-sched", "admin", 7, 14, "Set Session Schedule");
node("a-pf", "admin", 7, 15, "fork", undefined, { spanFrom: 5, span: 4 });
act("a-att", "admin", 5, 16, "Record Meeting Attendance");
node("a-hd", "admin", 5, 17, "decision", undefined, { added: true });
act("a-code", "admin", 5, 18, "Issue Course Code", true);
act("a-resch", "admin", 6, 18, "Reschedule Session", true);
node("a-hm", "admin", 5, 19, "decision", undefined, { added: true });
act("a-min", "admin", 7, 16, "Record Session Minutes/No-Show Report");
act("a-share", "admin", 8, 16, "Share Project Document");
node("a-pj", "admin", 7, 20, "join", undefined, { spanFrom: 5, span: 4 });
act("a-upp", "admin", 7, 21, "Update Project Progress");
fin("a-uppf", "admin", 7, 22);

/* Manage User Account: a customer is blocked or unblocked; the team's
   three staff branches as they drew them. */
act("a-ua", "admin", 11, 8, "Manage User Account");
node("a-ud0", "admin", 11, 9, "decision", undefined, { added: true });
act("a-bu", "admin", 9, 10, "Block or Unblock Customer Account", true);
node("a-ud1", "admin", 11, 10, "decision");
act("a-add", "admin", 10, 11, "Add User Account");
act("a-editu", "admin", 11, 11, "Edit User Account");
act("a-deact", "admin", 12, 11, "Deactivate User Account");
node("a-um", "admin", 11, 13, "decision");
fin("a-umf", "admin", 11, 14);

e("a-start", "a-login");
e("a-login", "a-fork");
for (const t of ["a-inq", "a-msc", "a-appt", "a-mpp", "a-ua"]) e("a-fork", t);

e("a-inq", "a-vinq");
e("a-vinq", "a-email");
e("a-email", "a-emailf");

e("a-msc", "a-md1");
e("a-md1", "a-pub", "publish new content");
e("a-md1", "a-edit", "edit or delete");
e("a-pub", "a-mm1");
e("a-edit", "a-mm1");
e("a-mm1", "a-vreg");
e("a-vreg", "a-link");
e("a-link", "a-linkf");

e("a-appt", "a-ad");
e("a-ad", "a-blk", "block a date");
e("a-ad", "a-vbr", "review a request");
e("a-blk", "a-blkf");
e("a-vbr", "a-roa");
e("a-roa", "a-roaf");

e("a-mpp", "a-anp");
e("a-anp", "a-apc");
e("a-apc", "a-roster", undefined, { added: true });
e("a-roster", "a-conn", undefined, { added: true });
e("a-conn", "a-plan", undefined, { added: true });
e("a-plan", "a-sched");
e("a-sched", "a-pf");
for (const t of ["a-att", "a-min", "a-share"]) e("a-pf", t);
e("a-att", "a-hd", undefined, { added: true });
e("a-hd", "a-code", "held", { added: true });
e("a-hd", "a-resch", "not held", { added: true });
e("a-code", "a-hm", undefined, { added: true });
e("a-resch", "a-hm", undefined, { atRow: 19, added: true });
for (const t of ["a-hm", "a-min", "a-share"]) e(t, "a-pj");
e("a-pj", "a-upp");
e("a-upp", "a-uppf");

e("a-ua", "a-ud0", undefined, { added: true });
e("a-ud0", "a-bu", "customer account", { added: true });
e("a-ud0", "a-ud1", "staff account", { added: true });
e("a-ud1", "a-add", "new staff member");
e("a-ud1", "a-editu", "change existing account");
e("a-ud1", "a-deact", "staff member has left");
e("a-bu", "a-um", undefined, { atRow: 13, added: true });
for (const t of ["a-add", "a-editu", "a-deact"]) e(t, "a-um");
e("a-um", "a-umf");

/* ── Accountant ─────────────────────────────────────────────────────── */

node("x-start", "accountant", 2, 5, "start");
act("x-login", "accountant", 2, 6, "Log In to the Web System");
node("x-fork", "accountant", 2, 7, "fork", undefined, { spanFrom: 1, span: 3 });

act("x-gsr", "accountant", 3, 8, "Generate Sales Report");
act("x-srp", "accountant", 3, 9, "Select Report Period");
act("x-esr", "accountant", 3, 11, "Export Sales Report");
fin("x-esrf", "accountant", 3, 12);

obj("x-doc", "accountant", 0, 15, "Shared Project Document", "issued");
act("x-mip", "accountant", 1, 16, "Manage Invoice and Payment");
act("x-enc", "accountant", 1, 17, "Encode Invoice");
node("x-ed", "accountant", 1, 18, "decision");
act("x-plan", "accountant", 2, 19, "Set Payment Plan");
node("x-em", "accountant", 1, 20, "decision");
act("x-issue", "accountant", 1, 22, "Issue Invoice");
fin("x-issuef", "accountant", 1, 23);
/* The payment comes back through the System, which records it. */
act("x-vpl", "accountant", 1, 31, "View Payment List");
fin("x-vplf", "accountant", 1, 32);

e("x-start", "x-login");
e("x-login", "x-fork");
e("x-fork", "x-mip");
e("x-fork", "x-gsr");
e("x-gsr", "x-srp");
e("x-srp", "s-cs");
e("s-cs", "x-esr");
e("x-esr", "x-esrf");

e("x-doc", "x-mip");
e("x-mip", "x-enc");
e("x-enc", "x-ed");
e("x-ed", "x-plan", "paid by installments");
e("x-ed", "x-em", "settled in full");
e("x-plan", "x-em");
e("x-em", "x-issue");
e("x-issue", "x-issuef");
e("x-vpl", "x-vplf");

/* ── System ─────────────────────────────────────────────────────────── */

/* What the web system does by itself, named as the activity diagrams
   name it: the confirmation email (MP-01), the attendance a right code
   records (MP-06), the e-certificate once every lesson is done, the
   payment and its receipt (MP-07, MP-12) and the sales totals (MP-13). */
act("s-conf", "system", 0.5, 4, "Send Account Confirmation", true);
act("s-cs", "system", 0.5, 10, "Compile Sales");
act("s-att", "system", 0.5, 24, "Record Session Attendance");
act("s-cert", "system", 0.5, 27, "Generate E-Certificate", true);
act("s-rcp", "system", 0.5, 30, "Record Customer Payment", true);
act("s-rcpt", "system", 0.5, 31, "Generate Receipt");
fin("s-rcptf", "system", 0.5, 32);

e("s-rcp", "s-rcpt");
e("s-rcpt", "s-rcptf");

/* ── Handoffs between partitions ────────────────────────────────────── */

e("c-sinq", "a-vinq");
e("a-email", "c-iresp");
e("c-event", "a-vreg");
e("a-link", "c-elink");
e("c-req", "a-vbr");
e("a-roa", "c-bdec");
e("a-apc", "x-doc");
e("a-code", "c-code", undefined, { added: true });
e("a-upp", "c-prog");
e("x-issue", "c-inv");
e("s-rcp", "x-vpl", undefined, { added: true });

export const TEAM_ACTIVITY = { lanes: TEAM_LANES, nodes: N, edges: E };

/* ─── Vocabulary and coverage ────────────────────────────────────────── */

/** The team's own names for steps the activity diagrams name otherwise. */
export const TEAM_WORDING = [
  "Open the Web System",
  "Register Account",
  "Request Booking",
  "Send Inquiry",
  "View Invoice",
  "Publish Content",
  "Edit or Delete Content",
  "Reject or Approve Appointment",
  "Record Session Minutes/No-Show Report",
  "Add User Account",
  "Edit User Account",
  "Deactivate User Account",
  "Compile Sales",
  "Export Sales Report",
  "Log In to the Web System",
  // System partition (7 December 2026): the e-certificate is made when the
  // last lesson is done (sequence MP-06 generateCertificatePdf).
  "Generate E-Certificate",
];

const lc = (s: string) => s.toLowerCase();

/**
 * Every action has to be a process or sub-process name off the DFDs, a
 * step name off one of the activity diagrams, or one of the team's own
 * names listed above; every object node a handoff the team drew or one
 * of the additions. Anything else is a typo or a step nobody defined.
 */
export function checkTeamVocabulary(): string[] {
  const problems: string[] = [];
  const known = new Set<string>();
  for (const p of PROCESSES) known.add(lc(p.name));
  for (const d of LEVEL2) for (const s of d.subs) known.add(lc(s.name));
  for (const m of MAJORS) for (const n of m.activity.nodes) if (n.text) known.add(lc(n.text));
  for (const w of TEAM_WORDING) known.add(lc(w));
  for (const nd of N) {
    if (nd.kind === "action" && !known.has(lc(nd.text ?? ""))) {
      problems.push(`team swimlane: "${nd.text}" is no process, step or team name`);
    }
  }
  const ids = new Set(N.map((x) => x.id));
  for (const ed of E) {
    if (!ids.has(ed.from)) problems.push(`team swimlane: edge from unknown "${ed.from}"`);
    if (!ids.has(ed.to)) problems.push(`team swimlane: edge to unknown "${ed.to}"`);
  }
  // Nothing but a start or a final may be a dead end or an orphan.
  for (const nd of N) {
    const out = E.some((ed) => ed.from === nd.id);
    const inn = E.some((ed) => ed.to === nd.id);
    if (nd.kind !== "final" && !out) problems.push(`team swimlane: ${nd.id} leads nowhere`);
    if (nd.kind !== "start" && !inn) problems.push(`team swimlane: nothing leads to ${nd.id}`);
  }
  problems.push(...teamCoverage().filter((r) => r.boxes.length === 0).map((r) => `team swimlane: ${r.num} ${r.name} has no box`));
  return problems;
}

/**
 * Which boxes stand for which level-1 process: the process's own name,
 * one of its level-2 steps, or a step of an activity diagram that covers
 * it.
 */
export function teamCoverage(): { num: string; name: string; boxes: string[] }[] {
  const actions = N.filter((x) => x.kind === "action");
  const laneName = (id: string) => TEAM_LANES.find((l) => l.id === id)!.name;
  return PROCESSES.map((p) => {
    const names = new Set<string>([lc(p.name)]);
    for (const s of LEVEL2.find((d) => d.parent === p.num)?.subs ?? []) names.add(lc(s.name));
    for (const m of MAJORS.filter((m) => m.covers.includes(p.num))) {
      for (const n of m.activity.nodes) if (n.text) names.add(lc(n.text));
    }
    if (p.num === "2.0") names.add("log in to the web system");
    if (p.num === "1.0") names.add("register account");
    const boxes = actions
      .filter((x) => names.has(lc(x.text ?? "")))
      .map((x) => `${x.text} (${laneName(x.lane)})`);
    return { num: p.num, name: p.name, boxes: [...new Set(boxes)] };
  });
}
