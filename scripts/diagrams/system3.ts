/**
 * The swimlane with five partitions.
 *
 * Customer, System, Database, Admin, Accountant. The brief allows all
 * five, and they answer something three lanes cannot: with three, every
 * automatic step has to be attributed to whichever person triggered it,
 * and then the sheet says the customer validates their own registration
 * — which is the one thing a validation step must not say.
 *
 * This is a third sheet, not a replacement. The summary sheet and the
 * detailed three-lane sheet both stay.
 *
 * ── One story per branch ────────────────────────────────────────────
 *
 * The first version of this sheet put every sub-step on it and became
 * unreadable. It summarises now, the way the brief asks: one box for
 * what the person does, one for what the system does with it, one for
 * the records that change, and one for what comes back. Anything finer
 * lives in that process's own activity diagram.
 *
 * ── What goes in which lane ─────────────────────────────────────────
 *
 * Customer, Admin and Accountant hold what a person does.
 *
 * System holds what runs without anybody watching — validating a
 * registration, checking a course tier, searching for an answer,
 * summarising minutes, generating a report. Every one is a level-2
 * sub-process, not an invented step.
 *
 * Database holds object nodes named for the records that move, taken off
 * the level-1 store flows. It is not a lane of activities: a database
 * does not do anything, it is where things land.
 *
 * Neither machine lane has a start, fork or join. Neither begins a
 * session — they are entered from an actor's branch and left back into
 * it, and an initial node there would claim the database wakes up and
 * starts doing things.
 *
 * ── The assistant, which is the part that was wrong ─────────────────
 *
 * Utilize AI Assistance and Send Inquiry read as though every question
 * became an admin inquiry. It does not. The system reads the question,
 * searches the published content, and then there is a decision: if it
 * found an answer the system sends the recommendation back and the
 * branch is over; only when it cannot does the customer send a formal
 * inquiry for the admin to answer. Both outcomes are drawn, and the
 * recommendation comes out of the System lane, because 4.3 SEND
 * RECOMMENDATION is a process step — the database only supplies the
 * content it searched.
 */

import { PROCESSES } from "./model";
import { LEVEL2 } from "./level2";
import type { SysNode, SysEdge, SysLane } from "./system";

/**
 * Lane order is a readability decision, not a convention to follow.
 *
 * Actors first and machines last is the usual arrangement, and on this
 * diagram it was unreadable: the customer's branches dip into System and
 * Database on nearly every step, so each of those lines had to cross the
 * Admin and Accountant lanes and come back. The machine lanes sit
 * between the customer and the office instead, next to everything that
 * talks to them.
 */
export const LANES3: SysLane[] = [
  { id: "customer", name: "CUSTOMER", cols: 8 },
  { id: "system", name: "SYSTEM", cols: 4 },
  { id: "database", name: "DATABASE", cols: 5 },
  { id: "admin", name: "ADMIN", cols: 5 },
  { id: "accountant", name: "ACCOUNTANT", cols: 2 },
];

const N: SysNode[] = [];
const E: SysEdge[] = [];

const n = (
  id: string,
  lane: string,
  col: number,
  row: number,
  kind: SysNode["kind"],
  text?: string,
  state?: string,
  span?: number,
) => {
  N.push({ id, lane, col, row, kind, text, state, span });
  return id;
};
const e = (from: string, to: string, guard?: string) => E.push({ from, to, guard });

const FORK = 5;
const JOIN = 17;
const END = 18;

/* ── Signing in, which all three actors share ───────────────────────── */

n("c-start", "customer", 3, 0, "start");
n("c-login", "customer", 3, 1, "action", "Log In to the Web System");
n("a-start", "admin", 2, 0, "start");
n("a-login", "admin", 2, 1, "action", "Log In to the Web System");
n("x-start", "accountant", 0, 0, "start");
n("x-login", "accountant", 0, 1, "action", "Log In to the Web System");

n("s-check", "system", 0, 2, "action", "Check Account");
n("db-user", "database", 0, 3, "object", "Stored User Records", "read");
n("s-auth", "system", 0, 4, "action", "Authenticate User Roles");

e("c-start", "c-login");
e("a-start", "a-login");
e("x-start", "x-login");
e("c-login", "s-check");
e("a-login", "s-check");
e("x-login", "s-check");
e("s-check", "db-user");
e("db-user", "s-auth");

n("c-fork", "customer", 0, FORK, "fork");
n("a-fork", "admin", 0, FORK, "fork");
n("x-fork", "accountant", 0, FORK, "fork");
e("s-auth", "c-fork");
e("s-auth", "a-fork");
e("s-auth", "x-fork");

/* ── Customer ───────────────────────────────────────────────────────── */

n("c-content", "customer", 0, 6, "action", "View Services Content");
n("c-feedback", "customer", 1, 6, "action", "Submit Feedback");

n("c-course", "customer", 2, 6, "action", "Enroll Course");
n("c-pay", "customer", 2, 9, "action", "Send Payment");

n("c-event", "customer", 3, 6, "action", "Register Event");
n("c-elink", "customer", 3, 14, "object", "Meeting Link", "issued");

/* The assistant gets two columns because it has two endings, and they
   cannot share one: a recommendation finishes the branch where it is,
   and an inquiry carries on through the admin. Stacked in one column,
   the line from the recommendation to the join would run through the
   inquiry and read as feeding it. */
n("c-ai", "customer", 4, 6, "action", "Utilize AI Assistance and Send Inquiry");
n("c-rec", "customer", 4, 11, "object", "Chatbot Recommendation", "issued");
n("c-send", "customer", 5, 10, "action", "Send Inquiry");
n("c-resp", "customer", 5, 14, "object", "Inquiry Response", "issued");

n("c-book", "customer", 6, 6, "action", "Book an Appointment");
n("c-dec", "customer", 6, 14, "object", "Booking Decision", "issued");

n("c-vlist", "customer", 7, 6, "action", "View Project List");
n("c-prog", "customer", 7, 14, "object", "Project Progress", "issued");
n("c-vinv", "customer", 7, 15, "action", "View Invoice");

n("c-join", "customer", 0, JOIN, "join");
n("c-end", "customer", 3, END, "end");

for (const t of [
  "c-content", "c-feedback", "c-course", "c-event",
  "c-ai", "c-book", "c-vlist",
]) {
  e("c-fork", t);
}

/* ── System ─────────────────────────────────────────────────────────── */

n("s-tier", "system", 1, 7, "action", "Check Course Tier");
n("s-gen", "system", 1, 9, "action", "Generate Sales Report");

n("s-valid", "system", 2, 7, "action", "Validate Event Registration");
n("s-sum", "system", 2, 8, "action", "Summarize Session Minutes");

n("s-read", "system", 3, 7, "action", "Read Inquiry");
n("s-search", "system", 3, 8, "action", "Search Answer");
n("s-found", "system", 3, 9, "decision");
n("s-rec", "system", 3, 10, "action", "Send Recommendation");

n("s-sendresp", "system", 0, 13, "action", "Send Email Response");

/* ── Database ───────────────────────────────────────────────────────── */

n("db-content", "database", 1, 7, "object", "Published Content", "read");
n("db-feedback", "database", 1, 8, "object", "Feedback Details", "saved");
n("db-pay", "database", 1, 10, "object", "Customer Payment", "recorded");

n("db-event", "database", 2, 8, "object", "Event Registrant Details", "saved");
n("db-appt", "database", 2, 9, "object", "Appointment Details", "saved");
n("db-updappt", "database", 2, 12, "object", "Updated Appointment Details", "saved");

n("db-cont", "database", 3, 7, "object", "Content Details", "saved");
n("db-minutes", "database", 3, 9, "object", "Session Minutes Records", "saved");
n("db-inq", "database", 3, 11, "object", "Inquiry Details", "saved");
n("db-status", "database", 3, 12, "object", "Updated Project Status", "saved");

n("db-newuser", "database", 4, 7, "object", "New User Account", "saved");
n("db-payrec", "database", 4, 8, "object", "Payment Records", "read");
n("db-invoice", "database", 4, 10, "object", "Invoice Details", "saved");

/* ── Admin ──────────────────────────────────────────────────────────── */

n("a-content", "admin", 0, 6, "action", "Manage Services Content");
n("a-regs", "admin", 0, 11, "action", "View Event Registrant");
n("a-elink", "admin", 0, 12, "action", "Send Meeting Link by Email");

n("a-appt", "admin", 1, 11, "action", "Manage Appointment");
n("a-inquiry", "admin", 2, 12, "action", "Manage Inquiry");

n("a-lead", "admin", 3, 6, "action", "Manage Project Lead");
n("a-progress", "admin", 3, 11, "action", "Update Project Progress");

n("a-user", "admin", 4, 6, "action", "Manage User Account");

n("a-join", "admin", 0, JOIN, "join");
n("a-end", "admin", 2, END, "end");

/* Inquiries and appointments are not started by the admin — a customer
   starts them. The fork only says the admin is free to pick them up. */
for (const t of ["a-content", "a-lead", "a-user", "a-appt", "a-inquiry"]) {
  e("a-fork", t);
}

/* ── Accountant ─────────────────────────────────────────────────────── */

n("x-period", "accountant", 1, 6, "action", "Select Report Period");
n("x-doc", "accountant", 1, 8, "object", "Shared Project Document", "issued");
n("x-invoice", "accountant", 0, 9, "action", "Manage Invoice and Payment");

n("x-join", "accountant", 0, JOIN, "join");
n("x-end", "accountant", 0, END, "end");

e("x-fork", "x-period");
e("x-fork", "x-invoice");

/* ── Reading the public site ────────────────────────────────────────── */

e("c-content", "db-content");
e("db-content", "c-join");

e("c-feedback", "db-feedback");
e("db-feedback", "c-join");

/* ── Enrolling, and paying for a premium course ─────────────────────── */

e("c-course", "s-tier");
e("s-tier", "c-pay");
e("c-pay", "db-pay");
e("db-pay", "c-join");

/* ── Registering for an event, and getting the link ─────────────────── */

e("c-event", "s-valid");
e("s-valid", "db-event");
e("db-event", "a-regs");
e("a-regs", "a-elink");
e("a-elink", "c-elink");
e("a-elink", "a-join");
e("c-elink", "c-join");

/* ── The assistant, and the inquiry it becomes when it cannot answer ── */

e("c-ai", "s-read");
e("s-read", "s-search");
e("s-search", "s-found");
e("s-found", "s-rec", "answer found in the content");
e("s-rec", "c-rec");
e("c-rec", "c-join");
e("s-found", "c-send", "no answer in the content");
e("c-send", "db-inq");
e("db-inq", "a-inquiry");
e("a-inquiry", "s-sendresp");
e("a-inquiry", "a-join");
e("s-sendresp", "c-resp");
e("c-resp", "c-join");

/* ── Booking a consultation ─────────────────────────────────────────── */

e("c-book", "db-appt");
e("db-appt", "a-appt");
e("a-appt", "db-updappt");
e("a-appt", "a-join");
e("db-updappt", "c-dec");
e("c-dec", "c-join");

/* ── Running an engagement, and what the customer sees of it ────────── */

e("a-content", "db-cont");
e("db-cont", "a-join");

e("a-lead", "s-sum");
e("a-lead", "x-doc");
e("s-sum", "db-minutes");
e("db-minutes", "a-progress");
e("a-progress", "db-status");
e("db-status", "c-prog");
e("db-status", "a-join");

e("c-vlist", "c-prog");
e("c-prog", "c-vinv");
e("c-vinv", "c-join");

e("a-user", "db-newuser");
e("db-newuser", "a-join");

/* ── Billing, and reporting ─────────────────────────────────────────── */

e("x-doc", "x-invoice");
e("x-invoice", "db-invoice");
e("x-invoice", "x-join");
e("db-invoice", "c-vinv");

e("x-period", "db-payrec");
e("db-payrec", "s-gen");
e("s-gen", "x-join");

e("c-join", "c-end");
e("a-join", "a-end");
e("x-join", "x-end");

export const FIVE_LANE_ACTIVITY = { lanes: LANES3, nodes: N, edges: E };

/* ─── Checks ─────────────────────────────────────────────────────────── */

/**
 * The same checks the other two sheets get. The System lane is held to
 * the sub-process names because an invented system step is exactly the
 * kind of thing that survives a review and then cannot be traced to any
 * data flow diagram; the Database lane is held to the level-1 store
 * flows for the same reason.
 */
export function checkFiveLane(): string[] {
  const problems: string[] = [];

  const steps = new Set<string>();
  for (const p of PROCESSES) steps.add(p.name.toLowerCase());
  for (const d of LEVEL2) for (const s of d.subs) steps.add(s.name.toLowerCase());
  steps.add("log in to the web system");

  const flows = new Set<string>();
  for (const p of PROCESSES) {
    for (const f of [...p.left, ...p.right]) flows.add(f.label.toLowerCase());
  }

  for (const node of N) {
    if (node.kind === "action" && !steps.has((node.text ?? "").toLowerCase())) {
      problems.push(`five-lane: "${node.text}" is not a process or sub-process name`);
    }
    if (node.kind === "object" && !flows.has((node.text ?? "").toLowerCase())) {
      problems.push(`five-lane: object ": ${node.text}" is not a data flow on level 1`);
    }
  }

  const byId = new Map(N.map((x) => [x.id, x]));
  for (const edge of E) {
    const f = byId.get(edge.from);
    const t = byId.get(edge.to);
    if (!f) problems.push(`five-lane: edge from unknown "${edge.from}"`);
    if (!t) problems.push(`five-lane: edge to unknown "${edge.to}"`);
    if (f && t && f.lane !== t.lane && t.row <= f.row && t.kind !== "join") {
      problems.push(
        `five-lane: handoff ${edge.from} (row ${f.row}) -> ${edge.to} (row ${t.row}) runs backwards`,
      );
    }
  }

  const seat = new Map<string, string>();
  for (const node of N) {
    const key = `${node.lane}|${node.row}|${node.col}`;
    if (seat.has(key)) problems.push(`five-lane: ${node.id} and ${seat.get(key)} share a cell`);
    seat.set(key, node.id);
  }

  for (const edge of E) {
    const f = byId.get(edge.from);
    const t = byId.get(edge.to);
    if (!f || !t || f.lane !== t.lane || f.col !== t.col) continue;
    for (const q of N) {
      if (
        q.lane === f.lane &&
        q.col === f.col &&
        q.row > Math.min(f.row, t.row) &&
        q.row < Math.max(f.row, t.row)
      ) {
        problems.push(`five-lane: ${edge.from} -> ${edge.to} passes ${q.id} in its own column`);
      }
    }
  }

  /* A fork branch drops straight down its target's column, so anything
     standing in that column between the bar and the branch is in the
     way. */
  for (const edge of E) {
    const f = byId.get(edge.from);
    const t = byId.get(edge.to);
    if (!f || !t || f.kind !== "fork") continue;
    for (const q of N) {
      if (q.lane === t.lane && q.col === t.col && q.row > f.row && q.row < t.row) {
        problems.push(`five-lane: fork branch to ${edge.to} drops through ${q.id}`);
      }
    }
  }

  /* The two machine lanes must not start or finish anything. */
  for (const node of N) {
    if (
      (node.lane === "system" || node.lane === "database") &&
      !["action", "object", "decision"].includes(node.kind)
    ) {
      problems.push(`five-lane: ${node.lane} lane should not hold a ${node.kind} node`);
    }
    if (node.lane === "database" && node.kind !== "object") {
      problems.push(`five-lane: ${node.id} is not an object node — the Database lane holds records, not steps`);
    }
  }

  /* Every branch out of a decision needs a guard, or the reader cannot
     tell which way the assistant went. */
  for (const node of N.filter((x) => x.kind === "decision")) {
    for (const edge of E.filter((x) => x.from === node.id)) {
      if (!edge.guard) problems.push(`five-lane: branch ${edge.from} -> ${edge.to} has no guard`);
    }
  }

  const drawn = new Set(
    N.filter((x) => x.kind === "action").map((x) => (x.text ?? "").toLowerCase()),
  );
  for (const p of PROCESSES) {
    if (drawn.has(p.name.toLowerCase())) continue;
    const subs = LEVEL2.find((d) => d.parent === p.num)?.subs ?? [];
    if (subs.some((s) => drawn.has(s.name.toLowerCase()))) continue;
    if (p.num === "1.0" && drawn.has("log in to the web system")) continue;
    problems.push(`five-lane: level-1 process ${p.num} ${p.name} has no box`);
  }
  return problems;
}
