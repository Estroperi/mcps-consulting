/**
 * The system-wide activity and sequence diagrams.
 *
 * One of each, for the whole system, with three partitions: Customer,
 * Admin, Accountant. Not one per process — a reader should be able to
 * see the whole workflow on one sheet, which is what the swimlane is
 * for and what the per-process set could never show.
 *
 * ── What is authored here and what is not ───────────────────────────
 *
 * The activity diagram is laid out by hand, because a whole-system
 * swimlane is a composition decision: which branches run in parallel,
 * where a role hands off to another, and which of those handoffs is
 * worth an object node. None of that is derivable.
 *
 * What is not invented is the vocabulary. Every action below is a
 * sub-process name off a level-2 sheet or a process name off level 1,
 * and every object node is a data flow that really crosses a boundary
 * on the DFD. Rename one there and the check in system-render.ts fails
 * here, which is the whole point of having it.
 *
 * ── Object nodes ────────────────────────────────────────────────────
 *
 * Only on handoffs between partitions. A rectangle after every single
 * step is noise: it says "data moved" in a place where the arrow
 * already said it. Between two lanes it earns its space, because that
 * is where a reader genuinely asks what was passed.
 *
 * ── Layout ──────────────────────────────────────────────────────────
 *
 * Every node names its lane, its column inside that lane, and a row on
 * a grid shared by all three lanes. The shared grid is what makes a
 * handoff draw as a clean horizontal: both ends sit on the same row.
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
  { id: "customer", name: "CUSTOMER", cols: 4 },
  { id: "admin", name: "ADMIN", cols: 4 },
  { id: "accountant", name: "ACCOUNTANT", cols: 2 },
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

/* ── Customer ───────────────────────────────────────────────────────── */

n("c-start", "customer", 1, 0, "start");
n("c-login", "customer", 1, 1, "action", "Log In to the Web System");
n("c-fork", "customer", 0, 2, "fork");

/* Four things a signed-in customer can be doing, and they do not wait
   on each other — which is what the fork says. */
n("c-browse", "customer", 0, 3, "action", "Browse Services Content");
n("c-ai", "customer", 1, 3, "action", "Read Inquiry");
n("c-event", "customer", 2, 3, "action", "Register Event");
n("c-course", "customer", 3, 3, "action", "Enroll Course");

n("c-sub", "customer", 0, 4, "action", "Subscribe to Updates");
n("c-search", "customer", 1, 4, "action", "Search Answer");
n("c-aidec", "customer", 1, 5, "decision");
n("c-book", "customer", 2, 4, "action", "Book an Appointment");
n("c-tier", "customer", 3, 4, "decision");

n("c-feedback", "customer", 0, 5, "action", "Submit Feedback");
n("c-inquiry", "customer", 1, 6, "action", "Send Inquiry");
n("c-status", "customer", 2, 5, "action", "View Appointment Status");
n("c-pay", "customer", 3, 5, "action", "Send Payment");

n("c-access", "customer", 3, 6, "action", "Grant Access");
n("c-join", "customer", 0, 7, "join");

n("c-projects", "customer", 1, 8, "action", "View Project List");
n("c-docs", "customer", 1, 9, "action", "View Project Document");
n("c-invoice", "customer", 1, 10, "action", "View Invoice");
n("c-end", "customer", 1, 11, "end");

e("c-start", "c-login");
e("c-login", "c-fork");
for (const t of ["c-browse", "c-ai", "c-event", "c-course"]) e("c-fork", t);
e("c-browse", "c-sub");
e("c-sub", "c-feedback");
e("c-feedback", "c-join");
e("c-ai", "c-search");
e("c-search", "c-aidec");
e("c-aidec", "c-inquiry", "cannot fully answer");
e("c-aidec", "c-join", "answered");
e("c-inquiry", "c-join");
e("c-event", "c-book");
e("c-book", "c-status");
e("c-status", "c-join");
e("c-course", "c-tier");
e("c-tier", "c-pay", "premium course");
e("c-tier", "c-access", "free course");
e("c-pay", "c-access");
e("c-access", "c-join");
e("c-join", "c-projects");
e("c-projects", "c-docs");
e("c-docs", "c-invoice");
e("c-invoice", "c-end");

/* ── Admin ──────────────────────────────────────────────────────────── */

n("a-start", "admin", 1, 0, "start");
n("a-login", "admin", 1, 1, "action", "Log In to the Web System");
n("a-fork", "admin", 0, 2, "fork");

n("a-users", "admin", 0, 3, "action", "Manage User Account");
n("a-content", "admin", 1, 3, "action", "Publish Content");
n("a-viewinq", "admin", 2, 3, "action", "View Inquiry");
n("a-viewbook", "admin", 3, 3, "action", "View Booking Requests");

n("a-adduser", "admin", 0, 4, "action", "Add User Account");
n("a-registrants", "admin", 1, 4, "action", "View Event Registrant");
n("a-save", "admin", 2, 4, "action", "Save Response");
n("a-approve", "admin", 3, 4, "action", "Reject or Approve Appointment");

n("a-edituser", "admin", 0, 5, "action", "Edit User Account");
n("a-enrollees", "admin", 1, 5, "action", "View Enrollee");
n("a-send", "admin", 2, 5, "action", "Send Email Response");
n("a-link", "admin", 3, 5, "action", "Send Meeting Link by Email");

n("a-deactivate", "admin", 0, 6, "action", "Deactivate User Account");
n("a-block", "admin", 3, 6, "action", "Block Schedule");
n("a-join", "admin", 0, 7, "join");

n("a-lead", "admin", 1, 8, "action", "Add New Project Lead");
n("a-contract", "admin", 1, 9, "action", "Attach Project Contract");
n("a-plan", "admin", 1, 10, "action", "Set Meeting Plan");
n("a-attend", "admin", 1, 11, "action", "Record Meeting Attendance");
n("a-minutes", "admin", 1, 12, "action", "Record Session Minutes");
n("a-progress", "admin", 1, 13, "action", "Update Project Progress");
n("a-end", "admin", 1, 14, "end");

e("a-start", "a-login");
e("a-login", "a-fork");
for (const t of ["a-users", "a-content", "a-viewinq", "a-viewbook"]) e("a-fork", t);
e("a-users", "a-adduser");
e("a-adduser", "a-edituser");
e("a-edituser", "a-deactivate");
e("a-deactivate", "a-join");
e("a-content", "a-registrants");
e("a-registrants", "a-enrollees");
e("a-enrollees", "a-join");
e("a-viewinq", "a-save");
e("a-save", "a-send");
e("a-send", "a-join");
e("a-viewbook", "a-approve");
e("a-approve", "a-link", "approved");
e("a-link", "a-block");
e("a-block", "a-join");
e("a-join", "a-lead");
e("a-lead", "a-contract");
e("a-contract", "a-plan");
e("a-plan", "a-attend");
e("a-attend", "a-minutes");
e("a-minutes", "a-progress");
e("a-progress", "a-end");

/* ── Accountant ─────────────────────────────────────────────────────── */

n("x-start", "accountant", 0, 0, "start");
n("x-login", "accountant", 0, 1, "action", "Log In to the Web System");
n("x-fork", "accountant", 0, 2, "fork");

n("x-encode", "accountant", 0, 3, "action", "Encode Invoice");
n("x-payments", "accountant", 1, 3, "action", "View Payment List");
n("x-plan", "accountant", 0, 4, "action", "Set Payment Plan");
n("x-balance", "accountant", 1, 4, "action", "Update Invoice Balance");
n("x-issue", "accountant", 0, 5, "action", "Issue Invoice");
n("x-join", "accountant", 0, 7, "join");

n("x-period", "accountant", 0, 8, "action", "Select Report Period");
n("x-compile", "accountant", 0, 9, "action", "Compile Sales Data");
n("x-report", "accountant", 0, 10, "action", "Generate Sales Report");
n("x-end", "accountant", 0, 11, "end");

e("x-start", "x-login");
e("x-login", "x-fork");
e("x-fork", "x-encode");
e("x-fork", "x-payments");
e("x-encode", "x-plan");
e("x-plan", "x-issue");
e("x-issue", "x-join");
e("x-payments", "x-balance");
e("x-balance", "x-join");
e("x-join", "x-period");
e("x-period", "x-compile");
e("x-compile", "x-report");
e("x-report", "x-end");

/* ── Handoffs between partitions ────────────────────────────────────── */
/* The only object nodes on the sheet. Each one is a flow that really
   crosses an entity boundary on the DFD, which is what makes it worth
   naming: a reader looking at a line between two lanes is asking what
   was passed, and here is the answer. */

/* Six of these are a plain arrow between two actions. Three are not: a
   contract, a payment and an invoice are things a reader will ask to see
   named, and those get an object node. A rectangle on every handoff says
   "data moved" where the arrow already said it. */
e("c-inquiry", "a-viewinq");
e("c-book", "a-viewbook");
e("a-link", "c-status");
e("a-send", "c-status");
e("a-progress", "c-projects");

n("h-pay", "accountant", 1, 4.5, "object", "Customer Payment", "recorded");
e("c-pay", "h-pay");
e("h-pay", "x-payments");

n("h-doc", "accountant", 0, 8.5, "object", "Shared Project Document", "issued");
e("a-contract", "h-doc");
e("h-doc", "x-encode");

n("h-inv", "customer", 2, 9.5, "object", "Issued Invoice", "issued");
e("x-issue", "h-inv");
e("h-inv", "c-invoice");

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
