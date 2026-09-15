/**
 * The swimlane with five partitions.
 *
 * Customer, Admin, Accountant, System, Database. The brief allows all
 * five, and they answer a question the three-lane sheets cannot: not
 * only who is responsible, but which tier does the work. A customer
 * submits; the system validates; the database keeps it.
 *
 * This is a third sheet, not a replacement. The summary sheet and the
 * detailed three-lane sheet both stay — they are all generated from the
 * same model, so none of them can drift from the data flow diagrams,
 * and a panel may ask for any of the three.
 *
 * ── What goes in which lane ─────────────────────────────────────────
 *
 * Customer, Admin and Accountant hold what a person does: the steps a
 * user would describe if you asked them what they did.
 *
 * System holds what runs without anybody watching — validating a
 * registration, checking a course tier, summarising minutes, compiling a
 * report. Every one is a level-2 sub-process, not an invented step.
 *
 * Database holds object nodes named for the records that move, taken off
 * the level-1 store flows. It is not a lane of activities: a database
 * does not do anything, it is where things land. That is why the boxes
 * there are square-cornered objects with a state, and why the lane has
 * no start, fork or join of its own.
 *
 * System has no start or join either. Neither tier begins a session —
 * they are entered from an actor's branch and left back into it, and
 * giving them an initial node would claim the database wakes up and
 * starts doing things.
 *
 * ── Rows, and why they are where they are ───────────────────────────
 *
 * The same rule as the three-lane sheet: a handoff is drawn along the
 * band above the row it lands on, so it can only be read running down
 * the page. With five lanes there are far more of them, so the bands
 * have to be deeper — the metrics for this sheet widen the row gap, and
 * the build fails if more handoffs land on a row than fit above it.
 *
 *   0–1    everybody signs in
 *   2–4    the system checks the credentials against the database
 *   5      fork
 *   6–17   the work, each branch dipping into System and Database
 *   19     join, 20 end
 */

import { PROCESSES } from "./model";
import { LEVEL2 } from "./level2";
import type { SysNode, SysEdge, SysLane } from "./system";

/**
 * Lane order is a readability decision, not a convention to follow.
 *
 * Actors first and machines last is the usual arrangement, and on this
 * diagram it was unreadable: the customer's branches dip into System and
 * Database on every step, so every one of those lines had to cross the
 * Admin and Accountant lanes and back. Putting the two machine lanes
 * between the customer and the office instead puts them next to
 * everything that talks to them — Database is the busiest lane on the
 * sheet, and now nothing is more than one lane away from it.
 */
export const LANES3: SysLane[] = [
  { id: "customer", name: "CUSTOMER", cols: 7 },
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
const JOIN = 19;
const END = 20;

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

/* 0 — the public site */
n("c-content", "customer", 0, 6, "action", "View Services Content");
n("c-sub", "customer", 0, 10, "action", "Subscribe to Updates");

/* 1 — feedback */
n("c-feedback", "customer", 1, 6, "action", "Submit Feedback");

/* 2 — courses and the payment a premium one needs */
n("c-course", "customer", 2, 6, "action", "Enroll Course");
n("c-pay", "customer", 2, 10, "action", "Send Payment");
n("c-confirm", "customer", 2, 11, "action", "Confirm Payment");

/* 3 — events */
n("c-event", "customer", 3, 6, "action", "Register Event");
n("c-elink", "customer", 3, 15, "object", "Meeting Link", "issued");

/* 4 — the assistant, and the inquiry it becomes */
n("c-ai", "customer", 4, 6, "action", "Utilize AI Assistance and Send Inquiry");
n("c-resp", "customer", 4, 16, "object", "Inquiry Response", "issued");

/* 5 — appointments */
n("c-book", "customer", 5, 6, "action", "Book an Appointment");
n("c-dec", "customer", 5, 15, "object", "Booking Decision", "issued");
n("c-status", "customer", 5, 16, "action", "View Appointment Status");

/* 6 — the engagement */
n("c-vlist", "customer", 6, 6, "action", "View Project List");
n("c-prog", "customer", 6, 15, "object", "Project Progress", "issued");
n("c-vinv", "customer", 6, 18, "action", "View Invoice");

n("c-join", "customer", 0, JOIN, "join");
n("c-end", "customer", 3, END, "end");

for (const t of [
  "c-content", "c-feedback", "c-course", "c-event",
  "c-ai", "c-book", "c-vlist",
]) {
  e("c-fork", t);
}

/* ── Admin ──────────────────────────────────────────────────────────── */

n("a-content", "admin", 0, 6, "action", "Manage Services Content");
n("a-regs", "admin", 0, 12, "action", "View Event Registrant");
n("a-elink", "admin", 0, 13, "action", "Send Meeting Link by Email");

n("a-inquiry", "admin", 1, 11, "action", "Manage Inquiry");
n("a-save", "admin", 1, 12, "action", "Save Response");

n("a-appt", "admin", 2, 11, "action", "Manage Appointment");
n("a-approve", "admin", 2, 12, "action", "Reject or Approve Appointment");

n("a-lead", "admin", 3, 6, "action", "Manage Project Lead");
n("a-minutes", "admin", 3, 7, "action", "Record Session Minutes");
n("a-progress", "admin", 3, 12, "action", "Update Project Progress");

n("a-user", "admin", 4, 6, "action", "Manage User Account");
n("a-adduser", "admin", 4, 7, "action", "Add User Account");

n("a-join", "admin", 0, JOIN, "join");
n("a-end", "admin", 2, END, "end");

for (const t of ["a-content", "a-lead", "a-user"]) e("a-fork", t);
/* Inquiries and appointments are not started by the admin — they are
   started by a customer, and the fork only says the admin is free to
   pick them up. */
e("a-fork", "a-inquiry");
e("a-fork", "a-appt");

/* ── Accountant ─────────────────────────────────────────────────────── */

n("x-invoice", "accountant", 0, 13, "action", "Manage Invoice and Payment");
n("x-issue", "accountant", 0, 14, "action", "Issue Invoice");

n("x-period", "accountant", 1, 6, "action", "Select Report Period");

n("x-join", "accountant", 0, JOIN, "join");
n("x-end", "accountant", 0, END, "end");

e("x-fork", "x-invoice");
e("x-fork", "x-period");

/* ── System ─────────────────────────────────────────────────────────── */

n("s-tier", "system", 1, 7, "action", "Check Course Tier");
n("s-amount", "system", 1, 12, "action", "Check Amount");
n("s-grant", "system", 1, 14, "action", "Grant Access");
n("s-sendresp", "system", 1, 15, "action", "Send Email Response");

n("s-valid", "system", 2, 7, "action", "Validate Event Registration");
n("s-savereg", "system", 2, 8, "action", "Save Registrant");
n("s-balance", "system", 2, 16, "action", "Update Invoice Balance");

n("s-read", "system", 3, 7, "action", "Read Inquiry");
n("s-search", "system", 3, 8, "action", "Search Answer");
n("s-sum", "system", 3, 9, "action", "Summarize Session Minutes");
n("s-compile", "system", 3, 12, "action", "Compile Sales Data");
n("s-gen", "system", 3, 13, "action", "Generate Sales Report");


/* ── Database ───────────────────────────────────────────────────────── */

n("db-content", "database", 0, 7, "object", "Published Content", "read");
n("db-newuser", "database", 0, 9, "object", "New User Account", "saved");
n("db-minutes", "database", 0, 10, "object", "Session Minutes Records", "saved");

n("db-feedback", "database", 1, 7, "object", "Feedback Details", "saved");
n("db-sub", "database", 1, 11, "object", "Subscriber Details", "saved");
n("db-status", "database", 1, 13, "object", "Updated Project Status", "saved");

n("db-course", "database", 2, 8, "object", "Course Details", "read");
n("db-payment", "database", 2, 13, "object", "Customer Payment", "recorded");
n("db-enrollee", "database", 2, 15, "object", "Enrollee Details", "saved");

n("db-event", "database", 3, 9, "object", "Event Registrant Details", "saved");
n("db-appt", "database", 3, 10, "object", "Appointment Details", "saved");
n("db-updappt", "database", 3, 13, "object", "Updated Appointment Details", "saved");

n("db-inquiry", "database", 4, 9, "object", "Inquiry Details", "saved");
n("db-invoice", "database", 4, 15, "object", "Invoice Details", "saved");
n("db-payrec", "database", 4, 11, "object", "Payment Records", "read");

/* ── How the work moves ─────────────────────────────────────────────── */

/* Content: read the site, then follow it. */
e("c-content", "db-content");
e("db-content", "c-sub");
e("c-sub", "db-sub");
e("db-sub", "c-join");

/* Feedback: one step, straight to the store. */
e("c-feedback", "db-feedback");
e("db-feedback", "c-join");

/* Courses: tier decides whether a payment is needed; access follows. */
e("c-course", "s-tier");
e("s-tier", "db-course");
e("db-course", "c-pay");
e("c-pay", "c-confirm");
e("c-confirm", "s-amount");
e("s-amount", "db-payment");
e("db-payment", "s-grant");
e("s-grant", "db-enrollee");
e("db-enrollee", "c-join");

/* Events: the system validates and saves, the admin reads the list and
   sends the link. */
e("c-event", "s-valid");
e("s-valid", "s-savereg");
e("s-savereg", "db-event");
e("db-event", "a-regs");
e("a-regs", "a-elink");
e("a-elink", "c-elink");
e("c-elink", "c-join");

/* The assistant, and the inquiry it becomes when it cannot answer. */
e("c-ai", "s-read");
e("s-read", "s-search");
e("s-search", "db-inquiry");
e("db-inquiry", "a-inquiry");
e("a-inquiry", "a-save");
e("a-save", "s-sendresp");
e("s-sendresp", "c-resp");
e("c-resp", "c-join");

/* Appointments. */
e("c-book", "db-appt");
e("db-appt", "a-appt");
e("a-appt", "a-approve");
e("a-approve", "db-updappt");
e("db-updappt", "c-dec");
e("c-dec", "c-status");
e("c-status", "c-join");

/* The engagement: the admin runs it, the customer reads it. */
e("a-lead", "a-minutes");
e("a-minutes", "s-sum");
e("s-sum", "db-minutes");
e("db-minutes", "a-progress");
e("a-progress", "db-status");
e("db-status", "c-prog");
e("c-prog", "c-join");
e("c-vlist", "c-prog");

/* Accounts. */
e("a-user", "a-adduser");
e("a-adduser", "db-newuser");
e("db-newuser", "a-join");

/* Invoicing, billed against what the admin shared, read by the customer. */
e("x-invoice", "x-issue");
e("x-issue", "db-invoice");
e("db-invoice", "s-balance");
e("s-balance", "x-join");
e("db-invoice", "c-vinv");
e("c-vinv", "c-join");

/* Reporting. */
e("x-period", "db-payrec");
e("db-payrec", "s-compile");
e("s-compile", "s-gen");
e("s-gen", "x-join");

/* The admin's own branches finish in their own lane. */
e("a-elink", "a-join");
e("a-save", "a-join");
e("a-approve", "a-join");
e("a-progress", "a-join");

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

  /* The two machine lanes must not start or finish anything. */
  for (const node of N) {
    if ((node.lane === "system" || node.lane === "database") && node.kind !== "action" && node.kind !== "object") {
      problems.push(`five-lane: ${node.lane} lane should not hold a ${node.kind} node`);
    }
    if (node.lane === "database" && node.kind === "action") {
      problems.push(`five-lane: ${node.id} is an activity in the Database lane — a store does not act`);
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
