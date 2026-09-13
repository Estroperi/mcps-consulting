/**
 * The system-wide activity and sequence diagrams.
 *
 * One of each, for the whole system, with three partitions: Customer,
 * Admin, Accountant. Not one per process — a reader should be able to
 * see the whole workflow on one sheet, which is what the swimlane is
 * for and what the per-process set could never show.
 *
 * ── The shape, and why ──────────────────────────────────────────────
 *
 * Each partition signs in, forks, runs its branches side by side, and
 * joins before it ends.
 *
 * One branch per activity, and the branches do not touch each other.
 * That is the correction that mattered: booking an appointment is not
 * something you do after registering for an event, it is its own thing,
 * and chaining them said otherwise. So the customer has seven branches
 * and each one is a column of its own, running straight down.
 *
 * The steps inside a branch do feed each other, and those are chained —
 * you cannot approve a booking you have not looked at.
 *
 * ── What is authored here and what is not ───────────────────────────
 *
 * The layout is by hand, because which branches run in parallel and
 * where a role hands off to another is a composition decision. The
 * vocabulary is not: every action is a process or sub-process name off
 * the DFDs, and every object node is a data flow that really crosses a
 * boundary. checkVocabulary fails the build if either drifts.
 *
 * ── Object nodes ────────────────────────────────────────────────────
 *
 * Only on handoffs between partitions, and only where the thing passed
 * has a name worth reading. A rectangle after every step says "data
 * moved" where the arrow already said it.
 */

import { PROCESSES } from "./model";
import { LEVEL2 } from "./level2";

/* ─── Activity ───────────────────────────────────────────────────────── */

export type NodeKind =
  | "start"
  | "end"
  | "final"
  | "action"
  | "decision"
  | "object"
  | "fork"
  | "join";

export type SysNode = {
  id: string;
  lane: string;
  col: number;
  row: number;
  kind: NodeKind;
  text?: string;
  state?: string;
};

export type SysEdge = { from: string; to: string; guard?: string };

export type SysLane = { id: string; name: string; cols: number };

export const LANES: SysLane[] = [
  { id: "customer", name: "CUSTOMER", cols: 7 },
  { id: "admin", name: "ADMIN", cols: 5 },
  { id: "accountant", name: "ACCOUNTANT", cols: 3 },
];

const N: SysNode[] = [];
const E: SysEdge[] = [];

const n = (
  id: string,
  lane: string,
  col: number,
  row: number,
  kind: NodeKind,
  text?: string,
  state?: string,
) => {
  N.push({ id, lane, col, row, kind, text, state });
  return id;
};
const e = (from: string, to: string, guard?: string) => E.push({ from, to, guard });

/* Rows 0 start, 1 sign in, 2 fork, 3–8 the branches, 9 join, 10 end. */
const FORK = 2;
const JOIN = 9;
const END = 10;

/* ── Customer: seven branches, one per activity ─────────────────────── */

n("c-start", "customer", 3, 0, "start");
n("c-login", "customer", 3, 1, "action", "Log In to the Web System");
/* Columns run left to right in no particular order except one: the
   branches that hand off to the admin sit nearest the admin lane, so
   those arrows are a short hop rather than a line across the page. */
n("c-fork", "customer", 0, FORK, "fork");

/* 0 — content */
n("c-browse", "customer", 0, 3, "action", "Browse Services Content");
n("c-sub", "customer", 0, 4, "action", "Subscribe to Updates");

/* 1 — feedback */
n("c-feedback", "customer", 1, 3, "action", "Submit Feedback");

/* 2 — courses */
n("c-course", "customer", 2, 3, "action", "Enroll Course");
n("c-tier", "customer", 2, 4, "decision");
n("c-pay", "customer", 2, 5, "action", "Send Payment");
n("c-access", "customer", 2, 6, "action", "Grant Access");

/* 3 — events */
n("c-event", "customer", 3, 3, "action", "Register Event");
n("c-elink", "customer", 3, 7, "object", "Meeting Link", "issued");

/* 4 — appointments, which have nothing to do with events */
n("c-book", "customer", 4, 3, "action", "Book an Appointment");
n("c-dec", "customer", 4, 5, "object", "Booking Decision", "issued");
n("c-alink", "customer", 4, 6, "object", "Meeting Link", "issued");
n("c-status", "customer", 4, 7, "action", "View Appointment Status");

/* 5 — the assistant, and the inquiry it becomes when it cannot answer */
n("c-read", "customer", 5, 3, "action", "Read Inquiry");
n("c-search", "customer", 5, 4, "action", "Search Answer");
n("c-aidec", "customer", 5, 5, "decision");
n("c-inquiry", "customer", 5, 6, "action", "Send Inquiry");
n("c-resp", "customer", 5, 7, "object", "Inquiry Response", "issued");

/* 6 — the engagement. The two objects sit level with the step in the
   other partition that sends them, so each handoff is a short hop rather
   than a line the height of the page. */
n("c-projects", "customer", 6, 3, "action", "View Project List");
n("c-docs", "customer", 6, 4, "action", "View Project Document");
n("c-inv", "customer", 6, 5, "object", "Issued Invoice", "issued");
n("c-invoice", "customer", 6, 6, "action", "View Invoice");
n("c-prog", "customer", 6, 8, "object", "Project Progress", "issued");

n("c-join", "customer", 0, JOIN, "join");
n("c-end", "customer", 3, END, "end");

e("c-start", "c-login");
e("c-login", "c-fork");
for (const t of ["c-browse", "c-feedback", "c-read", "c-event", "c-course", "c-book", "c-projects"]) {
  e("c-fork", t);
}
e("c-browse", "c-sub");
e("c-sub", "c-join");
e("c-feedback", "c-join");
e("c-read", "c-search");
e("c-search", "c-aidec");
e("c-aidec", "c-inquiry", "cannot fully answer");
e("c-aidec", "c-join", "answered");
e("c-inquiry", "c-resp");
e("c-resp", "c-join");
e("c-event", "c-elink");
e("c-elink", "c-join");
e("c-course", "c-tier");
e("c-tier", "c-pay", "premium course");
e("c-tier", "c-access", "free course");
e("c-pay", "c-access");
e("c-access", "c-join");
e("c-book", "c-dec");
e("c-dec", "c-alink");
e("c-alink", "c-status");
e("c-status", "c-join");
e("c-projects", "c-docs");
e("c-docs", "c-inv");
e("c-inv", "c-invoice");
e("c-invoice", "c-prog");
e("c-prog", "c-join");
e("c-join", "c-end");

/* ── Admin: five branches, one per process ──────────────────────────── */

n("a-start", "admin", 2, 0, "start");
n("a-login", "admin", 2, 1, "action", "Log In to the Web System");
n("a-fork", "admin", 0, FORK, "fork");

/* 0 — engagements, next to the customer's own engagement branch */
n("a-lead", "admin", 0, 3, "action", "Add New Project Lead");
n("a-contract", "admin", 0, 4, "action", "Attach Project Contract");
n("a-plan", "admin", 0, 5, "action", "Set Meeting Plan");
n("a-attend", "admin", 0, 6, "action", "Record Meeting Attendance");
n("a-minutes", "admin", 0, 7, "action", "Record Session Minutes");
n("a-progress", "admin", 0, 8, "action", "Update Project Progress");

/* 1 — inquiries */
n("a-viewinq", "admin", 1, 3, "action", "View Inquiry");
n("a-save", "admin", 1, 4, "action", "Save Response");
n("a-send", "admin", 1, 5, "action", "Send Email Response");

/* 2 — appointments */
n("a-viewbook", "admin", 2, 3, "action", "View Booking Requests");
n("a-approve", "admin", 2, 4, "action", "Reject or Approve Appointment");
n("a-alink", "admin", 2, 5, "action", "Send Meeting Link by Email");
n("a-block", "admin", 2, 6, "action", "Block Schedule");

/* 3 — content, and the lists it generates */
n("a-publish", "admin", 3, 3, "action", "Publish Content");
n("a-feedback", "admin", 3, 4, "action", "View Subscriber and Feedback");
n("a-registrants", "admin", 3, 5, "action", "View Event Registrant");
n("a-elink", "admin", 3, 6, "action", "Send Meeting Link by Email");
n("a-enrollees", "admin", 3, 7, "action", "View Enrollee");

/* 4 — accounts */
n("a-viewuser", "admin", 4, 3, "action", "View User Account");
n("a-adduser", "admin", 4, 4, "action", "Add User Account");
n("a-edituser", "admin", 4, 5, "action", "Edit User Account");
n("a-deactivate", "admin", 4, 6, "action", "Deactivate User Account");

n("a-join", "admin", 0, JOIN, "join");
n("a-end", "admin", 2, END, "end");

e("a-start", "a-login");
e("a-login", "a-fork");
for (const t of ["a-viewuser", "a-publish", "a-viewinq", "a-viewbook", "a-lead"]) {
  e("a-fork", t);
}
e("a-viewuser", "a-adduser");
e("a-adduser", "a-edituser");
e("a-edituser", "a-deactivate");
e("a-deactivate", "a-join");
e("a-publish", "a-feedback");
e("a-feedback", "a-registrants");
e("a-registrants", "a-elink");
e("a-elink", "a-enrollees");
e("a-enrollees", "a-join");
e("a-viewinq", "a-save");
e("a-save", "a-send");
e("a-send", "a-join");
e("a-viewbook", "a-approve");
e("a-approve", "a-alink", "approved");
e("a-alink", "a-block");
e("a-block", "a-join");
e("a-lead", "a-contract");
e("a-contract", "a-plan");
e("a-plan", "a-attend");
e("a-attend", "a-minutes");
e("a-minutes", "a-progress");
e("a-progress", "a-join");
e("a-join", "a-end");

/* ── Accountant: two branches, plus a column for what arrives ───────── */

n("x-start", "accountant", 1, 0, "start");
n("x-login", "accountant", 1, 1, "action", "Log In to the Web System");
n("x-fork", "accountant", 0, FORK, "fork");

/* Column 0 is what arrives from the other two partitions, so it sits
   against the boundary they arrive from. */
n("x-doc", "accountant", 0, 4, "object", "Shared Project Document", "issued");
n("x-pay", "accountant", 0, 5.5, "object", "Customer Payment", "recorded");

n("x-encode", "accountant", 1, 3, "action", "Encode Invoice");
n("x-plan", "accountant", 1, 4, "action", "Set Payment Plan");
n("x-issue", "accountant", 1, 5, "action", "Issue Invoice");
n("x-payments", "accountant", 1, 6, "action", "View Payment List");
n("x-balance", "accountant", 1, 7, "action", "Update Invoice Balance");

n("x-period", "accountant", 2, 3, "action", "Select Report Period");
n("x-compile", "accountant", 2, 4, "action", "Compile Sales Data");
n("x-report", "accountant", 2, 5, "action", "Generate Sales Report");

n("x-join", "accountant", 0, JOIN, "join");
n("x-end", "accountant", 1, END, "end");

e("x-start", "x-login");
e("x-login", "x-fork");
e("x-fork", "x-encode");
e("x-fork", "x-period");
e("x-doc", "x-encode");
e("x-encode", "x-plan");
e("x-plan", "x-issue");
e("x-issue", "x-payments");
e("x-pay", "x-payments");
e("x-payments", "x-balance");
e("x-balance", "x-join");
e("x-period", "x-compile");
e("x-compile", "x-report");
e("x-report", "x-join");
e("x-join", "x-end");

/* ── Handoffs between partitions ────────────────────────────────────── */

e("c-inquiry", "a-viewinq");
e("a-send", "c-resp");
e("c-book", "a-viewbook");
e("a-approve", "c-dec");
e("a-alink", "c-alink");
e("a-elink", "c-elink");
e("c-pay", "x-pay");
e("a-contract", "x-doc");
e("a-progress", "c-prog");
e("x-issue", "c-inv");

export const SYSTEM_ACTIVITY = { lanes: LANES, nodes: N, edges: E };

/* ─── Sequence ───────────────────────────────────────────────────────── */

export type SysMessage = {
  n: number;
  from: string;
  to: string;
  kind: "call" | "return";
  text: string;
  /** The level-1 process it belongs to, for the trace table. */
  proc: string;
};

export const SEQ_LIFELINES = [
  { id: "customer", name: "CUSTOMER", actor: true },
  { id: "admin", name: "ADMIN", actor: true },
  { id: "accountant", name: "ACCOUNTANT", actor: true },
  { id: "web", name: ": Web System", actor: false },
  { id: "db", name: ": Database", actor: false },
];

/**
 * The whole system as one interaction, at level-1 granularity.
 *
 * Every message is a level-1 data flow. The stores collapse into a
 * single Database lifeline — eight columns of D-boxes would put the
 * actors and the system so far apart that nothing could be read across
 * the page, and the flow labels already name which records moved.
 */
function buildSystemSequence(): SysMessage[] {
  const out: SysMessage[] = [];
  let i = 1;
  const say = (from: string, to: string, kind: "call" | "return", text: string, proc: string) =>
    out.push({ n: i++, from, to, kind, text, proc });

  for (const p of PROCESSES) {
    const label = p.name
      .toLowerCase()
      .split(" ")
      .map((w, k) => (k > 0 && ["and", "an", "the"].includes(w) ? w : w[0].toUpperCase() + w.slice(1)))
      .join(" ")
      .replace(/\bAi\b/g, "AI");

    const ins = p.left.filter((f) => f.dir === "in");
    const outs = p.left.filter((f) => f.dir === "out");
    const reads = p.right.filter((f) => f.dir === "in");
    const writes = p.right.filter((f) => f.dir === "out");

    const byActor = new Map<string, string[]>();
    for (const f of ins) {
      if (!byActor.has(f.with)) byActor.set(f.with, []);
      byActor.get(f.with)!.push(f.label);
    }
    for (const [who, labels] of byActor) {
      say(who, "web", "call", `${p.num} ${label}(${labels.join(", ")})`, p.num);
    }
    if (byActor.size === 0) say("web", "web", "call", `${p.num} ${label}`, p.num);

    const brief = (fs2: typeof reads) => {
      const names = fs2.map((f) => f.label);
      return names.length > 2
        ? `${names[0]} and ${names.length - 1} more`
        : names.join(", ");
    };
    if (reads.length) {
      say("web", "db", "call", `read ${brief(reads)}`, p.num);
      say("db", "web", "return", brief(reads), p.num);
    }
    if (writes.length) {
      say("web", "db", "call", `write ${brief(writes)}`, p.num);
    }

    const outByActor = new Map<string, string[]>();
    for (const f of outs) {
      if (!outByActor.has(f.with)) outByActor.set(f.with, []);
      outByActor.get(f.with)!.push(f.label);
    }
    for (const [who, labels] of outByActor) {
      say("web", who, "return", labels.join(", "), p.num);
    }
  }
  return out;
}

export const SYSTEM_SEQUENCE = buildSystemSequence();

/* ─── Vocabulary check ───────────────────────────────────────────────── */

/**
 * Every action on the activity diagram has to be a step the DFDs name,
 * and every object node has to be a flow that really crosses a boundary.
 *
 * This is the only thing keeping a hand-laid-out diagram honest. Without
 * it the swimlane drifts the moment a sub-process is renamed on a
 * level-2 sheet, and the drift is invisible until a panel puts the two
 * sheets side by side.
 */
export function checkVocabulary(): string[] {
  const problems: string[] = [];

  const steps = new Set<string>();
  for (const p of PROCESSES) steps.add(p.name.toLowerCase());
  for (const d of LEVEL2) for (const s of d.subs) steps.add(s.name.toLowerCase());
  // Signing in is 1.0 said in the words a person would use.
  steps.add("log in to the web system");

  const flows = new Set<string>();
  for (const p of PROCESSES) {
    for (const f of [...p.left, ...p.right]) flows.add(f.label.toLowerCase());
  }

  for (const node of N) {
    if (node.kind === "action" && !steps.has((node.text ?? "").toLowerCase())) {
      problems.push(`activity: "${node.text}" is not a process or sub-process name`);
    }
    if (node.kind === "object" && !flows.has((node.text ?? "").toLowerCase())) {
      problems.push(`activity: object ": ${node.text}" is not a data flow on level 1`);
    }
  }

  const ids = new Set(N.map((x) => x.id));
  for (const edge of E) {
    if (!ids.has(edge.from)) problems.push(`activity: edge from unknown "${edge.from}"`);
    if (!ids.has(edge.to)) problems.push(`activity: edge to unknown "${edge.to}"`);
  }
  return problems;
}
