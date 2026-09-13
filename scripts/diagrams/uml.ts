/**
 * Activity and sequence diagrams, derived from the level-2 model.
 *
 * Not written by hand. Sya's requirement was that the activity and
 * sequence diagrams say the same thing as levels 0, 1 and 2, and the
 * only way to guarantee that is to build them out of the same data. So
 * every action, every object node and every message below is generated
 * from level2.ts, and a flow label that changes there changes here on
 * the next build.
 *
 * ── How a level-2 sheet becomes an activity diagram ──────────────────
 *
 * The swimlanes are the entities that touch the process, then System,
 * then Data Store — the same left-to-right order the DFDs use, so a
 * reader moving between the two chapters is not re-learning where to
 * look.
 *
 * A flow from an entity into a sub-process becomes an action in that
 * entity's lane followed by an object node carrying the flow's own name.
 * A flow out becomes an object node in the entity's lane. A store read
 * or write becomes an object node in the Data Store lane. A sub-process
 * becomes an action in the System lane, named exactly as it is numbered
 * on the sheet.
 *
 * Object nodes carry the data flow's name and a state in brackets, not a
 * yes or a no. "[entered]", "[matched]", "[recorded]" — the state is
 * what the step did to it, which is the thing a reader cannot work out
 * from the arrow alone.
 *
 * A sub-process with two outgoing internal flows is a decision, and the
 * two flow labels are the guards. Nothing is invented: "Free Enrollment"
 * and "Premium Enrollment" are already on the sheet.
 *
 * ── How it becomes a sequence diagram ────────────────────────────────
 *
 * Lifelines are the entities as actors, the level-1 process as the
 * controller, and one per data store. Messages are the flows in
 * sub-process order: an entity input is a call, a store read is a call
 * with a return, a store write is a call, and an entity output is a
 * return. Numbered, so every message can be pointed at from the guide.
 */

import { PROCESSES, ENTITIES, STORES } from "./model";
import { LEVEL2, type Sub } from "./level2";

/* ─── Shared ─────────────────────────────────────────────────────────── */

export type LaneId = string;

const ENTITY_IDS = ENTITIES.map((e) => e.id);
const entityName = (id: string) =>
  ENTITIES.find((e) => e.id === id)?.name ?? id.toUpperCase();
const storeName = (id: string) => STORES.find((s) => s.id === id)?.name ?? id;

/**
 * The state an object node is in when it leaves a step.
 *
 * Derived from the direction and the side rather than typed out fifteen
 * times: a flow arriving from an entity has been entered, one going to
 * a store has been recorded, one coming back from a store has been
 * retrieved, and one going out to an entity has been issued. Specific
 * enough to be worth reading, and it cannot drift from the diagram
 * because nothing hand-writes it.
 */
function objectState(side: "left" | "right", dir: "in" | "out"): string {
  if (side === "left") return dir === "in" ? "entered" : "issued";
  return dir === "in" ? "retrieved" : "recorded";
}

/* ─── Activity ───────────────────────────────────────────────────────── */

export type ActKind = "start" | "end" | "action" | "object" | "decision";

export type ActNode = {
  id: string;
  kind: ActKind;
  lane: LaneId;
  /** Action text, or the object's name without the leading colon. */
  text: string;
  /** Object nodes only. */
  state?: string;
  /** Which level-2 sub-process this node came from, for the guide. */
  from?: string;
};

export type ActEdge = { from: string; to: string; guard?: string };

export type Activity = {
  parent: string;
  title: string;
  lanes: Array<{ id: LaneId; name: string }>;
  nodes: ActNode[];
  edges: ActEdge[];
};

function buildActivity(parent: string): Activity | null {
  const d = LEVEL2.find((x) => x.parent === parent);
  const p = PROCESSES.find((x) => x.num === parent);
  if (!d || !p || d.subs.length === 0) return null;

  const nodes: ActNode[] = [];
  const edges: ActEdge[] = [];
  let seq = 0;
  const id = (k: string) => `${k}${seq++}`;
  const push = (n: ActNode) => {
    nodes.push(n);
    return n.id;
  };
  const link = (from: string, to: string, guard?: string) =>
    edges.push({ from, to, guard });

  const usedEntities = ENTITY_IDS.filter((e) =>
    d.subs.some((s) => (s.left ?? []).some((f) => f.with === e)),
  );
  const usesStore = d.subs.some((s) => (s.right ?? []).length > 0);
  const lanes = [
    ...usedEntities.map((e) => ({ id: e, name: entityName(e) })),
    { id: "system", name: "SYSTEM" },
    ...(usesStore ? [{ id: "store", name: "DATA STORE" }] : []),
  ];

  const firstActor = (d.subs[0].left ?? [])[0]?.with ?? usedEntities[0] ?? "system";
  const start = push({ id: id("s"), kind: "start", lane: firstActor, text: "" });

  /**
   * Each sub becomes a chain of nodes in page order, and the chain is
   * built in one pass so the nodes land where they are read.
   *
   * The first attempt appended the internal-flow objects after every sub
   * had been laid out, which put ": Final Amount [passed]" at the foot of
   * the page with its arrow running back up to a box three rows above.
   * Every node still existed and every edge was still correct; the
   * diagram was nonsense. So edges that point at a sub built later are
   * deferred and resolved at the end, while the nodes stay in order.
   */
  const entry = new Map<string, string>();
  const exit = new Map<string, string>();
  const actionOf = new Map<string, string>();
  const pending: Array<{ from: string; toSub: string; guard?: string }> = [];

  for (const sub of d.subs) {
    const ins = (sub.left ?? []).filter((f) => f.dir === "in");
    const outs = (sub.left ?? []).filter((f) => f.dir === "out");
    const reads = (sub.right ?? []).filter((f) => f.dir === "in");
    const writes = (sub.right ?? []).filter((f) => f.dir === "out");

    let head: string | null = null;
    const feeders: string[] = [];
    /* Keyed by entity as well as label. Deduplicating on the label alone
       collapsed the customer's, admin's and accountant's Login
       Credentials into one action and left two of the three lanes
       empty — a swimlane whose lane is blank reads as a lane nobody
       uses, which is the opposite of what level 1 says. */
    const seen = new Set<string>();
    for (const f of ins) {
      const k = `${f.with}|${f.label}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const act = push({
        id: id("a"), kind: "action", lane: f.with,
        text: `Submit ${f.label}`, from: sub.num,
      });
      const obj = push({
        id: id("o"), kind: "object", lane: f.with,
        text: f.label, state: objectState("left", "in"), from: sub.num,
      });
      link(act, obj);
      feeders.push(obj);
      if (!head) head = act;
    }

    const action = push({
      id: id("a"), kind: "action", lane: "system",
      text: `${sub.num} ${sub.name}`, from: sub.num,
    });
    actionOf.set(sub.num, action);
    for (const f of feeders) link(f, action);
    entry.set(sub.num, head ?? action);

    for (const f of reads) {
      const obj = push({
        id: id("o"), kind: "object", lane: "store",
        text: f.label, state: objectState("right", "in"), from: sub.num,
      });
      link(obj, action);
    }
    for (const f of writes) {
      const obj = push({
        id: id("o"), kind: "object", lane: "store",
        text: f.label, state: objectState("right", "out"), from: sub.num,
      });
      link(action, obj);
    }

    let tail = action;
    const seenOut = new Set<string>();
    for (const f of outs) {
      const k = `${f.with}|${f.label}`;
      if (seenOut.has(k)) continue;
      seenOut.add(k);
      const obj = push({
        id: id("o"), kind: "object", lane: f.with,
        text: f.label, state: objectState("left", "out"), from: sub.num,
      });
      link(action, obj);
      tail = obj;
    }

    /* Internal flows, emitted here so the object sits between the two
       steps it passes between rather than after both of them. */
    const downs = sub.down ?? [];
    if (downs.length === 1) {
      const obj = push({
        id: id("o"), kind: "object", lane: "system",
        text: downs[0].label, state: "passed", from: sub.num,
      });
      link(action, obj);
      pending.push({ from: obj, toSub: downs[0].to });
      tail = obj;
    } else if (downs.length > 1) {
      const dec = push({ id: id("d"), kind: "decision", lane: "system", text: "", from: sub.num });
      link(action, dec);
      for (const dn of downs) pending.push({ from: dec, toSub: dn.to, guard: dn.label });
      tail = dec;
    }
    exit.set(sub.num, tail);
  }

  for (const q of pending) {
    const to = entry.get(q.toSub);
    if (to) link(q.from, to, q.guard);
  }

  /* Subs with no internal flow between them are independent on the DFD:
     the admin can view, add, edit or deactivate in any order. They are
     chained here in sheet order rather than forked.
     
     A fork is the more precise notation and it was tried first. On a
     portrait swimlane it draws badly: the branches leave one node at the
     top and land at four different depths in the same lane, so each drop
     crosses the targets above it. The note under the figure says the
     order is illustrative, which costs one line and keeps the page
     readable. */
  const reached = new Set(edges.map((e) => e.to));
  link(start, entry.get(d.subs[0].num)!);
  for (let i = 1; i < d.subs.length; i++) {
    const cur = d.subs[i];
    if (reached.has(entry.get(cur.num)!)) continue;
    link(exit.get(d.subs[i - 1].num)!, entry.get(cur.num)!);
  }

  /* Everything that leads nowhere leads to the end. */
  const outgoing = new Set(edges.map((e) => e.from));
  const end = push({
    id: id("e"), kind: "end", lane: "system", text: "",
  });
  for (const s of d.subs) {
    const t = exit.get(s.num)!;
    if (!outgoing.has(t)) link(t, end);
  }

  return { parent, title: d.title, lanes, nodes, edges };
}


export const ACTIVITIES: Activity[] = PROCESSES.map((p) => buildActivity(p.num))
  .filter((a): a is Activity => a !== null);

/* ─── Sequence ───────────────────────────────────────────────────────── */

export type SeqKind = "call" | "return" | "self";

export type SeqMessage = {
  /** 1, 2, 3 … so the guide can point at one. */
  n: number;
  from: string;
  to: string;
  kind: SeqKind;
  text: string;
  /** Which sub-process it came from. */
  sub: string;
};

export type Sequence = {
  parent: string;
  title: string;
  lifelines: Array<{ id: string; name: string; actor: boolean }>;
  messages: SeqMessage[];
};

function buildSequence(parent: string): Sequence | null {
  const d = LEVEL2.find((x) => x.parent === parent);
  const p = PROCESSES.find((x) => x.num === parent);
  if (!d || !p) return null;

  const subs: Sub[] = d.subs.length
    ? d.subs
    : [{ num: parent, name: p.name, left: p.left, right: p.right }];

  const usedEntities = ENTITY_IDS.filter((e) =>
    subs.some((s) => (s.left ?? []).some((f) => f.with === e)),
  );
  const usedStores = STORES.map((s) => s.id).filter((sid) =>
    subs.some((s) => (s.right ?? []).some((f) => f.with === sid)),
  );

  const CTRL = "ctrl";
  const lifelines = [
    ...usedEntities.map((e) => ({ id: e, name: entityName(e), actor: true })),
    { id: CTRL, name: `: ${title(p.name)}`, actor: false },
    ...usedStores.map((s) => ({ id: s, name: `: ${storeName(s)}`, actor: false })),
  ];

  const messages: SeqMessage[] = [];
  let n = 1;
  const say = (from: string, to: string, kind: SeqKind, text: string, sub: string) =>
    messages.push({ n: n++, from, to, kind, text, sub });

  for (const s of subs) {
    const label = `${s.num} ${title(s.name)}`;
    for (const f of (s.left ?? []).filter((x) => x.dir === "in")) {
      say(f.with, CTRL, "call", `${label}(${f.label})`, s.num);
    }
    // A sub with no entity input is work the system starts itself.
    if (!(s.left ?? []).some((x) => x.dir === "in")) {
      say(CTRL, CTRL, "self", label, s.num);
    }
    for (const f of (s.right ?? []).filter((x) => x.dir === "in")) {
      say(CTRL, f.with, "call", `read ${f.label}`, s.num);
      say(f.with, CTRL, "return", f.label, s.num);
    }
    for (const f of (s.right ?? []).filter((x) => x.dir === "out")) {
      say(CTRL, f.with, "call", `write ${f.label}`, s.num);
    }
    for (const f of (s.left ?? []).filter((x) => x.dir === "out")) {
      say(CTRL, f.with, "return", f.label, s.num);
    }
  }

  return { parent, title: d.title, lifelines, messages };
}

/**
 * ALL CAPS on a diagram, Title Case in a message.
 *
 * Only joining words drop to lower case, and never in first position. A
 * length test instead of a word list turned ADD NEW PROJECT LEAD into
 * "add new Project Lead", which reads as a typo rather than as a style.
 */
const SMALL = new Set(["and", "or", "by", "the", "a", "an", "of", "to", "in", "on"]);
function title(s: string): string {
  return s
    .toLowerCase()
    .split(" ")
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ")
    .replace(/\bAi\b/g, "AI");
}

export const SEQUENCES: Sequence[] = PROCESSES.map((p) => buildSequence(p.num))
  .filter((s): s is Sequence => s !== null);
