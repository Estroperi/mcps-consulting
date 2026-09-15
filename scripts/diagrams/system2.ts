/**
 * The swimlane again, with the work showing.
 *
 * The summary sheet in system.ts carries one box per major process. It
 * answers who is responsible and nothing else — which is what a reader
 * noticed: the sheet is true, and looking at it you still cannot see
 * what the system does.
 *
 * So this one keeps the same skeleton — three partitions, sign in, fork,
 * branches that do not touch, join — and hangs the headline steps under
 * each process box. Not every step: the eleven activity diagrams have
 * those, and copying them here would produce exactly the sheet the brief
 * warned against. Three or four per process, the ones somebody would
 * name if you asked them what happens.
 *
 * Both sheets are kept. They answer different questions and a panel may
 * want either.
 *
 * ── Nested forks ────────────────────────────────────────────────────
 *
 * Where a process is a choice between alternatives rather than a
 * sequence — publish or edit or delete, add or edit or deactivate — the
 * sub-steps hang off a fork bar of their own, spanning only their own
 * columns. Chained vertically they would claim you delete every article
 * you publish. Everything else is a chain, because everything else
 * really is one: you cannot save a response to an inquiry you have not
 * opened.
 *
 * ── Rows, and why they are where they are ───────────────────────────
 *
 * A handoff is drawn along the band above the row it lands on, so it can
 * only be read if it runs down the page. That makes the row numbers a
 * schedule rather than a layout: the customer asks at row 6, the admin
 * answers at rows 7 to 10, and what comes back reaches the customer at
 * rows 11 and after. Put the admin's reply on a row above the customer's
 * request and the line runs backwards through the sheet.
 *
 *   3–6    everybody's own work, nobody waiting on anybody
 *   6–10   the admin handling what the customer sent
 *   11–15  what comes back, and the accountant billing against it
 *   17     join, 18 end
 */

import { PROCESSES } from "./model";
import { LEVEL2 } from "./level2";
import type { SysNode, SysEdge, SysLane } from "./system";

export const LANES2: SysLane[] = [
  { id: "customer", name: "CUSTOMER", cols: 7 },
  { id: "admin", name: "ADMIN", cols: 9 },
  { id: "accountant", name: "ACCOUNTANT", cols: 4 },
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

const FORK = 2;
const JOIN = 17;
const END = 18;

/* ── Customer ───────────────────────────────────────────────────────── */

n("c-start", "customer", 3, 0, "start");
n("c-login", "customer", 3, 1, "action", "Log In to the Web System");
n("c-fork", "customer", 0, FORK, "fork");

/* 0 — the public site */
n("c-content", "customer", 0, 3, "action", "View Services Content");
n("c-browse", "customer", 0, 4, "action", "Browse Services Content");
n("c-details", "customer", 0, 5, "action", "View Content Details");
n("c-sub", "customer", 0, 6, "action", "Subscribe to Updates");

/* 1 — feedback, primitive on the DFD and a single box here too */
n("c-feedback", "customer", 1, 3, "action", "Submit Feedback");

/* 2 — courses, and the payment a premium one needs */
n("c-course", "customer", 2, 3, "action", "Enroll Course");
n("c-vcourse", "customer", 2, 4, "action", "View Course");
n("c-tier", "customer", 2, 5, "action", "Check Course Tier");
n("c-pay", "customer", 2, 6, "action", "Send Payment");
n("c-method", "customer", 2, 7, "action", "Select Payment Method");
n("c-confirm", "customer", 2, 8, "action", "Confirm Payment");
n("c-access", "customer", 2, 9, "action", "Grant Access");

/* 3 — events. The link comes back once the admin has the registrant list. */
n("c-event", "customer", 3, 3, "action", "Register Event");
n("c-vevent", "customer", 3, 4, "action", "View Event");
n("c-valid", "customer", 3, 5, "action", "Validate Event Registration");
n("c-elink", "customer", 3, 11, "object", "Meeting Link", "issued");

/* 4 — the assistant, and the inquiry it becomes when it cannot answer */
n("c-ai", "customer", 4, 3, "action", "Utilize AI Assistance and Send Inquiry");
n("c-read", "customer", 4, 4, "action", "Read Inquiry");
n("c-search", "customer", 4, 5, "action", "Search Answer");
n("c-send", "customer", 4, 6, "action", "Send Inquiry");
n("c-resp", "customer", 4, 12, "object", "Inquiry Response", "issued");

/* 5 — appointments, which have nothing to do with events */
n("c-book", "customer", 5, 3, "action", "Book an Appointment");
n("c-avail", "customer", 5, 4, "action", "Check Availability");
n("c-slot", "customer", 5, 5, "action", "Select Slot");
n("c-req", "customer", 5, 6, "action", "Request Booking");
n("c-dec", "customer", 5, 11, "object", "Booking Decision", "issued");
n("c-alink", "customer", 5, 12, "object", "Meeting Link", "issued");
n("c-status", "customer", 5, 13, "action", "View Appointment Status");

/* 6 — the engagement: progress, documents and the invoice, all 9.x */
n("c-vlist", "customer", 6, 3, "action", "View Project List");
n("c-prog", "customer", 6, 11, "object", "Project Progress", "issued");
n("c-vdoc", "customer", 6, 12, "action", "View Project Document");
n("c-inv", "customer", 6, 14, "object", "Issued Invoice", "issued");
n("c-vinv", "customer", 6, 15, "action", "View Invoice");

n("c-join", "customer", 0, JOIN, "join");
n("c-end", "customer", 3, END, "end");

e("c-start", "c-login");
e("c-login", "c-fork");
for (const t of [
  "c-content", "c-feedback", "c-course", "c-event",
  "c-ai", "c-book", "c-vlist",
]) {
  e("c-fork", t);
}
e("c-content", "c-browse");
e("c-browse", "c-details");
e("c-details", "c-sub");
e("c-sub", "c-join");

e("c-feedback", "c-join");

e("c-course", "c-vcourse");
e("c-vcourse", "c-tier");
e("c-tier", "c-pay");
e("c-pay", "c-method");
e("c-method", "c-confirm");
e("c-confirm", "c-access");
e("c-access", "c-join");

e("c-event", "c-vevent");
e("c-vevent", "c-valid");
e("c-valid", "c-elink");
e("c-elink", "c-join");

e("c-ai", "c-read");
e("c-read", "c-search");
e("c-search", "c-send");
e("c-send", "c-resp");
e("c-resp", "c-join");

e("c-book", "c-avail");
e("c-avail", "c-slot");
e("c-slot", "c-req");
e("c-req", "c-dec");
e("c-dec", "c-alink");
e("c-alink", "c-status");
e("c-status", "c-join");

e("c-vlist", "c-prog");
e("c-prog", "c-vdoc");
e("c-vdoc", "c-inv");
e("c-inv", "c-vinv");
e("c-vinv", "c-join");
e("c-join", "c-end");

/* ── Admin ──────────────────────────────────────────────────────────── */

n("a-start", "admin", 4, 0, "start");
n("a-login", "admin", 4, 1, "action", "Log In to the Web System");
n("a-fork", "admin", 0, FORK, "fork");

/* cols 0–2 — content. Publishing, editing and deleting are alternatives,
   so they hang off a fork of their own rather than a chain that would
   say you delete everything you publish. */
n("a-content", "admin", 1, 3, "action", "Manage Services Content");
n("a-cfork", "admin", 0, 4, "fork", undefined, undefined, 3);
n("a-publish", "admin", 0, 5, "action", "Publish Content");
n("a-edit", "admin", 1, 5, "action", "Edit Content");
n("a-delete", "admin", 2, 5, "action", "Delete Content");
n("a-cjoin", "admin", 0, 6, "join", undefined, undefined, 3);
n("a-subs", "admin", 1, 7, "action", "View Subscriber and Feedback");
n("a-regs", "admin", 1, 8, "action", "View Event Registrant");
n("a-elink", "admin", 1, 9, "action", "Send Meeting Link by Email");
n("a-enrollees", "admin", 1, 10, "action", "View Enrollee");

/* col 3 — inquiries, which start when one arrives */
n("a-inquiry", "admin", 3, 7, "action", "Manage Inquiry");
n("a-viewinq", "admin", 3, 8, "action", "View Inquiry");
n("a-save", "admin", 3, 9, "action", "Save Response");
n("a-sendresp", "admin", 3, 10, "action", "Send Email Response");

/* col 4 — appointments, likewise */
n("a-appt", "admin", 4, 7, "action", "Manage Appointment");
n("a-viewbook", "admin", 4, 8, "action", "View Booking Requests");
n("a-approve", "admin", 4, 9, "action", "Reject or Approve Appointment");
n("a-alink", "admin", 4, 10, "action", "Send Meeting Link by Email");
n("a-block", "admin", 4, 11, "action", "Block Schedule");

/* col 5 — the engagement, the longest branch on the sheet */
n("a-lead", "admin", 5, 3, "action", "Manage Project Lead");
n("a-add", "admin", 5, 4, "action", "Add New Project Lead");
n("a-contract", "admin", 5, 5, "action", "Attach Project Contract");
n("a-plan", "admin", 5, 6, "action", "Set Meeting Plan");
n("a-minutes", "admin", 5, 7, "action", "Record Session Minutes");
n("a-sum", "admin", 5, 8, "action", "Summarize Session Minutes");
n("a-progress", "admin", 5, 9, "action", "Update Project Progress");

/* cols 6–8 — accounts, alternatives again */
n("a-user", "admin", 7, 3, "action", "Manage User Account");
n("a-ufork", "admin", 6, 4, "fork", undefined, undefined, 3);
n("a-adduser", "admin", 6, 5, "action", "Add User Account");
n("a-edituser", "admin", 7, 5, "action", "Edit User Account");
n("a-deactivate", "admin", 8, 5, "action", "Deactivate User Account");
n("a-ujoin", "admin", 6, 6, "join", undefined, undefined, 3);
n("a-viewuser", "admin", 7, 7, "action", "View User Account");

n("a-join", "admin", 0, JOIN, "join");
n("a-end", "admin", 4, END, "end");

e("a-start", "a-login");
e("a-login", "a-fork");
for (const t of ["a-content", "a-inquiry", "a-appt", "a-lead", "a-user"]) {
  e("a-fork", t);
}

e("a-content", "a-cfork");
e("a-cfork", "a-publish");
e("a-cfork", "a-edit");
e("a-cfork", "a-delete");
e("a-publish", "a-cjoin");
e("a-edit", "a-cjoin");
e("a-delete", "a-cjoin");
e("a-cjoin", "a-subs");
e("a-subs", "a-regs");
e("a-regs", "a-elink");
e("a-elink", "a-enrollees");
e("a-enrollees", "a-join");

e("a-inquiry", "a-viewinq");
e("a-viewinq", "a-save");
e("a-save", "a-sendresp");
e("a-sendresp", "a-join");

e("a-appt", "a-viewbook");
e("a-viewbook", "a-approve");
e("a-approve", "a-alink");
e("a-alink", "a-block");
e("a-block", "a-join");

e("a-lead", "a-add");
e("a-add", "a-contract");
e("a-contract", "a-plan");
e("a-plan", "a-minutes");
e("a-minutes", "a-sum");
e("a-sum", "a-progress");
e("a-progress", "a-join");

e("a-user", "a-ufork");
e("a-ufork", "a-adduser");
e("a-ufork", "a-edituser");
e("a-ufork", "a-deactivate");
e("a-adduser", "a-ujoin");
e("a-edituser", "a-ujoin");
e("a-deactivate", "a-ujoin");
e("a-ujoin", "a-viewuser");
e("a-viewuser", "a-join");

/* ── Accountant ─────────────────────────────────────────────────────── */

n("x-start", "accountant", 2, 0, "start");
n("x-login", "accountant", 2, 1, "action", "Log In to the Web System");
n("x-fork", "accountant", 0, FORK, "fork");

/* Columns 0 and 1 are what arrives from the other two partitions, so
   they sit against the boundary it arrives from. */
n("x-doc", "accountant", 0, 6, "object", "Shared Project Document", "issued");
n("x-pay", "accountant", 1, 9, "object", "Customer Payment", "recorded");

n("x-invoice", "accountant", 2, 7, "action", "Manage Invoice and Payment");
n("x-encode", "accountant", 2, 8, "action", "Encode Invoice");
n("x-issue", "accountant", 2, 10, "action", "Issue Invoice");
n("x-list", "accountant", 2, 11, "action", "View Payment List");
n("x-balance", "accountant", 2, 12, "action", "Update Invoice Balance");

n("x-report", "accountant", 3, 7, "action", "Generate Sales Report");
n("x-period", "accountant", 3, 8, "action", "Select Report Period");
n("x-compile", "accountant", 3, 9, "action", "Compile Sales Data");

n("x-join", "accountant", 0, JOIN, "join");
n("x-end", "accountant", 2, END, "end");

e("x-start", "x-login");
e("x-login", "x-fork");
e("x-fork", "x-invoice");
e("x-fork", "x-report");
e("x-doc", "x-invoice");
e("x-invoice", "x-encode");
e("x-encode", "x-issue");
e("x-pay", "x-issue");
e("x-issue", "x-list");
e("x-list", "x-balance");
e("x-balance", "x-join");
e("x-report", "x-period");
e("x-period", "x-compile");
e("x-compile", "x-join");
e("x-join", "x-end");

/* ── Handoffs between partitions ────────────────────────────────────── */

/* A registration does not start Manage Services Content — it lands in
   the registrant list the admin reads, which is where the meeting link
   comes from. */
e("c-valid", "a-regs");
e("a-elink", "c-elink");
e("c-send", "a-inquiry");
e("a-sendresp", "c-resp");
e("c-req", "a-appt");
e("a-approve", "c-dec");
e("a-alink", "c-alink");
e("a-progress", "c-prog");
e("a-contract", "x-doc");
e("c-confirm", "x-pay");
e("x-issue", "c-inv");

export const DETAILED_ACTIVITY = { lanes: LANES2, nodes: N, edges: E };

/* ─── Checks ─────────────────────────────────────────────────────────── */

/**
 * Same checks the summary sheet gets, and for the same reason: a
 * hand-laid diagram drifts from the model the moment a sub-process is
 * renamed, and the drift is invisible until a panel puts the two sheets
 * side by side. Plus one this sheet needs and the other does not — a
 * handoff has to run down the page, or its line is drawn backwards
 * through the diagram.
 */
export function checkDetailed(): string[] {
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
      problems.push(`detailed: "${node.text}" is not a process or sub-process name`);
    }
    if (node.kind === "object" && !flows.has((node.text ?? "").toLowerCase())) {
      problems.push(`detailed: object ": ${node.text}" is not a data flow on level 1`);
    }
  }

  const byId = new Map(N.map((x) => [x.id, x]));
  for (const edge of E) {
    const f = byId.get(edge.from);
    const t = byId.get(edge.to);
    if (!f) problems.push(`detailed: edge from unknown "${edge.from}"`);
    if (!t) problems.push(`detailed: edge to unknown "${edge.to}"`);
    if (f && t && f.lane !== t.lane && t.row <= f.row) {
      problems.push(
        `detailed: handoff ${edge.from} (row ${f.row}) -> ${edge.to} (row ${t.row}) runs backwards`,
      );
    }
  }

  /* Two nodes may share a row only in different columns, or they overlap. */
  const seat = new Map<string, string>();
  for (const node of N) {
    const key = `${node.lane}|${node.row}|${node.col}`;
    if (seat.has(key)) {
      problems.push(`detailed: ${node.id} and ${seat.get(key)} share a cell`);
    }
    seat.set(key, node.id);
  }

  /* An edge down a column must not pass a box it does not connect to. */
  for (const edge of E) {
    const f = byId.get(edge.from);
    const t = byId.get(edge.to);
    if (!f || !t || f.lane !== t.lane || f.col !== t.col) continue;
    const between = N.filter(
      (q) =>
        q.lane === f.lane &&
        q.col === f.col &&
        q.row > Math.min(f.row, t.row) &&
        q.row < Math.max(f.row, t.row),
    );
    for (const q of between) {
      problems.push(`detailed: ${edge.from} -> ${edge.to} passes ${q.id} in its own column`);
    }
  }

  /* Every level-1 process still has to be here. */
  const drawn = new Set(
    N.filter((x) => x.kind === "action").map((x) => (x.text ?? "").toLowerCase()),
  );
  for (const p of PROCESSES) {
    if (drawn.has(p.name.toLowerCase())) continue;
    const subs = LEVEL2.find((d) => d.parent === p.num)?.subs ?? [];
    if (subs.some((s) => drawn.has(s.name.toLowerCase()))) continue;
    if (p.num === "1.0" && drawn.has("log in to the web system")) continue;
    problems.push(`detailed: level-1 process ${p.num} ${p.name} has no box`);
  }
  return problems;
}
