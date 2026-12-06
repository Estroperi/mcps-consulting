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
};
export type Sheet = {
  entities: Entity[];
  stores: Store[];
  procs: Proc[];
  flows: Flow[];
};

const FONT = "Arial, Helvetica, sans-serif";
const LABEL_PX = 10;
const PORT = 16;
const PAD = 12;
const PROC_W = 196;
const PROC_HEAD = 18;
const ENT_W = 132;
const STORE_W = 176;
const STORE_ID_W = 36;
const LANE = 10;
const CH = 16; // channel levels (a label fits between two)
const GAP_V = 34;
const MARGIN = 28;
const HOP = 4;

export function textWidth(s: string, px = LABEL_PX, bold = false): number {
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

  // ── Phase 1: vertical ────────────────────────────────────────────
  const top0 = MARGIN + (topFlows.length ? topFlows.length * CH + 26 : 0);
  const boxY = new Map<string, { y: number; h: number }>();
  const portY = new Map<Flow, number>();
  const procLines = new Map<string, string[]>();
  const sideLists = new Map<string, Record<"L" | "R" | "T" | "B", Flow[]>>();
  const stack = (col: Proc[]) => {
    let y = top0;
    for (const p of col) {
      const lines = wrap(p.name.toUpperCase(), 11, PROC_W - 22);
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
  let bottom = Math.max(stack(colA), colB.length ? stack(colB) : top0);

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
      const c = ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : top0;
      return { id: s.id, h, y: c - h / 2 };
    });
    for (let i = 0; i < want.length; i++)
      want[i].y = Math.max(want[i].y, i ? want[i - 1].y + want[i - 1].h + 24 : top0);
    for (let i = want.length - 1; i >= 0; i--) {
      const maxY = i === want.length - 1 ? Math.max(bottom - want[i].h, want[i].y) : want[i + 1].y - 24 - want[i].h;
      if (want[i].y > maxY) want[i].y = Math.max(top0, maxY);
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

  // Entities: each stretched to cover the flows that reach it from its own side.
  const entY = new Map<string, { y: number; h: number }>();
  const entPortY = new Map<Flow, number>();
  for (const side of ["L", "R"] as const) {
    const list = sheet.entities.filter((e) => e.side === side);
    const ranges = list.map((e) => {
      const ys = sheet.flows.filter((f) => f.other === e.id && kindOf(f) === "own").map((f) => portY.get(f)!);
      const minH = wrap(e.name.toUpperCase(), 12, ENT_W - 16).length * 15 + 28;
      let a = ys.length ? Math.min(...ys) - PAD : top0;
      let b = ys.length ? Math.max(...ys) + PAD : top0 + minH;
      if (b - a < minH) {
        const c = (a + b) / 2;
        a = c - minH / 2;
        b = c + minH / 2;
      }
      return { e, a, b, minH, free: ys.length === 0 };
    });
    // An entity reached only through the channels stacks under the one above it.
    ranges.forEach((r, i) => {
      if (!r.free) return;
      r.a = i ? ranges[i - 1].b + 40 : top0;
      r.b = r.a + Math.max(r.minH, 70);
    });
    for (let i = 1; i < ranges.length; i++) {
      const p = ranges[i - 1];
      const q = ranges[i];
      if (q.a < p.b + 8) {
        const split = Math.max(p.a + p.minH + 8, Math.min((p.b + q.a) / 2, q.b - q.minH - 8));
        p.b = split - 8;
        q.a = split + 8;
      }
    }
    for (const r of ranges) {
      entY.set(r.e.id, { y: Math.round(Math.max(r.a, top0 - 8)), h: Math.round(r.b - Math.max(r.a, top0 - 8)) });
      // Ports: level with the flow where the box allows it, else stacked at the near end.
      const box = entY.get(r.e.id)!;
      const fl = sheet.flows.filter((f) => f.other === r.e.id && kindOf(f) === "own").sort((a, b) => portY.get(a)! - portY.get(b)!);
      const used: number[] = [];
      const free = (y: number) => used.every((u) => Math.abs(u - y) >= PORT - 2);
      const lo = box.y + 8;
      const hi = box.y + box.h - 8;
      for (const f of fl) {
        const y = portY.get(f)!;
        if (y >= lo && y <= hi && free(y)) {
          entPortY.set(f, y);
          used.push(y);
        }
      }
      for (const f of fl) {
        if (entPortY.has(f)) continue;
        const y = portY.get(f)!;
        let c = Math.round((Math.min(Math.max(y, lo), hi) - PORT / 2) / PORT) * PORT + PORT / 2;
        const step = y < lo ? PORT : -PORT;
        for (let k = 0; k < 60 && !free(c); k++) c += step;
        entPortY.set(f, Math.round(c));
        used.push(c);
      }
    }
  }
  bottom = Math.max(bottom, ...[...entY.values()].map((b) => b.y + b.h));
  const bot0 = bottom + 26;
  const height = bot0 + (botFlows.length ? botFlows.length * CH + 10 : 0) + MARGIN;

  // ── Phase 2: horizontal ──────────────────────────────────────────
  const straight = (f: Flow) => kindOf(f) === "own" && entPortY.get(f) === portY.get(f);
  const gapFlows = (gap: "G1" | "G2" | "G3" | "G4") =>
    sheet.flows.filter((f) => {
      const k = kindOf(f);
      const p = prc.get(f.proc)!;
      if (gap === "G1") return k === "own" && sideOf(f) === "L";
      if (gap === "G4") return k === "own" && sideOf(f) === "R";
      if (gap === "G2") return k === "store" && p.col !== "B";
      return k === "store" && p.col === "B";
    });
  const lanes = (gap: "G1" | "G2" | "G3" | "G4") =>
    gapFlows(gap).filter((f) => !(kindOf(f) === "own" && straight(f))).length;
  const farOuter = (side: Side) =>
    [...topFlows, ...botFlows].filter((f) => ent.get(f.other)!.side === side && !entersEdge(f)).length;
  // A channel flow enters its entity's top (bottom) edge when the entity is the
  // topmost (bottommost) on its side; otherwise it comes down an outer lane.
  function entersEdge(f: Flow): boolean {
    const e = ent.get(f.other)!;
    const mine = entY.get(e.id)!;
    const others = sheet.entities.filter((x) => x.side === e.side && x.id !== e.id).map((x) => entY.get(x.id)!);
    return kindOf(f) === "top" ? others.every((o) => o.y > mine.y) : others.every((o) => o.y < mine.y);
  }
  const hasLeft = sheet.entities.some((e) => e.side === "L");
  const hasRight = sheet.entities.some((e) => e.side === "R");
  let x = MARGIN + farOuter("L") * LANE + (farOuter("L") ? 14 : 0);
  const xEL = x;
  if (hasLeft) x += ENT_W + 16 + lanes("G1") * LANE + LZ;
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
  const xER = hasRight ? x + LZ + lanes("G4") * LANE + 16 : x;
  x = hasRight ? xER + ENT_W : x;
  const width = x + farOuter("R") * LANE + (farOuter("R") ? 14 : 0) + MARGIN;

  const procBox = (num: string): Box => {
    const p = prc.get(num)!;
    const v = boxY.get(num)!;
    return { x: p.col === "B" ? xB : xA, y: v.y, w: PROC_W, h: v.h };
  };
  const entBox = (id: string): Box => {
    const e = ent.get(id)!;
    const v = entY.get(id)!;
    return { x: e.side === "L" ? xEL : xER, y: v.y, w: ENT_W, h: v.h };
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

  const gapRoute = (gap: "G1" | "G2" | "G3" | "G4") => {
    const list = gapFlows(gap);
    if (!list.length) return;
    // From the process side toward the far side.
    const src = (f: Flow): Pt => {
      const b = procBox(f.proc);
      const s = sideOf(f);
      return { x: s === "L" ? b.x : b.x + b.w, y: portY.get(f)! };
    };
    const dst = (f: Flow): Pt => {
      if (sto.has(f.other)) {
        const b = storeBox(f.other);
        return { x: gap === "G2" ? b.x : b.x + b.w, y: storePortY.get(f)! };
      }
      const b = entBox(f.other);
      return { x: gap === "G1" ? b.x + b.w : b.x, y: entPortY.get(f)! };
    };
    const d = gap === "G1" || gap === "G3" ? -1 : 1; // direction from process toward far side
    const fixed = list.filter((f) => kindOf(f) === "own" && straight(f)).map((f) => ({ f, pts: [src(f), dst(f)] }));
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
  gapRoute("G1");
  gapRoute("G2");
  gapRoute("G3");
  gapRoute("G4");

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
          const ox = e.side === "R" ? xER + ENT_W + 14 + (total - 1 - n) * LANE : xEL - 14 - (total - 1 - n) * LANE;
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
      `<text x="${lx.toFixed(1)}" y="${ly + 3.5}" font-size="${LABEL_PX}" text-anchor="middle">${esc(r.flow.label)}</text>`,
    );
  }
  for (const e of sheet.entities) {
    const b = entBox(e.id);
    const lines = wrap(e.name.toUpperCase(), 12, ENT_W - 16);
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
