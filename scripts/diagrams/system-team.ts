/**
 * The team's swimlane, as data.
 *
 * The team drew the whole-system swimlane themselves (15 October 2026)
 * and asked that it be kept as they drew it — their partitions, their
 * branches, their names and their handoffs — with only the changes made
 * since added to it. This file is that drawing, node for node, laid on
 * the shared row grid of system-render.ts so it is drawn and checked
 * like every other sheet. What the team did not draw is marked `added`,
 * and the viewer lists it, so they can see exactly what was put in:
 *
 *   Customer     Register Account goes on to Log In (it had no outgoing
 *                flow); Select Discussion Topics; View My Profile and
 *                Progress; a course is [asynchronous] or [synchronous]
 *                (it read [course open] / [course locked]) and the code
 *                arrives as ": Session Code [issued]"; Download
 *                E-Certificate; Send Invoice Payment, which is where
 *                ": Customer Payment" comes from.
 *   Consultant   Set Course as Asynchronous or Synchronous before a new
 *                course is published; Add Registered Employees to Team
 *                Roster and Connect Course to Project; a session [held]
 *                gets Set Synchronous Course for Session and Issue Course
 *                Code, one [not held] gets Reschedule Session; Block or
 *                Unblock Customer Account.
 *
 * The team's own wording stays where it differs from the activity
 * diagrams (Request Booking, Publish Content, Compile Sales, …): those
 * names are listed in TEAM_WORDING so the vocabulary check accepts them
 * and nothing else slips in unnoticed.
 *
 * Rows are a schedule, as in the other swimlanes: a handoff is drawn
 * along the gap above the row it lands on, so the receiving box always
 * sits lower than the box that sends.
 */

import type { NodeKind, SysEdge, SysLane, SysNode } from "./system";
import { PROCESSES } from "./model";
import { LEVEL2 } from "./level2";
import { MAJORS } from "./major";

export const TEAM_LANES: SysLane[] = [
  { id: "customer", name: "CUSTOMER", cols: 9 },
  { id: "admin", name: "CONSULTANT", cols: 14 },
  { id: "accountant", name: "ACCOUNTANT", cols: 5 },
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

node("c-start", "customer", 4, 0, "start");
act("c-open", "customer", 4, 1, "Open the Web System");
node("c-acct", "customer", 4, 2, "decision");
act("c-reg", "customer", 5, 3, "Register Account");
act("c-login", "customer", 4, 4, "Log In");
node("c-fork", "customer", 4, 5, "fork");

act("c-browse", "customer", 2, 6, "Browse Services Content");
act("c-ai", "customer", 6, 6, "Utilize AI Assistance and Send Inquiry");
act("c-vpd", "customer", 8, 6, "View Project Document");

/* What a customer can do once browsing: the team's nested fork. */
node("c-bfork", "customer", 2, 7, "fork", undefined, { spanFrom: 0, span: 6 });
act("c-fb", "customer", 0, 8, "Submit Feedback");
fin("c-fbf", "customer", 0, 9);
act("c-enroll", "customer", 1, 8, "Enroll Course");
act("c-book", "customer", 2, 8, "Book an Appointment");
act("c-prof", "customer", 3, 8, "Manage Profile");
act("c-event", "customer", 5, 8, "Register Event");

/* Utilize AI Assistance and Send Inquiry. */
node("c-aid", "customer", 6, 7, "decision");
obj("c-rec", "customer", 6, 8, "Chatbot Recommendation", "issued");
fin("c-recf", "customer", 6, 9);
act("c-sinq", "customer", 7, 8, "Send Inquiry");
obj("c-iresp", "customer", 7, 11, "Inquiry Response", "issued");
fin("c-irespf", "customer", 7, 12);

/* Book an Appointment. */
act("c-sel", "customer", 2, 9, "Select Date and Three Times");
act("c-topic", "customer", 2, 10, "Select Discussion Topics", true);
act("c-req", "customer", 2, 11, "Request Booking");
obj("c-bdec", "customer", 2, 14, "Booking Decision", "issued");
obj("c-blink", "customer", 2, 16, "Meeting Link", "issued");
act("c-status", "customer", 2, 17, "View Appointment Status");
fin("c-statusf", "customer", 2, 18);

/* Manage Profile: the profile and its progress (bookings, events,
   courses, the project) first — the team's list of 15 October. */
act("c-myp", "customer", 3, 9, "View My Profile and Progress", true);
node("c-pd", "customer", 3, 10, "decision");
act("c-pw", "customer", 3, 11, "Update Password");
fin("c-pwf", "customer", 3, 12);
act("c-del", "customer", 4, 11, "Delete Account");
fin("c-delf", "customer", 4, 12);

/* Register Event. */
obj("c-elink", "customer", 5, 15, "Meeting Link", "issued");
fin("c-elinkf", "customer", 5, 16);

/* Enroll Course: asynchronous opens at once; synchronous waits for the
   session's code. */
node("c-ed", "customer", 1, 18, "decision");
obj("c-code", "customer", 0, 18, "Session Code", "issued", true);
act("c-enter", "customer", 0, 19, "Enter Session Code");
act("c-rsa", "customer", 0, 20, "Record Session Attendance");
node("c-em", "customer", 1, 21, "decision");
act("c-startc", "customer", 1, 22, "Start Course");
act("c-take", "customer", 1, 23, "Take Lesson");
act("c-cert", "customer", 1, 24, "View E-Certificate");
act("c-dl", "customer", 1, 25, "Download E-Certificate", true);
fin("c-dlf", "customer", 1, 26);

/* View Project Document: progress, the issued invoice, and paying it. */
obj("c-prog", "customer", 8, 21, "Project Progress", "issued");
obj("c-inv", "customer", 8, 22, "Issued Invoice", "issued");
act("c-vinv", "customer", 8, 23, "View Invoice");
act("c-pay", "customer", 8, 24, "Send Invoice Payment", true);
fin("c-payf", "customer", 8, 25);

e("c-start", "c-open");
e("c-open", "c-acct");
e("c-acct", "c-reg", "no account yet");
e("c-acct", "c-login", "has an account");
e("c-reg", "c-login", undefined, { added: true });
e("c-login", "c-fork");
for (const t of ["c-browse", "c-ai", "c-vpd"]) e("c-fork", t);
e("c-browse", "c-bfork");
for (const t of ["c-fb", "c-enroll", "c-book", "c-prof", "c-event"]) e("c-bfork", t);
e("c-fb", "c-fbf");

e("c-ai", "c-aid");
e("c-aid", "c-rec", "answer found");
e("c-aid", "c-sinq", "cannot answer");
e("c-rec", "c-recf");
e("c-iresp", "c-irespf");

e("c-book", "c-sel");
e("c-sel", "c-topic", undefined, { added: true });
e("c-topic", "c-req", undefined, { added: true });
e("c-bdec", "c-blink");
e("c-blink", "c-status");
e("c-status", "c-statusf");

e("c-prof", "c-myp", undefined, { added: true });
e("c-myp", "c-pd", undefined, { added: true });
e("c-pd", "c-pw", "change password");
e("c-pd", "c-del", "delete account");
e("c-pw", "c-pwf");
e("c-del", "c-delf");

e("c-elink", "c-elinkf");

e("c-enroll", "c-ed");
e("c-ed", "c-enter", "synchronous course");
e("c-ed", "c-em", "asynchronous course");
e("c-code", "c-enter", undefined, { added: true });
e("c-enter", "c-rsa");
e("c-rsa", "c-em");
e("c-em", "c-startc");
e("c-startc", "c-take");
e("c-take", "c-cert");
e("c-cert", "c-dl", undefined, { added: true });
e("c-dl", "c-dlf", undefined, { added: true });

e("c-vpd", "c-prog");
e("c-prog", "c-inv");
e("c-inv", "c-vinv");
e("c-vinv", "c-pay", undefined, { added: true });
e("c-pay", "c-payf", undefined, { added: true });

/* ── Consultant ─────────────────────────────────────────────────────── */

node("a-start", "admin", 8, 3, "start");
act("a-login", "admin", 8, 4, "Log In to the Web System");
node("a-fork", "admin", 8, 5, "fork");

/* Manage Services Content: a new course is set asynchronous or
   synchronous before it is published (the team's list of 15 October). */
act("a-msc", "admin", 0, 6, "Manage Services Content");
node("a-md1", "admin", 0, 7, "decision");
act("a-edit", "admin", 2, 8, "Edit or Delete Content");
node("a-md2", "admin", 0, 8, "decision", undefined, { added: true });
act("a-deliv", "admin", 1, 9, "Set Course as Asynchronous or Synchronous", true);
node("a-mm2", "admin", 0, 10, "decision", undefined, { added: true });
act("a-pub", "admin", 0, 11, "Publish Content");
node("a-mm1", "admin", 0, 12, "decision");
act("a-vreg", "admin", 0, 13, "View Event Registrant");
act("a-link", "admin", 0, 14, "Send Meeting Link by Email");
fin("a-linkf", "admin", 0, 15);

/* Manage Inquiry. */
act("a-inq", "admin", 3, 6, "Manage Inquiry");
act("a-vinq", "admin", 3, 9, "View Inquiry");
act("a-email", "admin", 3, 10, "Send Email Response");
fin("a-emailf", "admin", 3, 11);

/* Manage Appointment. */
act("a-appt", "admin", 4, 6, "Manage Appointment");
node("a-ad", "admin", 4, 7, "decision");
act("a-blk", "admin", 5, 8, "Block Schedule");
fin("a-blkf", "admin", 5, 9);
act("a-vbr", "admin", 4, 12, "View Booking Request");
act("a-roa", "admin", 4, 13, "Reject or Approve Appointment");
node("a-rd", "admin", 4, 14, "decision");
act("a-slink", "admin", 4, 15, "Send Meeting Link by Email");
node("a-rm", "admin", 4, 16, "decision");
fin("a-rmf", "admin", 4, 17);

/* Manage Project Progress: the employees and the courses, and a held
   session's code (the team's list of 13 October). */
act("a-mpp", "admin", 8, 6, "Manage Project Progress");
act("a-anp", "admin", 8, 7, "Add New Project");
act("a-apc", "admin", 8, 8, "Attach Project Contract");
act("a-roster", "admin", 8, 9, "Add Registered Employees to Team Roster", true);
act("a-conn", "admin", 8, 10, "Connect Course to Project", true);
act("a-plan", "admin", 8, 11, "Set Meeting Plan");
act("a-sched", "admin", 8, 12, "Set Session Schedule");
node("a-pf", "admin", 8, 13, "fork", undefined, { spanFrom: 7, span: 3 });
act("a-att", "admin", 7, 14, "Record Meeting Attendance");
node("a-hd", "admin", 7, 15, "decision", undefined, { added: true });
act("a-setc", "admin", 7, 16, "Set Synchronous Course for Session", true);
act("a-code", "admin", 7, 17, "Issue Course Code", true);
act("a-resch", "admin", 6, 16, "Reschedule Session", true);
node("a-hm", "admin", 7, 18, "decision", undefined, { added: true });
act("a-min", "admin", 8, 14, "Record Session Minutes/No-Show Report");
act("a-share", "admin", 9, 14, "Share Project Document");
node("a-pj", "admin", 8, 19, "join", undefined, { spanFrom: 7, span: 3 });
act("a-upp", "admin", 8, 20, "Update Project Progress");
fin("a-uppf", "admin", 8, 21);

/* Manage User Account: a customer is blocked or unblocked; the team's
   three staff branches as they drew them. */
act("a-ua", "admin", 12, 6, "Manage User Account");
node("a-ud0", "admin", 12, 7, "decision", undefined, { added: true });
act("a-bu", "admin", 10, 8, "Block or Unblock Customer Account", true);
node("a-ud1", "admin", 12, 8, "decision");
act("a-add", "admin", 11, 9, "Add User Account");
act("a-editu", "admin", 12, 9, "Edit User Account");
act("a-deact", "admin", 13, 9, "Deactivate User Account");
node("a-um", "admin", 12, 11, "decision");
act("a-save", "admin", 12, 12, "Save to User Records");
fin("a-savef", "admin", 12, 13);

e("a-start", "a-login");
e("a-login", "a-fork");
for (const t of ["a-msc", "a-inq", "a-appt", "a-mpp", "a-ua"]) e("a-fork", t);

e("a-msc", "a-md1");
e("a-md1", "a-edit", "edit or delete");
e("a-md1", "a-md2", "publish new content");
e("a-md2", "a-deliv", "new course", { added: true });
e("a-md2", "a-mm2", "newsletter or event", { added: true });
e("a-deliv", "a-mm2", undefined, { added: true });
e("a-mm2", "a-pub", undefined, { added: true });
e("a-pub", "a-mm1");
e("a-edit", "a-mm1", undefined, { atRow: 12 });
e("a-mm1", "a-vreg");
e("a-vreg", "a-link");
e("a-link", "a-linkf");

e("a-inq", "a-vinq");
e("a-vinq", "a-email");
e("a-email", "a-emailf");

e("a-appt", "a-ad");
e("a-ad", "a-blk", "block a date");
e("a-ad", "a-vbr", "review a request");
e("a-blk", "a-blkf");
e("a-vbr", "a-roa");
e("a-roa", "a-rd");
e("a-rd", "a-slink", "approved");
e("a-rd", "a-rm", "rejected");
e("a-slink", "a-rm");
e("a-rm", "a-rmf");

e("a-mpp", "a-anp");
e("a-anp", "a-apc");
e("a-apc", "a-roster", undefined, { added: true });
e("a-roster", "a-conn", undefined, { added: true });
e("a-conn", "a-plan", undefined, { added: true });
e("a-plan", "a-sched");
e("a-sched", "a-pf");
for (const t of ["a-att", "a-min", "a-share"]) e("a-pf", t);
e("a-att", "a-hd", undefined, { added: true });
e("a-hd", "a-setc", "held", { added: true });
e("a-hd", "a-resch", "not held", { added: true });
e("a-setc", "a-code", undefined, { added: true });
e("a-code", "a-hm", undefined, { added: true });
e("a-resch", "a-hm", undefined, { atRow: 18, added: true });
for (const t of ["a-hm", "a-min", "a-share"]) e(t, "a-pj");
e("a-pj", "a-upp");
e("a-upp", "a-uppf");

e("a-ua", "a-ud0", undefined, { added: true });
e("a-ud0", "a-bu", "customer account", { added: true });
e("a-ud0", "a-ud1", "staff account", { added: true });
e("a-ud1", "a-add", "new staff member");
e("a-ud1", "a-editu", "change existing account");
e("a-ud1", "a-deact", "staff member has left");
e("a-bu", "a-um", undefined, { atRow: 11, added: true });
for (const t of ["a-add", "a-editu", "a-deact"]) e(t, "a-um");
e("a-um", "a-save");
e("a-save", "a-savef");

/* ── Accountant ─────────────────────────────────────────────────────── */

node("x-start", "accountant", 1, 3, "start");
act("x-login", "accountant", 1, 4, "Log In to the Web System");
node("x-fork", "accountant", 1, 5, "fork");

obj("x-doc", "accountant", 0, 9, "Shared Project Document", "issued");
act("x-mip", "accountant", 1, 10, "Manage Invoice and Payment");
act("x-enc", "accountant", 1, 11, "Encode Invoice");
node("x-ed", "accountant", 1, 12, "decision");
act("x-plan", "accountant", 2, 13, "Set Payment Plan");
node("x-em", "accountant", 1, 14, "decision");
act("x-issue", "accountant", 1, 15, "Issue Invoice");
obj("x-pay", "accountant", 0, 25, "Customer Payment", "recorded");
act("x-vpl", "accountant", 1, 26, "View Payment List");
act("x-rcpt", "accountant", 1, 27, "Generate Receipt");
fin("x-rcptf", "accountant", 1, 28);

act("x-gsr", "accountant", 3, 6, "Generate Sales Report");
act("x-srp", "accountant", 3, 7, "Select Report Period");
act("x-cs", "accountant", 3, 8, "Compile Sales");
node("x-sd", "accountant", 3, 9, "decision");
act("x-esr", "accountant", 3, 10, "Export Sales Report");
act("x-nr", "accountant", 4, 10, "Show No Records for Period");
node("x-sm", "accountant", 3, 11, "decision");
fin("x-smf", "accountant", 3, 12);

e("x-start", "x-login");
e("x-login", "x-fork");
e("x-fork", "x-mip");
e("x-fork", "x-gsr");
e("x-doc", "x-mip");
e("x-mip", "x-enc");
e("x-enc", "x-ed");
e("x-ed", "x-plan", "paid by installments");
e("x-ed", "x-em", "settled in full");
e("x-plan", "x-em");
e("x-em", "x-issue");
e("x-issue", "x-vpl");
e("x-pay", "x-vpl");
e("x-vpl", "x-rcpt");
e("x-rcpt", "x-rcptf");

e("x-gsr", "x-srp");
e("x-srp", "x-cs");
e("x-cs", "x-sd");
e("x-sd", "x-esr", "records found");
e("x-sd", "x-nr", "no records in period");
e("x-esr", "x-sm");
e("x-nr", "x-sm");
e("x-sm", "x-smf");

/* ── Handoffs between partitions ────────────────────────────────────── */

e("c-event", "a-vreg");
e("a-link", "c-elink");
e("c-sinq", "a-vinq");
e("a-email", "c-iresp");
e("c-req", "a-vbr");
e("a-roa", "c-bdec");
e("a-slink", "c-blink");
e("a-apc", "x-doc");
e("a-upp", "c-prog");
e("x-issue", "c-inv");
e("c-pay", "x-pay", undefined, { added: true });
e("a-code", "c-code", undefined, { added: true });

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
