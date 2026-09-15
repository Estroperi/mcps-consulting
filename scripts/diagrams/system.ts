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
  /** Fork and join bars only: how many columns the bar spans.
   *  Left out, it spans the whole lane, which is what a partition-wide
   *  fork wants. A fork nested inside one branch sets it, so the bar
   *  covers its own branches and nothing else. */
  span?: number;
};

export type SysEdge = { from: string; to: string; guard?: string };

export type SysLane = { id: string; name: string; cols: number };

export const LANES: SysLane[] = [
  { id: "customer", name: "CUSTOMER", cols: 7 },
  { id: "admin", name: "ADMIN", cols: 5 },
  { id: "accountant", name: "ACCOUNTANT", cols: 4 },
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

/* Rows: 0 start, 1 sign in, 2 fork, 3–9 the work, 10 join, 11 end.
 *
 * One box per major process, not one per step. The per-process activity
 * diagrams already carry the steps; repeating them here would make this
 * sheet a second copy of all eleven of them, and the one question this
 * sheet exists to answer — who is responsible for what, and where does
 * the work cross between them — would be buried inside the answer to a
 * question nobody asked it.
 *
 * Summarising is not the same as leaving a role out, though. Every lane
 * acts in every process it takes part in: the customer opens the project
 * list and the invoice rather than sitting there receiving them, and the
 * appointment branch ends where the customer reads the outcome. A lane
 * that only receives reads as a lane with nothing to do.
 *
 * checkCoverage below fails the build if any level-1 process has no box
 * on this sheet at all, which is the check that catches a process going
 * missing when the model is rearranged.
 *
 * Rows are staggered on purpose. A handoff runs along the empty band
 * above the row it lands on, so two handoffs that land on the same row
 * share that band; giving the receiving processes rows of their own
 * keeps each handoff on a band of its own.
 */
const FORK = 2;
const JOIN = 10;
const END = 11;

/* ── Customer ───────────────────────────────────────────────────────── */

n("c-start", "customer", 3, 0, "start");
n("c-login", "customer", 3, 1, "action", "Log In to the Web System");
/* Columns run left to right in no particular order except one: the
   branches that hand off to the admin sit nearest the admin lane, so
   those arrows are a short hop rather than a line across the page. */
n("c-fork", "customer", 0, FORK, "fork");

n("c-content", "customer", 0, 3, "action", "View Services Content");
n("c-feedback", "customer", 1, 3, "action", "Submit Feedback");

n("c-course", "customer", 2, 3, "action", "Enroll Course");
n("c-pay", "customer", 2, 4, "action", "Send Payment");

n("c-event", "customer", 3, 3, "action", "Register Event");
n("c-elink", "customer", 3, 5, "object", "Meeting Link", "issued");

n("c-ai", "customer", 4, 3, "action", "Utilize AI Assistance and Send Inquiry");
n("c-resp", "customer", 4, 6, "object", "Inquiry Response", "issued");

/* Booking is its own branch. It is not something you do after
   registering for an event, and drawing it below one said it was. */
n("c-book", "customer", 5, 3, "action", "Book an Appointment");
n("c-dec", "customer", 5, 7, "object", "Booking Decision", "issued");
n("c-alink", "customer", 5, 8, "object", "Meeting Link", "issued");
n("c-status", "customer", 5, 9, "action", "View Appointment Status");

/* The customer's half of the engagement, and it is one branch, not two.
   View Project List, View Project Document and View Invoice are 9.8,
   9.9 and 9.10 — sub-processes of Manage Project Lead, because View
   Project Lead was merged into it. Giving the invoice a branch of its
   own would say the customer reads it somewhere other than inside their
   own project, which is not where the level-2 sheet puts it. */
n("c-vlist", "customer", 6, 3, "action", "View Project List");
n("c-prog", "customer", 6, 5, "object", "Project Progress", "issued");
n("c-vdoc", "customer", 6, 6, "action", "View Project Document");
n("c-inv", "customer", 6, 8, "object", "Issued Invoice", "issued");
n("c-vinv", "customer", 6, 9, "action", "View Invoice");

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
e("c-content", "c-join");
e("c-feedback", "c-join");
e("c-course", "c-pay");
e("c-pay", "c-join");
e("c-elink", "c-join");
e("c-resp", "c-join");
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

n("a-start", "admin", 2, 0, "start");
n("a-login", "admin", 2, 1, "action", "Log In to the Web System");
n("a-fork", "admin", 0, FORK, "fork");

n("a-content", "admin", 0, 4, "action", "Manage Services Content");
n("a-inquiry", "admin", 1, 5, "action", "Manage Inquiry");
n("a-appt", "admin", 2, 6, "action", "Manage Appointment");
n("a-lead", "admin", 3, 4, "action", "Manage Project Lead");
n("a-user", "admin", 4, 4, "action", "Manage User Account");

n("a-join", "admin", 0, JOIN, "join");
n("a-end", "admin", 2, END, "end");

e("a-start", "a-login");
e("a-login", "a-fork");
for (const t of ["a-content", "a-inquiry", "a-appt", "a-lead", "a-user"]) {
  e("a-fork", t);
}
e("a-content", "a-join");
e("a-inquiry", "a-join");
e("a-appt", "a-join");
e("a-lead", "a-join");
e("a-user", "a-join");
e("a-join", "a-end");

/* ── Accountant ─────────────────────────────────────────────────────── */

n("x-start", "accountant", 2, 0, "start");
n("x-login", "accountant", 2, 1, "action", "Log In to the Web System");
n("x-fork", "accountant", 0, FORK, "fork");

/* Columns 0 and 1 are what arrives from the other two partitions, so
   they sit against the boundary it arrives from. They get a column each
   rather than sharing one: stacked, the line from the upper one to the
   invoice would have to pass the lower one, and a line that passes a box
   reads as a line that came from it. */
n("x-doc", "accountant", 0, 6, "object", "Shared Project Document", "issued");
n("x-pay", "accountant", 1, 6, "object", "Customer Payment", "recorded");

n("x-invoice", "accountant", 2, 7, "action", "Manage Invoice and Payment");
n("x-report", "accountant", 3, 7, "action", "Generate Sales Report");

n("x-join", "accountant", 0, JOIN, "join");
n("x-end", "accountant", 2, END, "end");

e("x-start", "x-login");
e("x-login", "x-fork");
e("x-fork", "x-invoice");
e("x-fork", "x-report");
e("x-doc", "x-invoice");
e("x-pay", "x-invoice");
e("x-invoice", "x-join");
e("x-report", "x-join");
e("x-join", "x-end");

/* ── Handoffs between partitions ────────────────────────────────────── */

e("c-event", "a-content");
e("a-content", "c-elink");
e("c-ai", "a-inquiry");
e("a-inquiry", "c-resp");
e("c-book", "a-appt");
e("a-appt", "c-dec");
e("a-lead", "c-prog");
e("a-lead", "x-doc");
e("c-pay", "x-pay");
e("x-invoice", "c-inv");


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

  problems.push(...checkCoverage());
  return problems;
}

/**
 * Every level-1 process has to be on the swimlane somewhere.
 *
 * Summarising means fewer boxes, not fewer processes, and the difference
 * between the two is invisible once the sheet is drawn — a process that
 * quietly dropped out during a rearrangement looks exactly like a
 * process that was deliberately folded into its neighbour. So each one
 * is required to appear either under its own name or under the name of
 * one of its sub-processes, and the build says which is missing.
 */
export function checkCoverage(): string[] {
  const problems: string[] = [];
  const drawn = new Set(
    N.filter((x) => x.kind === "action").map((x) => (x.text ?? "").toLowerCase()),
  );

  for (const p of PROCESSES) {
    if (drawn.has(p.name.toLowerCase())) continue;
    const subs = LEVEL2.find((d) => d.parent === p.num)?.subs ?? [];
    if (subs.some((s) => drawn.has(s.name.toLowerCase()))) continue;
    // Signing in is 1.0, said in the words a person would use.
    if (p.num === "1.0" && drawn.has("log in to the web system")) continue;
    problems.push(`activity: level-1 process ${p.num} ${p.name} has no box on the swimlane`);
  }
  return problems;
}

/**
 * Which box on the swimlane stands for which level-1 process, so the
 * page can print the mapping instead of asking a reader to trust it.
 */
export function coverageTable(): { num: string; name: string; boxes: string[] }[] {
  const actions = N.filter((x) => x.kind === "action");
  return PROCESSES.map((p) => {
    const subs = (LEVEL2.find((d) => d.parent === p.num)?.subs ?? []).map((s) =>
      s.name.toLowerCase(),
    );
    const boxes = actions
      .filter((x) => {
        const t = (x.text ?? "").toLowerCase();
        return (
          t === p.name.toLowerCase() ||
          subs.includes(t) ||
          (p.num === "1.0" && t === "log in to the web system")
        );
      })
      .map((x) => `${x.text} (${LANES.find((l) => l.id === x.lane)!.name})`);
    return { num: p.num, name: p.name, boxes: [...new Set(boxes)] };
  });
}
