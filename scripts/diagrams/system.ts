/**
 * The system-wide activity and sequence diagrams.
 *
 * One of each, for the whole system, with three partitions: Customer,
 * Consultant, Accountant. Not one per process — a reader should be able to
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
  /** A spanning bar's first column, when it is not the bar's own: the
   *  bar sits under the box that feeds it (col) but covers spanFrom to
   *  spanFrom + span — the team's nested forks are drawn that way. */
  spanFrom?: number;
  /** Not on the team's drawing: added for a change since. */
  added?: boolean;
};

export type SysEdge = {
  from: string;
  to: string;
  guard?: string;
  /** A step across inside one lane runs along the gap above this row,
   *  instead of half-way between its two ends. */
  atRow?: number;
  added?: boolean;
};

export type SysLane = { id: string; name: string; cols: number };

export const LANES: SysLane[] = [
  { id: "customer", name: "CUSTOMER", cols: 8 },
  { id: "admin", name: "CONSULTANT", cols: 6 },
  { id: "accountant", name: "ACCOUNTANT", cols: 5 },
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

/* Rows, since the team's list of 13 October 2026 (seventeen level-1
 * processes): 0 the customer starts; 1–3 a new customer registers first
 * (1.0) and everyone else goes straight on; 4 sign in (2.0); 5 fork; 6–19
 * the work; 20 join; 21 end.
 *
 * One box per major process, not one per step. The per-process activity
 * diagrams already carry the steps; repeating them here would make this
 * sheet a second copy of all fourteen of them, and the one question this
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
const LOGIN = 4;
const FORK = 5;
const JOIN = 20;
const END = 21;

/* ── Customer ───────────────────────────────────────────────────────── */

n("c-start", "customer", 3, 0, "start");
n("c-acct", "customer", 3, 1, "decision");
n("c-reg", "customer", 4, 2, "action", "Register");
n("c-in", "customer", 3, 3, "decision");
n("c-login", "customer", 3, LOGIN, "action", "Log In");
/* Columns run left to right in no particular order except one: the
   branches that hand off to the consultant sit nearest the consultant lane, so
   those arrows are a short hop rather than a line across the page. */
n("c-fork", "customer", 0, FORK, "fork");

n("c-content", "customer", 0, 6, "action", "View Services Content");
n("c-feedback", "customer", 1, 6, "action", "Submit Feedback");
n("c-profile", "customer", 2, 6, "action", "Manage Profile");

n("c-event", "customer", 3, 6, "action", "Register Event");
n("c-elink", "customer", 3, 8, "object", "Meeting Link", "sent");

n("c-ai", "customer", 4, 6, "action", "Utilize AI Assistance and Send Inquiry");
n("c-resp", "customer", 4, 9, "object", "Inquiry Response", "sent");

/* Booking is its own branch. It is not something you do after
   registering for an event, and drawing it below one said it was. */
n("c-book", "customer", 5, 6, "action", "Book an Appointment");
n("c-dec", "customer", 5, 11, "object", "Booking Decision", "sent");
n("c-status", "customer", 5, 12, "action", "View Appointment Status");

/* A course opens once the consultant has held its session and given out the
   code (10 October 2026) — the customer's branch waits for it. */
n("c-course", "customer", 6, 13, "action", "Enroll Course");

/* The customer's half of the engagement, one branch: the project list,
   its progress, the issued invoice, and paying it — GCash or Maya, on
   the invoice (13 October 2026). */
n("c-vlist", "customer", 7, 6, "action", "View Project List");
n("c-prog", "customer", 7, 14, "object", "Project Progress", "updated");
n("c-inv", "customer", 7, 15, "object", "Issued Invoice", "issued");
n("c-vinv", "customer", 7, 16, "action", "View Issued Invoice");
n("c-pay", "customer", 7, 17, "action", "Send Invoice Payment");

n("c-join", "customer", 0, JOIN, "join");
n("c-end", "customer", 3, END, "end");

e("c-start", "c-acct");
e("c-acct", "c-reg", "new customer");
e("c-acct", "c-in", "has an account");
e("c-reg", "c-in");
e("c-in", "c-login");
e("c-login", "c-fork");
for (const t of ["c-content", "c-feedback", "c-profile", "c-event", "c-ai", "c-book", "c-course", "c-vlist"]) {
  e("c-fork", t);
}
e("c-content", "c-join");
e("c-feedback", "c-join");
e("c-profile", "c-join");
e("c-elink", "c-join");
e("c-resp", "c-join");
e("c-dec", "c-status");
e("c-status", "c-join");
e("c-course", "c-join");
e("c-vlist", "c-prog");
e("c-prog", "c-inv");
e("c-inv", "c-vinv");
e("c-vinv", "c-pay");
e("c-pay", "c-join");
e("c-join", "c-end");

/* ── Admin ──────────────────────────────────────────────────────────── */

n("a-start", "admin", 2, 3, "start");
n("a-login", "admin", 2, LOGIN, "action", "Log In");
n("a-fork", "admin", 0, FORK, "fork");

n("a-content", "admin", 0, 7, "action", "Manage Services Content");
n("a-inquiry", "admin", 1, 8, "action", "Manage Inquiry");
n("a-appt", "admin", 2, 10, "action", "Manage Appointment");
n("a-project", "admin", 3, 7, "action", "Manage Project Progress");
n("a-user", "admin", 4, 6, "action", "Manage User Account");
n("a-profile", "admin", 5, 6, "action", "Manage Profile");

n("a-join", "admin", 0, JOIN, "join");
n("a-end", "admin", 2, END, "end");

e("a-start", "a-login");
e("a-login", "a-fork");
for (const t of ["a-content", "a-inquiry", "a-appt", "a-project", "a-user", "a-profile"]) {
  e("a-fork", t);
}
for (const t of ["a-content", "a-inquiry", "a-appt", "a-project", "a-user", "a-profile"]) {
  e(t, "a-join");
}
e("a-join", "a-end");

/* ── Accountant ─────────────────────────────────────────────────────── */

n("x-start", "accountant", 2, 3, "start");
n("x-login", "accountant", 2, LOGIN, "action", "Log In");
n("x-fork", "accountant", 0, FORK, "fork");

/* Columns 0 and 1 are what arrives from the other two partitions, so
   they sit against the boundary it arrives from. */
n("x-doc", "accountant", 0, 9, "object", "Shared Project Document", "shared");
n("x-invoice", "accountant", 2, 10, "action", "Manage Invoice and Payment");
n("x-pay", "accountant", 1, 18, "object", "Customer Payment", "recorded");
n("x-plist", "accountant", 1, 19, "action", "View Payment List");
n("x-report", "accountant", 3, 6, "action", "Generate Sales Report");
n("x-profile", "accountant", 4, 6, "action", "Manage Profile");

n("x-join", "accountant", 0, JOIN, "join");
n("x-end", "accountant", 2, END, "end");

e("x-start", "x-login");
e("x-login", "x-fork");
for (const t of ["x-invoice", "x-report", "x-profile"]) e("x-fork", t);
e("x-doc", "x-invoice");
e("x-pay", "x-plist");
e("x-invoice", "x-join");
e("x-plist", "x-join");
e("x-report", "x-join");
e("x-profile", "x-join");
e("x-join", "x-end");

/* ── Handoffs between partitions ────────────────────────────────────── */

e("c-event", "a-content");
e("a-content", "c-elink");
e("c-ai", "a-inquiry");
e("a-inquiry", "c-resp");
e("c-book", "a-appt");
e("a-appt", "c-dec");
e("a-project", "x-doc");
e("a-project", "c-course");
e("a-project", "c-prog");
e("x-invoice", "c-inv");
e("c-pay", "x-pay");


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
  { id: "admin", name: "CONSULTANT", actor: true },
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
  // Signing in is 2.0 LOG IN, said in the words a person would use.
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
    // Signing in is 2.0, said in the words a person would use.
    if (p.num === "2.0" && drawn.has("log in to the web system")) continue;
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
          (p.num === "2.0" && t === "log in to the web system")
        );
      })
      .map((x) => `${x.text} (${LANES.find((l) => l.id === x.lane)!.name})`);
    return { num: p.num, name: p.name, boxes: [...new Set(boxes)] };
  });
}
