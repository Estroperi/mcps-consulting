/**
 * DFD sheets for the paper, drawn in the team's own context-diagram format
 * (6 December 2026): square-cornered external entities, rounded process
 * boxes with the number in a header strip, data stores with their ID in a
 * compartment, and every flow an orthogonal line with its name sitting on
 * a horizontal run. Black on white, Arial.
 *
 * Layout, left to right:
 *
 *   left entities | lanes | labels | column A | labels | lanes | stores |
 *   lanes | labels | column B | labels | lanes | right entities
 *
 * Every flow leaves its process through a label zone where no other line
 * runs, so a flow's name never sits on another line. Where the far end is
 * level with it the flow is one straight line; otherwise it bends once
 * into a lane. Lanes are ordered so as few lines as possible cross, and
 * where two must cross the horizontal one hops over the vertical one, so
 * a crossing never reads as a junction. A process at the top (or bottom)
 * of its column can reach an entity on the far side through a channel
 * above (or below) everything else.
 *
 * Each sheet comes back with its problems: a line through a box, two
 * lines on top of each other, a label on a line, a box or another label,
 * boxes overlapping. The number of hops is reported separately.
 */

export type Side = "L" | "R";
export type Entity = { id: string; name: string; side: Side };
export type Store = { id: string; name: string };
export type Proc = {
  num: string;
  name: string;
  /** A sits beside the left entities, B beside the right ones, M (a sheet without stores) beside both. */
  col: "A" | "B" | "M";
};
export type Flow = {
  proc: string;
  /** An entity id or a store id. */
  other: string;
  /** "in" flows toward the process. */
  dir: "in" | "out";
  label: string;
  /** Send an entity flow round the top or bottom of the sheet. */
  via?: "top" | "bottom";
  /** Context diagram: flows of one level-1 process sit together, a small gap between groups. */
  group?: string;
};
export type Sheet = {
  entities: Entity[];
  stores: Store[];
  procs: Proc[];
  flows: Flow[];
};

const FONT = "Arial, Helvetica, sans-serif";
/** Flow names are small and bold, as on the team's context diagram. */
const LABEL_PX = 9.5;
/** Entities are short, wide boxes; each flow leaves from the bottom (top) edge in its own line. */
const ENT_H = 34;
const ENT_MIN_W = 140;
const COMB = 8;
const PORT = 16;
const PAD = 12;
const PROC_W = 196;
const PROC_HEAD = 18;
const STORE_W = 176;
const STORE_ID_W = 36;
const LANE = 10;
const CH = 16; // channel levels (a label fits between two)
const GAP_V = 34;
const MARGIN = 28;
const HOP = 4;

export function textWidth(s: string, px = LABEL_PX, bold = true): number {
  const narrow = "fijlrtI.,:;'|!() /-";
  const wide = "mwMW@";
  let w = 0;
  for (const ch of s) {
    if (narrow.includes(ch)) w += 0.3;
    else if (wide.includes(ch)) w += 0.85;
    else if (ch >= "A" && ch <= "Z") w += 0.68;
    else w += 0.55;
  }
  return w * px * (bold ? 1.07 : 1);
}

function wrap(text: string, px: number, max: number, bold = true): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/)) {
    const t = cur ? `${cur} ${w}` : w;
    if (textWidth(t, px, bold) > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type Box = { x: number; y: number; w: number; h: number };
type Pt = { x: number; y: number };
export type Routed = { flow: Flow; pts: Pt[]; label: { x: number; y: number; w: number } };
export type Layout = { width: number; height: number; svg: string; problems: string[]; hops: number; routes: Routed[] };

type Kind = "store" | "own" | "top" | "bottom";

export function layoutSheet(input: Sheet): Layout {
  const problems: string[] = [];
  // Flows from one process to the next one down its column (level 2) are
  // drawn on their own at the end; everything else is laid out first.
  const chainFlows = input.flows.filter((f) => input.procs.some((p) => p.num === f.other));
  const sheet: Sheet = { ...input, flows: input.flows.filter((f) => !chainFlows.includes(f)) };
  const ent = new Map(sheet.entities.map((e) => [e.id, e]));
  const sto = new Map(sheet.stores.map((s) => [s.id, s]));
  const prc = new Map(sheet.procs.map((p) => [p.num, p]));
  for (const f of sheet.flows) {
    if (!prc.has(f.proc)) problems.push(`flow "${f.label}": no process ${f.proc}`);
    if (!ent.has(f.other) && !sto.has(f.other)) problems.push(`flow "${f.label}": nothing called ${f.other}`);
  }
  const LZ = Math.ceil(Math.max(...sheet.flows.map((f) => textWidth(f.label)), 60) + 24);
  const colA = sheet.procs.filter((p) => p.col === "A" || p.col === "M");
  const colB = sheet.procs.filter((p) => p.col === "B");
  const hasStores = sheet.stores.length > 0;
  const storeRank = (id: string) => sheet.stores.findIndex((s) => s.id === id);
  const entRank = (id: string) => sheet.entities.findIndex((e) => e.id === id);

  const kindOf = (f: Flow): Kind => {
    const p = prc.get(f.proc)!;
    if (sto.has(f.other)) return "store";
    const e = ent.get(f.other)!;
    if (f.via) return f.via;
    if (p.col === "M") return "own";
    if ((p.col === "A" && e.side === "L") || (p.col === "B" && e.side === "R")) return "own";
    const col = p.col === "A" ? colA : colB;
    if (col[0] === p) return "top";
    if (col[col.length - 1] === p) return "bottom";
    problems.push(`${p.num} "${f.label}": a far-side entity is reachable only from the top or bottom of a column`);
    return "top";
  };
  /** The side of its process a flow leaves from. */
  const sideOf = (f: Flow): "L" | "R" | "T" | "B" => {
    const k = kindOf(f);
    if (k === "top") return "T";
    if (k === "bottom") return "B";
    const p = prc.get(f.proc)!;
    if (k === "store") return p.col === "B" ? "L" : "R";
    if (p.col === "M") return ent.get(f.other)!.side;
    return p.col === "A" ? "L" : "R";
  };
  const topFlows = sheet.flows.filter((f) => kindOf(f) === "top");
  const botFlows = sheet.flows.filter((f) => kindOf(f) === "bottom");

  // Entities sit in the corners: the first on a side at the top, a second at
  // the bottom. Each of its own-side flows leaves its bottom (top) edge as a
  // separate line, nested so they do not cross, like the team's context diagram.
  const place = new Map<string, "top" | "bottom">();
  const combOf = new Map<string, Flow[]>();
  const entW: Record<Side, number> = { L: 0, R: 0 };
  for (const side of ["L", "R"] as const) {
    const list = sheet.entities.filter((e) => e.side === side);
    if (list.length > 2) problems.push(`side ${side} has more than two entities`);
    list.forEach((e, i) => place.set(e.id, i === 0 ? "top" : "bottom"));
    let n = 0;
    for (const e of list) {
      const own = sheet.flows.filter((f) => f.other === e.id && kindOf(f) === "own");
      combOf.set(e.id, own);
      n += own.length;
    }
    const nameW = Math.max(0, ...list.map((e) => textWidth(e.name.toUpperCase(), 12, true) + 36));
    entW[side] = list.length ? Math.ceil(Math.max(ENT_MIN_W, nameW, n * COMB + 32 + (list.length > 1 ? COMB / 2 : 0))) : 0;
  }
  /** A channel flow enters the top (bottom) edge of an entity at the top (bottom); otherwise its outer side. */
  const entersEdge = (f: Flow): boolean => place.get(f.other) === (kindOf(f) === "top" ? "top" : "bottom");
  const sideIn = (id: string) => [...topFlows, ...botFlows].filter((f) => f.other === id && !entersEdge(f)).length;
  const entHeight = (id: string) => Math.max(ENT_H, sideIn(id) * PORT + 20);

  // ── Phase 1: vertical ────────────────────────────────────────────
  const top0 = MARGIN + (topFlows.length ? topFlows.length * CH + 26 : 0);
  const topEnts = sheet.entities.filter((e) => place.get(e.id) === "top");
  const topRowH = topEnts.length ? Math.max(...topEnts.map((e) => entHeight(e.id))) : 0;
  const procTop0 = top0 + (topRowH ? topRowH + 36 : 0);
  const boxY = new Map<string, { y: number; h: number }>();
  const portY = new Map<Flow, number>();
  const procLines = new Map<string, string[]>();
  const sideLists = new Map<string, Record<"L" | "R" | "T" | "B", Flow[]>>();
  const stack = (col: Proc[]) => {
    let y = procTop0;
    for (const p of col) {
      const lines = wrap(p.name, 11, PROC_W - 22);
      procLines.set(p.num, lines);
      const sides: Record<"L" | "R" | "T" | "B", Flow[]> = { L: [], R: [], T: [], B: [] };
      for (const f of sheet.flows.filter((g) => g.proc === p.num)) sides[sideOf(f)].push(f);
      const key = (f: Flow) =>
        (sto.has(f.other) ? 1000 + storeRank(f.other) * 10 : entRank(f.other) * 10) + (f.dir === "in" ? 0 : 1);
      sides.L.sort((a, b) => key(a) - key(b));
      sides.R.sort((a, b) => key(a) - key(b));
      sideLists.set(p.num, sides);
      // Slots per side: one per flow, plus an empty one between two entities.
      const slots = (list: Flow[]) => {
        const out: number[] = [];
        let k = 0;
        list.forEach((f, i) => {
          if (i && ent.has(f.other) && ent.has(list[i - 1].other) && f.other !== list[i - 1].other) k += 2;
          out.push(k++);
        });
        return out;
      };
      const sl = { L: slots(sides.L), R: slots(sides.R) };
      const n = Math.max(sl.L.length ? sl.L[sl.L.length - 1] + 1 : 1, sl.R.length ? sl.R[sl.R.length - 1] + 1 : 1);
      y = Math.ceil(y / PORT) * PORT;
      const h = Math.ceil(Math.max(PROC_HEAD + lines.length * 13 + 22, (n - 1) * PORT + PAD * 2 + 12) / PORT) * PORT;
      boxY.set(p.num, { y, h });
      for (const s of ["L", "R"] as const) {
        const list = sides[s];
        const used = list.length ? sl[s][sl[s].length - 1] : 0;
        const y0 = Math.round((y + PROC_HEAD / 2 + h / 2 - (used * PORT) / 2) / PORT) * PORT;
        list.forEach((f, i) => portY.set(f, y0 + sl[s][i] * PORT));
      }
      y += h + GAP_V;
    }
    return y - GAP_V;
  };
  let bottom = Math.max(stack(colA), colB.length ? stack(colB) : procTop0);

  // Stores near the ports that use them, in the order given.
  const storeY = new Map<string, { y: number; h: number }>();
  const storePortY = new Map<Flow, number>();
  if (hasStores) {
    const want = sheet.stores.map((s) => {
      const fl = sheet.flows.filter((f) => f.other === s.id);
      const ys = fl.map((f) => portY.get(f)!);
      const nL = fl.filter((f) => prc.get(f.proc)!.col !== "B").length;
      const nR = fl.length - nL;
      const h = Math.max(36, (Math.max(nL, nR, 1) - 1) * PORT + PAD * 2);
      const c = ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : procTop0;
      return { id: s.id, h, y: c - h / 2 };
    });
    for (let i = 0; i < want.length; i++)
      want[i].y = Math.max(want[i].y, i ? want[i - 1].y + want[i - 1].h + 24 : procTop0);
    for (let i = want.length - 1; i >= 0; i--) {
      const maxY = i === want.length - 1 ? Math.max(bottom - want[i].h, want[i].y) : want[i + 1].y - 24 - want[i].h;
      if (want[i].y > maxY) want[i].y = Math.max(procTop0, maxY);
    }
    for (const w of want) storeY.set(w.id, { y: Math.round(w.y), h: w.h });
    bottom = Math.max(bottom, ...want.map((w) => w.y + w.h));
    for (const s of sheet.stores) {
      const b = storeY.get(s.id)!;
      for (const left of [true, false]) {
        const list = sheet.flows
          .filter((f) => f.other === s.id && (prc.get(f.proc)!.col !== "B") === left)
          .sort((a, c) => portY.get(a)! - portY.get(c)!);
        const y0 = Math.round((b.y + b.h / 2 - ((list.length - 1) * PORT) / 2 - PORT / 2) / PORT) * PORT + PORT / 2;
        list.forEach((f, i) => storePortY.set(f, y0 + i * PORT));
      }
    }
  }

  // Entities: top ones on the first row, bottom ones under everything else.
  const entY = new Map<string, { y: number; h: number }>();
  for (const e of topEnts) entY.set(e.id, { y: top0, h: entHeight(e.id) });
  const botEnts = sheet.entities.filter((e) => place.get(e.id) === "bottom");
  const botRowY = bottom + 36;
  for (const e of botEnts) entY.set(e.id, { y: botRowY, h: entHeight(e.id) });
  bottom = Math.max(bottom, ...[...entY.values()].map((b) => b.y + b.h));
  const bot0 = bottom + 26;
  const height = bot0 + (botFlows.length ? botFlows.length * CH + 10 : 0) + MARGIN;

  // ── Phase 2: horizontal ──────────────────────────────────────────
  const gapFlows = (gap: "G2" | "G3") =>
    sheet.flows.filter((f) => kindOf(f) === "store" && (gap === "G2") === (prc.get(f.proc)!.col !== "B"));
  const lanes = (gap: "G2" | "G3") => gapFlows(gap).length;
  const farOuter = (side: Side) =>
    [...topFlows, ...botFlows].filter((f) => ent.get(f.other)!.side === side && !entersEdge(f)).length;
  const hasLeft = sheet.entities.some((e) => e.side === "L");
  const hasRight = sheet.entities.some((e) => e.side === "R");
  let x = MARGIN + farOuter("L") * LANE + (farOuter("L") ? 14 : 0);
  const xEL = x;
  if (hasLeft) x += entW.L + 16 + LZ;
  const xA = x;
  x += PROC_W;
  let xS = 0;
  if (hasStores) {
    x += LZ + lanes("G2") * LANE + 16;
    xS = x;
    x += STORE_W + 16 + lanes("G3") * LANE + (colB.length ? LZ : 0);
  } else if (colB.length) x += LZ * 2;
  const xB = x;
  if (colB.length) x += PROC_W;
  const xER = hasRight ? x + LZ + 16 : x;
  x = hasRight ? xER + entW.R : x;
  const width = x + farOuter("R") * LANE + (farOuter("R") ? 14 : 0) + MARGIN;

  const procBox = (num: string): Box => {
    const p = prc.get(num)!;
    const v = boxY.get(num)!;
    return { x: p.col === "B" ? xB : xA, y: v.y, w: PROC_W, h: v.h };
  };
  const entBox = (id: string): Box => {
    const e = ent.get(id)!;
    const v = entY.get(id)!;
    return { x: e.side === "L" ? xEL : xER, y: v.y, w: entW[e.side], h: v.h };
  };
  const storeBox = (id: string): Box => {
    const v = storeY.get(id)!;
    return { x: xS, y: v.y, w: STORE_W, h: v.h };
  };

  // ── Phase 3: routes ──────────────────────────────────────────────
  const routes: Routed[] = [];
  const total = (rs: { pts: Pt[] }[]) => {
    let n = 0;
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) n += crossings(rs[i].pts, rs[j].pts);
    return n;
  };
  const optimise = <T,>(items: T[], build: (o: T[]) => { pts: Pt[] }[], extra: { pts: Pt[] }[] = []) => {
    let order = [...items];
    const score = (o: T[]) => total([...build(o), ...extra]);
    let best = score(order);
    for (let pass = 0; pass < 30 && best > 0; pass++) {
      let better = false;
      for (let i = 0; i < order.length; i++)
        for (let j = i + 1; j < order.length; j++) {
          const o = [...order];
          [o[i], o[j]] = [o[j], o[i]];
          const s = score(o);
          if (s < best) {
            best = s;
            order = o;
            better = true;
          }
        }
      if (!better) break;
    }
    return order;
  };

  const gapRoute = (gap: "G2" | "G3") => {
    const list = gapFlows(gap);
    if (!list.length) return;
    // From the process side toward the store.
    const src = (f: Flow): Pt => {
      const b = procBox(f.proc);
      const s = sideOf(f);
      return { x: s === "L" ? b.x : b.x + b.w, y: portY.get(f)! };
    };
    const dst = (f: Flow): Pt => {
      const b = storeBox(f.other);
      return { x: gap === "G2" ? b.x : b.x + b.w, y: storePortY.get(f)! };
    };
    const d = gap === "G3" ? -1 : 1; // direction from process toward the store
    const fixed = list.filter((f) => src(f).y === dst(f).y).map((f) => ({ f, pts: [src(f), dst(f)] }));
    const bent = list.filter((f) => !fixed.some((r) => r.f === f));
    const laneX = (f: Flow, i: number) => dst(f).x - d * (16 + i * LANE);
    const build = (o: Flow[]) =>
      o.map((f, i) => {
        const a = src(f);
        const b = dst(f);
        const lx = laneX(f, i);
        return { f, pts: [a, { x: lx, y: a.y }, { x: lx, y: b.y }, b] };
      });
    const first = [...bent].sort((p, q) => {
      const k = (f: Flow) => (dst(f).y < src(f).y ? -src(f).y : src(f).y + 1e6);
      return k(p) - k(q);
    });
    const order = optimise(first, build, fixed);
    for (const r of [...fixed, ...build(order)]) {
      const a = r.pts[0];
      routes.push({ flow: r.f, pts: r.pts, label: { x: a.x + (d * LZ) / 2, y: a.y, w: textWidth(r.f.label) + 6 } });
    }
  };
  gapRoute("G2");
  gapRoute("G3");

  // Entity flows: out of the process, across the label zone, then one line up
  // (or down) into the entity's edge. Nested: the deeper the port, the further
  // from the process its line runs, so lines into one entity never cross.
  for (const side of ["L", "R"] as const) {
    let k = 0;
    for (const e of sheet.entities.filter((x) => x.side === side)) {
      const b = entBox(e.id);
      const top = place.get(e.id) === "top";
      const fl = [...(combOf.get(e.id) ?? [])].sort((p, q) => (top ? 1 : -1) * (portY.get(p)! - portY.get(q)!));
      if (!top && k) k += 0.5; // the second entity's lines sit between the first one's
      for (const f of fl) {
        const pb = procBox(f.proc);
        const a = { x: sideOf(f) === "L" ? pb.x : pb.x + pb.w, y: portY.get(f)! };
        const lx = side === "L" ? b.x + b.w - 16 - k * COMB : b.x + 16 + k * COMB;
        k++;
        const d = side === "L" ? -1 : 1;
        routes.push({
          flow: f,
          pts: [a, { x: lx, y: a.y }, { x: lx, y: top ? b.y + b.h : b.y }],
          label: { x: a.x + (d * LZ) / 2, y: a.y, w: textWidth(f.label) + 6 },
        });
      }
    }
  }

  // Channels above and below.
  for (const where of ["top", "bottom"] as const) {
    const list = where === "top" ? topFlows : botFlows;
    if (!list.length) continue;
    // Start points along the process edge, nearest the far side first.
    const startX = new Map<Flow, number>();
    for (const p of sheet.procs) {
      const mine = list.filter((f) => f.proc === p.num);
      const b = procBox(p.num);
      mine.forEach((f, i) => {
        const toRight = ent.get(f.other)!.side === "R";
        startX.set(f, toRight ? b.x + b.w - 18 - i * LANE : b.x + 18 + i * LANE);
      });
    }
    const build = (o: Flow[]) => {
      // Levels: index 0 nearest the boxes. Slots at the far end: higher level, further out.
      const edgeSlot = new Map<string, number>();
      const laneSlot = new Map<Side, number>();
      const byLevelDesc = o.map((f, i) => ({ f, i })).sort((a, b) => b.i - a.i);
      const tgt = new Map<Flow, Pt[]>();
      for (const { f } of byLevelDesc) {
        const e = ent.get(f.other)!;
        const b = entBox(e.id);
        if (entersEdge(f)) {
          const n = edgeSlot.get(e.id) ?? 0;
          edgeSlot.set(e.id, n + 1);
          const ex = e.side === "R" ? b.x + b.w - 16 - n * LANE : b.x + 16 + n * LANE;
          tgt.set(f, [{ x: ex, y: where === "top" ? b.y : b.y + b.h }]);
        } else {
          const n = laneSlot.get(e.side) ?? 0;
          laneSlot.set(e.side, n + 1);
          // Bottom-channel lanes sit inside the top-channel ones.
          const tops = topFlows.filter((g) => ent.get(g.other)!.side === e.side && !entersEdge(g)).length;
          const total = where === "top" ? farOuter(e.side) : farOuter(e.side) - tops;
          const ox = e.side === "R" ? xER + entW.R + 14 + (total - 1 - n) * LANE : xEL - 14 - (total - 1 - n) * LANE;
          const ey = where === "top" ? b.y + 10 + n * PORT : b.y + b.h - 10 - n * PORT;
          tgt.set(f, [{ x: ox, y: ey }, { x: e.side === "R" ? b.x + b.w : b.x, y: ey }]);
        }
      }
      return o.map((f, i) => {
        const b = procBox(f.proc);
        const sy = where === "top" ? b.y : b.y + b.h;
        const cy = where === "top" ? top0 - 18 - i * CH : bot0 + i * CH;
        const sx = startX.get(f)!;
        const t = tgt.get(f)!;
        return { f, pts: [{ x: sx, y: sy }, { x: sx, y: cy }, { x: t[0].x, y: cy }, ...t] };
      });
    };
    const others = routes.map((r) => ({ pts: r.pts }));
    const order = optimise([...list], build, others);
    for (const r of build(order)) {
      const toRight = r.pts[2].x > r.pts[1].x;
      const lx = r.pts[1].x + (toRight ? 1 : -1) * (textWidth(r.f.label) / 2 + 14);
      routes.push({ flow: r.f, pts: r.pts, label: { x: lx, y: r.pts[1].y, w: textWidth(r.f.label) + 6 } });
    }
  }

  // Process to the next process down the column: a short vertical line in
  // the gap between the two boxes, its name beside it.
  {
    const pairs = new Map<string, Flow[]>();
    for (const f of chainFlows) {
      const p = prc.get(f.proc);
      const q = prc.get(f.other);
      if (!p || !q) continue;
      const col = p.col === "B" ? colB : colA;
      const i = col.indexOf(p);
      const j = col.indexOf(q);
      if (q.col !== p.col || Math.abs(i - j) !== 1) {
        problems.push(`"${f.label}": ${p.num} and ${q.num} must be next to each other in one column`);
        continue;
      }
      const k = [p.num, q.num].sort().join("|");
      pairs.set(k, [...(pairs.get(k) ?? []), f]);
    }
    for (const list of pairs.values()) {
      list.forEach((f, n) => {
        const pb = procBox(f.proc);
        const qb = procBox(f.other);
        const upper = pb.y < qb.y ? pb : qb;
        const lower = pb.y < qb.y ? qb : pb;
        const x0 = upper.x + upper.w / 2 - (list.length - 1) * 50 + n * 100 - 30;
        const a = { x: x0, y: pb === upper ? upper.y + upper.h : lower.y };
        const b = { x: x0, y: pb === upper ? lower.y : upper.y + upper.h };
        const w = textWidth(f.label) + 6;
        routes.push({ flow: f, pts: [a, b], label: { x: x0 + 6 + w / 2, y: (upper.y + upper.h + lower.y) / 2, w } });
      });
    }
  }

  // ── Checks ───────────────────────────────────────────────────────
  const named: Array<[string, Box]> = [
    ...sheet.procs.map((p) => [`process ${p.num}`, procBox(p.num)] as [string, Box]),
    ...sheet.stores.map((s) => [`store ${s.id}`, storeBox(s.id)] as [string, Box]),
    ...sheet.entities.map((e) => [`entity ${e.name}`, entBox(e.id)] as [string, Box]),
  ];
  for (let i = 0; i < named.length; i++) {
    const [n, b] = named[i];
    if (b.x < 0 || b.y < 0 || b.x + b.w > width || b.y + b.h > height) problems.push(`${n} is off the sheet`);
    for (let j = i + 1; j < named.length; j++) if (boxOverlap(b, named[j][1], 4)) problems.push(`${n} overlaps ${named[j][0]}`);
  }
  for (const r of routes)
    for (let i = 0; i < r.pts.length - 1; i++)
      for (const [n, b] of named) if (through(r.pts[i], r.pts[i + 1], b)) problems.push(`"${r.flow.label}" (${r.flow.proc}) runs through ${n}`);
  let hops = 0;
  for (let i = 0; i < routes.length; i++)
    for (let j = i + 1; j < routes.length; j++) {
      hops += crossings(routes[i].pts, routes[j].pts);
      if (overlaps(routes[i].pts, routes[j].pts))
        problems.push(`"${routes[i].flow.label}" (${routes[i].flow.proc}) and "${routes[j].flow.label}" (${routes[j].flow.proc}) share a line`);
      if (tooClose(routes[i].pts, routes[j].pts))
        problems.push(`"${routes[i].flow.label}" (${routes[i].flow.proc}) and "${routes[j].flow.label}" (${routes[j].flow.proc}) run too close`);
    }
  const lab = (r: Routed): Box => ({ x: r.label.x - r.label.w / 2, y: r.label.y - 7, w: r.label.w, h: 14 });
  for (let i = 0; i < routes.length; i++) {
    const a = lab(routes[i]);
    for (const [n, b] of named) if (boxOverlap(a, b, 0)) problems.push(`label "${routes[i].flow.label}" sits on ${n}`);
    for (let j = 0; j < routes.length; j++) {
      if (i === j) continue;
      if (j > i && boxOverlap(a, lab(routes[j]), 0)) problems.push(`labels "${routes[i].flow.label}" and "${routes[j].flow.label}" overlap`);
      const p = routes[j].pts;
      for (let k = 0; k < p.length - 1; k++)
        if (touches(p[k], p[k + 1], a)) {
          problems.push(`label "${routes[i].flow.label}" (${routes[i].flow.proc}) sits on the line of "${routes[j].flow.label}" (${routes[j].flow.proc})`);
          break;
        }
    }
  }

  // ── SVG ──────────────────────────────────────────────────────────
  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(width)} ${Math.round(height)}" font-family="${FONT}">`,
    `<rect width="100%" height="100%" fill="#fff"/>`,
    `<defs><marker id="ah" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="#000"/></marker></defs>`,
  ];
  const verticals: Array<{ x: number; y0: number; y1: number; id: number }> = [];
  routes.forEach((r, id) => {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i];
      const b = r.pts[i + 1];
      if (a.x === b.x) verticals.push({ x: a.x, y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y), id });
    }
  });
  routes.forEach((r, id) => {
    let dd = `M${r.pts[0].x},${r.pts[0].y}`;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1];
      const b = r.pts[i];
      if (a.y === b.y && a.x !== b.x) {
        const dir = Math.sign(b.x - a.x);
        const xs = verticals
          .filter((v) => v.id !== id && v.y0 < a.y && v.y1 > a.y && (v.x - a.x) * dir > HOP && (b.x - v.x) * dir > HOP)
          .map((v) => v.x)
          .sort((p, q) => (p - q) * dir);
        for (const vx of xs) dd += ` L${vx - dir * HOP},${a.y} A${HOP},${HOP} 0 0 ${dir > 0 ? 1 : 0} ${vx + dir * HOP},${a.y}`;
      }
      dd += ` L${b.x},${b.y}`;
    }
    // Points run from the process outward; an "in" flow points back at the process.
    const marker = r.flow.dir === "out" ? `marker-end="url(#ah)"` : `marker-start="url(#ah)"`;
    out.push(`<path d="${dd}" fill="none" stroke="#000" stroke-width="1" ${marker}/>`);
  });
  for (const r of routes) {
    const { x: lx, y: ly, w } = r.label;
    out.push(
      `<rect x="${(lx - w / 2).toFixed(1)}" y="${ly - 6.5}" width="${w.toFixed(1)}" height="13" fill="#fff"/>`,
      `<text x="${lx.toFixed(1)}" y="${ly + 3.5}" font-size="${LABEL_PX}" font-weight="bold" text-anchor="middle">${esc(r.flow.label)}</text>`,
    );
  }
  for (const e of sheet.entities) {
    const b = entBox(e.id);
    const lines = wrap(e.name.toUpperCase(), 12, b.w - 16);
    out.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#fff" stroke="#000" stroke-width="1.4"/>`);
    lines.forEach((t, i) =>
      out.push(`<text x="${b.x + b.w / 2}" y="${b.y + b.h / 2 - ((lines.length - 1) * 15) / 2 + 4 + i * 15}" font-size="12" font-weight="bold" text-anchor="middle">${esc(t)}</text>`),
    );
  }
  for (const p of sheet.procs) {
    const b = procBox(p.num);
    const lines = procLines.get(p.num)!;
    out.push(
      `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10" fill="#fff" stroke="#000" stroke-width="1.4"/>`,
      `<line x1="${b.x}" y1="${b.y + PROC_HEAD}" x2="${b.x + b.w}" y2="${b.y + PROC_HEAD}" stroke="#000"/>`,
      `<text x="${b.x + b.w / 2}" y="${b.y + 13}" font-size="11" font-weight="bold" text-anchor="middle">${esc(p.num)}</text>`,
    );
    const cy = b.y + PROC_HEAD + (b.h - PROC_HEAD) / 2;
    lines.forEach((t, i) =>
      out.push(`<text x="${b.x + b.w / 2}" y="${cy - ((lines.length - 1) * 13) / 2 + 4 + i * 13}" font-size="11" font-weight="bold" text-anchor="middle">${esc(t)}</text>`),
    );
  }
  for (const s of sheet.stores) {
    const b = storeBox(s.id);
    const lines = wrap(s.name, 11, STORE_W - STORE_ID_W - 12, false);
    out.push(
      `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#fff" stroke="#000" stroke-width="1.4"/>`,
      `<line x1="${b.x + STORE_ID_W}" y1="${b.y}" x2="${b.x + STORE_ID_W}" y2="${b.y + b.h}" stroke="#000"/>`,
      `<text x="${b.x + STORE_ID_W / 2}" y="${b.y + b.h / 2 + 4}" font-size="11" font-weight="bold" text-anchor="middle">${esc(s.id)}</text>`,
    );
    lines.forEach((t, i) =>
      out.push(`<text x="${b.x + STORE_ID_W + (b.w - STORE_ID_W) / 2}" y="${b.y + b.h / 2 - ((lines.length - 1) * 13) / 2 + 4 + i * 13}" font-size="11" text-anchor="middle">${esc(t)}</text>`),
    );
  }
  out.push(`</svg>`);
  return { width: Math.round(width), height: Math.round(height), svg: out.join("\n"), problems, hops, routes };
}

// ── Context diagram ──────────────────────────────────────────────────
/**
 * The context diagram laid out like the team's own (paper p. 64): the
 * first left entity at the top left, its flows dropping out of its bottom
 * edge, across, and down into the top of process 0.0; the first right
 * entity at the top right, its flows down and across into the right side;
 * the second right entity at the bottom right, its flows up, across and
 * up into the bottom. Every set is nested, so no line crosses another, and
 * each name sits in the clear stretch between the boxes.
 */
export function layoutContext(sheet: Sheet): Layout {
  const problems: string[] = [];
  const P = sheet.procs[0];
  const CPX = 9; // spacing of lines along an edge
  const ROW = 16; // spacing of the horizontal runs
  const GG = 6; // extra space between the flows of two level-1 processes
  const left = sheet.entities.filter((e) => e.side === "L");
  const right = sheet.entities.filter((e) => e.side === "R");
  if (left.length !== 1 || right.length !== 2) problems.push("context layout expects one left and two right entities");
  const [eC, eA, eS] = [left[0], right[0], right[1]];
  const fl = (e: Entity) => sheet.flows.filter((f) => f.other === e.id);
  const fC = fl(eC), fA = fl(eA), fS = fl(eS);
  const rows = (list: Flow[], y0: number) => {
    const ys: number[] = [];
    let y = y0;
    list.forEach((f, i) => {
      if (i && f.group !== list[i - 1].group) y += GG;
      ys.push(y);
      y += ROW;
    });
    return ys;
  };
  const maxLabel = (list: Flow[]) => Math.max(60, ...list.map((f) => textWidth(f.label)));
  const nameW = (e: Entity) => textWidth(e.name.toUpperCase(), 12, true) + 40;

  // Horizontal
  const wC = Math.ceil(Math.max(ENT_MIN_W, nameW(eC), fC.length * CPX + 32));
  const wP = Math.ceil(Math.max(220, fC.length * CPX + 30, fS.length * CPX + 30));
  const wR = Math.ceil(Math.max(ENT_MIN_W, nameW(eA), nameW(eS), fA.length * CPX + 32, fS.length * CPX + 32 + CPX / 2));
  const xC = MARGIN;
  const xP = xC + wC + maxLabel(fC) + 48;
  const xR = xP + wP + Math.max(maxLabel(fA), maxLabel(fS)) + 48;
  const width = xR + wR + MARGIN;

  // Vertical
  const yTop = MARGIN;
  const yC = rows(fC, yTop + ENT_H + 22);
  const lines = wrap(P.name, 10.5, wP - 28);
  const yP = (yC.length ? yC[yC.length - 1] : yTop + ENT_H) + 24;
  const yA = rows(fA, yP + PROC_HEAD + 16);
  const hP = Math.ceil(Math.max(PROC_HEAD + lines.length * 14 + 30, (yA.length ? yA[yA.length - 1] - yP : 0) + 18));
  const yS = rows(fS, yP + hP + 24);
  const ySbox = (yS.length ? yS[yS.length - 1] : yP + hP) + 24;
  const height = ySbox + ENT_H + MARGIN;

  const boxC: Box = { x: xC, y: yTop, w: wC, h: ENT_H };
  const boxA: Box = { x: xR, y: yTop, w: wR, h: ENT_H };
  const boxS: Box = { x: xR, y: ySbox, w: wR, h: ENT_H };
  const boxP: Box = { x: xP, y: yP, w: wP, h: hP };
  if (yA.length && yA[yA.length - 1] > yP + hP - 8) problems.push("process 0.0 too short for its right-side flows");

  // Routes run from the process outward, like layoutSheet's.
  const routes: Routed[] = [];
  const lx1 = (xC + wC + xP) / 2;
  const lx2 = (xP + wP + xR) / 2;
  fC.forEach((f, i) => {
    const xc = xC + wC - 16 - i * CPX;
    const xp = xP + wP - 15 - i * CPX;
    routes.push({ flow: f, pts: [{ x: xp, y: yP }, { x: xp, y: yC[i] }, { x: xc, y: yC[i] }, { x: xc, y: yTop + ENT_H }], label: { x: lx1, y: yC[i], w: textWidth(f.label) + 6 } });
  });
  fA.forEach((f, i) => {
    const xa = xR + 16 + i * CPX;
    routes.push({ flow: f, pts: [{ x: xP + wP, y: yA[i] }, { x: xa, y: yA[i] }, { x: xa, y: yTop + ENT_H }], label: { x: lx2, y: yA[i], w: textWidth(f.label) + 6 } });
  });
  fS.forEach((f, i) => {
    const xp = xP + wP - 15 - i * CPX;
    const xs = xR + wR - 16 - CPX / 2 - i * CPX;
    routes.push({ flow: f, pts: [{ x: xp, y: yP + hP }, { x: xp, y: yS[i] }, { x: xs, y: yS[i] }, { x: xs, y: ySbox }], label: { x: lx2, y: yS[i], w: textWidth(f.label) + 6 } });
  });

  // Checks, as for the other sheets.
  const named: Array<[string, Box]> = [[`process ${P.num}`, boxP], [`entity ${eC.name}`, boxC], [`entity ${eA.name}`, boxA], [`entity ${eS.name}`, boxS]];
  for (let i = 0; i < named.length; i++)
    for (let j = i + 1; j < named.length; j++) if (boxOverlap(named[i][1], named[j][1], 4)) problems.push(`${named[i][0]} overlaps ${named[j][0]}`);
  for (const r of routes)
    for (let i = 0; i < r.pts.length - 1; i++)
      for (const [n, b] of named) if (through(r.pts[i], r.pts[i + 1], b)) problems.push(`"${r.flow.label}" runs through ${n}`);
  let hops = 0;
  for (let i = 0; i < routes.length; i++)
    for (let j = i + 1; j < routes.length; j++) {
      hops += crossings(routes[i].pts, routes[j].pts);
      if (overlaps(routes[i].pts, routes[j].pts)) problems.push(`"${routes[i].flow.label}" and "${routes[j].flow.label}" share a line`);
      if (tooClose(routes[i].pts, routes[j].pts)) problems.push(`"${routes[i].flow.label}" and "${routes[j].flow.label}" run too close`);
    }
  const lab = (r: Routed): Box => ({ x: r.label.x - r.label.w / 2, y: r.label.y - 7, w: r.label.w, h: 14 });
  for (let i = 0; i < routes.length; i++) {
    const a = lab(routes[i]);
    for (const [n, b] of named) if (boxOverlap(a, b, 0)) problems.push(`label "${routes[i].flow.label}" sits on ${n}`);
    for (let j = 0; j < routes.length; j++) {
      if (i === j) continue;
      if (j > i && boxOverlap(a, lab(routes[j]), 0)) problems.push(`labels "${routes[i].flow.label}" and "${routes[j].flow.label}" overlap`);
      const p = routes[j].pts;
      for (let k = 0; k < p.length - 1; k++)
        if (touches(p[k], p[k + 1], a)) {
          problems.push(`label "${routes[i].flow.label}" sits on the line of "${routes[j].flow.label}"`);
          break;
        }
    }
  }
  if (hops) problems.push(`${hops} lines cross`);

  // SVG
  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(width)} ${Math.round(height)}" font-family="${FONT}">`,
    `<rect width="100%" height="100%" fill="#fff"/>`,
    `<defs><marker id="ah" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="#000"/></marker></defs>`,
  ];
  for (const r of routes) {
    const d = r.pts.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
    const marker = r.flow.dir === "out" ? `marker-end="url(#ah)"` : `marker-start="url(#ah)"`;
    out.push(`<path d="${d}" fill="none" stroke="#000" stroke-width="1" ${marker}/>`);
  }
  for (const r of routes) {
    const { x: lx, y: ly, w } = r.label;
    out.push(
      `<rect x="${(lx - w / 2).toFixed(1)}" y="${ly - 6.5}" width="${w.toFixed(1)}" height="13" fill="#fff"/>`,
      `<text x="${lx.toFixed(1)}" y="${ly + 3.5}" font-size="${LABEL_PX}" font-weight="bold" text-anchor="middle">${esc(r.flow.label)}</text>`,
    );
  }
  for (const [e, b] of [[eC, boxC], [eA, boxA], [eS, boxS]] as Array<[Entity, Box]>)
    out.push(
      `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#fff" stroke="#000" stroke-width="1.4"/>`,
      `<text x="${b.x + b.w / 2}" y="${b.y + b.h / 2 + 4}" font-size="12" font-weight="bold" text-anchor="middle">${esc(e.name.toUpperCase())}</text>`,
    );
  out.push(
    `<rect x="${boxP.x}" y="${boxP.y}" width="${boxP.w}" height="${boxP.h}" rx="10" fill="#fff" stroke="#000" stroke-width="1.4"/>`,
    `<line x1="${boxP.x}" y1="${boxP.y + PROC_HEAD}" x2="${boxP.x + boxP.w}" y2="${boxP.y + PROC_HEAD}" stroke="#000"/>`,
    `<text x="${boxP.x + boxP.w / 2}" y="${boxP.y + 13}" font-size="11" font-weight="bold" text-anchor="middle">${esc(P.num)}</text>`,
  );
  const cy = boxP.y + PROC_HEAD + (boxP.h - PROC_HEAD) / 2;
  lines.forEach((t, i) =>
    out.push(`<text x="${boxP.x + boxP.w / 2}" y="${cy - ((lines.length - 1) * 14) / 2 + 4 + i * 14}" font-size="10.5" font-weight="bold" text-anchor="middle">${esc(t)}</text>`),
  );
  out.push(`</svg>`);
  return { width: Math.round(width), height: Math.round(height), svg: out.join("\n"), problems, hops, routes };
}

// ── Geometry ─────────────────────────────────────────────────────────
function boxOverlap(a: Box, b: Box, pad: number) {
  return a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;
}
function through(a: Pt, b: Pt, r: Box) {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  return x1 > r.x + 1 && x0 < r.x + r.w - 1 && y1 > r.y + 1 && y0 < r.y + r.h - 1;
}
function touches(a: Pt, b: Pt, r: Box) {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  return x1 >= r.x && x0 <= r.x + r.w && y1 >= r.y && y0 <= r.y + r.h;
}
export function crossings(p: Pt[], q: Pt[]): number {
  let n = 0;
  for (let i = 0; i < p.length - 1; i++)
    for (let j = 0; j < q.length - 1; j++) {
      const a0 = p[i], a1 = p[i + 1], b0 = q[j], b1 = q[j + 1];
      const aH = a0.y === a1.y, bH = b0.y === b1.y;
      if (aH === bH) continue;
      const [h0, h1, v0, v1] = aH ? [a0, a1, b0, b1] : [b0, b1, a0, a1];
      if (v0.x > Math.min(h0.x, h1.x) && v0.x < Math.max(h0.x, h1.x) && h0.y > Math.min(v0.y, v1.y) && h0.y < Math.max(v0.y, v1.y)) n++;
    }
  return n;
}
function overlaps(p: Pt[], q: Pt[]) {
  return pairs(p, q, 1);
}
/** Parallel runs closer than 4px, which print as one thick line. */
function tooClose(p: Pt[], q: Pt[]) {
  return pairs(p, q, 4, true);
}
function pairs(p: Pt[], q: Pt[], gap: number, near = false) {
  for (let i = 0; i < p.length - 1; i++)
    for (let j = 0; j < q.length - 1; j++) {
      const a0 = p[i], a1 = p[i + 1], b0 = q[j], b1 = q[j + 1];
      for (const horiz of [true, false]) {
        const ka = horiz ? "y" : "x", kb = horiz ? "x" : "y";
        if (a0[ka] !== a1[ka] || b0[ka] !== b1[ka]) continue;
        const dist = Math.abs(a0[ka] - b0[ka]);
        if (near ? dist === 0 || dist >= gap : dist !== 0) continue;
        const lo = Math.max(Math.min(a0[kb], a1[kb]), Math.min(b0[kb], b1[kb]));
        const hi = Math.min(Math.max(a0[kb], a1[kb]), Math.max(b0[kb], b1[kb]));
        if (hi - lo > (near ? 2 : gap)) return true;
      }
    }
  return false;
}
