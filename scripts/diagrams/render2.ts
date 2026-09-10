/**
 * Emit the level-2 DFDs as SVG from the model, and check the geometry.
 *
 *   npx tsx scripts/diagrams/render2.ts
 *
 * Same rules as level 1: black on white, Arial, no fills, because these
 * are going into a Word document and have to survive being pasted and
 * printed in greyscale.
 *
 * Layout is Gane and Sarson read left to right — entities on the left,
 * sub-processes down the middle, data stores on the right — with one
 * addition level 1 does not need: flows between sub-processes of the
 * same parent. Those run down the middle when the two boxes are
 * neighbours, and through a routing channel in the left gutter when they
 * are not. The gutter is measured from the widest label on the sheet
 * rather than guessed at, so a channel can never be drawn through text.
 */

import fs from "node:fs";
import path from "node:path";
import { ENTITIES, STORES, PROCESSES, type Flow } from "./model";
import { LEVEL2, type Level2, type Sub } from "./level2";

/* ─── Metrics ────────────────────────────────────────────────────────── */

const M = {
  font: "Arial, Helvetica, sans-serif",
  labelSize: 9,
  boxSize: 10,
  numSize: 9,

  pad: 24,
  flowGap: 15,
  bandMin: 76,
  /** Room for the internal arrow and its label between two bands. */
  bandGap: 40,

  entityW: 128,
  entityH: 38,
  entityLane0: 170,
  laneStep: 24,

  /** Left edge of the first routing channel, past the last entity lane. */
  routeGap: 18,
  routeStep: 16,

  procW: 250,
  procH: 50,

  storeLaneGap: 150,
  storeW: 200,
  storeH: 32,
  storeTab: 24,

  /** Horizontal offset of a routed arrow from the box centre. */
  routeTap: 62,

  arrow: 6,
};

const textW = (s: string, size = M.labelSize) => s.length * size * 0.58;

/* ─── SVG primitives ─────────────────────────────────────────────────── */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function rect(x: number, y: number, w: number, h: number, rx = 0) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="#fff" stroke="#000" stroke-width="1"/>`;
}

function text(
  x: number,
  y: number,
  s: string,
  opts: { size?: number; anchor?: string; weight?: string } = {},
) {
  const { size = M.labelSize, anchor = "start", weight = "normal" } = opts;
  return `<text x="${x}" y="${y}" font-family="${M.font}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="#000">${esc(s)}</text>`;
}

function wrap(s: string, width: number, size: number): string[] {
  const per = size * 0.58;
  const max = Math.max(6, Math.floor(width / per));
  const out: string[] = [];
  let line = "";
  for (const word of s.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

function centred(
  cx: number,
  cy: number,
  s: string,
  width: number,
  size: number,
  weight = "normal",
) {
  const lines = wrap(s, width, size);
  const lead = size + 2.5;
  const top = cy - ((lines.length - 1) * lead) / 2;
  return lines
    .map((l, i) =>
      text(cx, top + i * lead + size / 3, l, { size, anchor: "middle", weight }),
    )
    .join("");
}

function harrow(xFrom: number, xTo: number, y: number) {
  const dir = xTo > xFrom ? 1 : -1;
  const head =
    `<path d="M ${xTo} ${y} L ${xTo - dir * M.arrow} ${y - 3} ` +
    `L ${xTo - dir * M.arrow} ${y + 3} Z" fill="#000"/>`;
  return `<line x1="${xFrom}" y1="${y}" x2="${xTo}" y2="${y}" stroke="#000" stroke-width="1"/>${head}`;
}

function varrow(x: number, yFrom: number, yTo: number) {
  const dir = yTo > yFrom ? 1 : -1;
  const head =
    `<path d="M ${x} ${yTo} L ${x - 3} ${yTo - dir * M.arrow} ` +
    `L ${x + 3} ${yTo - dir * M.arrow} Z" fill="#000"/>`;
  return `<line x1="${x}" y1="${yFrom}" x2="${x}" y2="${yTo}" stroke="#000" stroke-width="1"/>${head}`;
}

function line(x1: number, y1: number, x2: number, y2: number) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="1"/>`;
}

/** Spread a column of boxes without overlap, keeping declared order. */
function spread(
  ideals: number[],
  size: number,
  gap: number,
  min: number,
  max: number,
): number[] {
  const pos = [...ideals];
  const step = size + gap;
  for (let i = 1; i < pos.length; i++) pos[i] = Math.max(pos[i], pos[i - 1] + step);
  for (let i = pos.length - 2; i >= 0; i--) pos[i] = Math.min(pos[i], pos[i + 1] - step);

  const needed = (pos.length - 1) * step;
  if (max - min < needed) {
    if (pos.length === 1) return [(min + max) / 2];
    return pos.map((_, i) => min + (i * (max - min)) / (pos.length - 1));
  }
  const lo = min + size / 2;
  const hi = max - size / 2;
  const shift = Math.max(0, lo - pos[0]) - Math.max(0, pos[pos.length - 1] - hi);
  return pos.map((p) => p + shift);
}

/* ─── Layout ─────────────────────────────────────────────────────────── */

type Band = {
  sub: Sub;
  y: number;
  h: number;
  /** Top and bottom of the box itself, not the band. */
  boxTop: number;
  boxBottom: number;
  left: Array<Flow & { y: number }>;
  right: Array<Flow & { y: number }>;
};

type Geo = {
  bands: Band[];
  entities: string[];
  stores: string[];
  /** Internal flows that cannot be drawn as a straight neighbour link. */
  routes: Array<{ from: number; to: number; label: string; channel: number }>;
  entityLane: (id: string) => number;
  storeLane: (id: string) => number;
  routeX: (channel: number) => number;
  procX: number;
  procR: number;
  storeX: number;
  width: number;
  height: number;
};

function lanes(centre: number, n: number): number[] {
  const span = (n - 1) * M.flowGap;
  return Array.from({ length: n }, (_, i) => centre - span / 2 + i * M.flowGap);
}

function geometry(d: Level2): Geo {
  const idx = new Map(d.subs.map((s, i) => [s.num, i]));

  // Which entities and stores this sheet actually touches, in the order
  // the master lists declare them so the reader finds them where they
  // were on every other sheet.
  const usedE: string[] = ENTITIES.map((e) => e.id).filter((id) =>
    d.subs.some((s) => (s.left ?? []).some((f) => f.with === id)),
  );
  const usedS = STORES.map((s) => s.id).filter((id) =>
    d.subs.some((s) => (s.right ?? []).some((f) => f.with === id)),
  );

  // Anything that is not a link to the immediately following box gets a
  // routing channel of its own in the gutter.
  const routes: Geo["routes"] = [];
  d.subs.forEach((s, i) => {
    for (const link of s.down ?? []) {
      const j = idx.get(link.to);
      if (j === undefined || j === i + 1) continue;
      routes.push({ from: i, to: j, label: link.label, channel: routes.length });
    }
  });

  const laneEnd =
    M.entityLane0 + Math.max(0, usedE.length - 1) * M.laneStep;
  const routeSpan = routes.length
    ? M.routeGap + (routes.length - 1) * M.routeStep + M.routeGap
    : 0;
  const routeBase = laneEnd + M.routeGap;

  const widestLeft = Math.max(
    0,
    ...d.subs.flatMap((s) => (s.left ?? []).map((f) => textW(f.label))),
  );
  const procX = laneEnd + routeSpan + widestLeft + 34;
  const procR = procX + M.procW;

  const widestRight = Math.max(
    0,
    ...d.subs.flatMap((s) => (s.right ?? []).map((f) => textW(f.label))),
  );
  const storeLane0 = procR + Math.max(M.storeLaneGap, widestRight + 30);
  const storeX =
    storeLane0 + Math.max(0, usedS.length - 1) * M.laneStep + 34;

  const entityLane = (id: string) =>
    M.entityLane0 + usedE.indexOf(id) * M.laneStep;
  const storeLane = (id: string) => storeLane0 + usedS.indexOf(id) * M.laneStep;
  const routeX = (c: number) => routeBase + c * M.routeStep;

  // Bands down the page.
  let y = M.pad;
  const bands: Band[] = [];
  for (const sub of d.subs) {
    const n = Math.max((sub.left ?? []).length, (sub.right ?? []).length);
    const h = Math.max(M.bandMin, n * M.flowGap + 30);
    const centre = y + h / 2;
    const ly = lanes(centre, (sub.left ?? []).length);
    const ry = lanes(centre, (sub.right ?? []).length);
    bands.push({
      sub,
      y,
      h,
      boxTop: centre - M.procH / 2,
      boxBottom: centre + M.procH / 2,
      left: (sub.left ?? []).map((f, i) => ({ ...f, y: ly[i] })),
      right: (sub.right ?? []).map((f, i) => ({ ...f, y: ry[i] })),
    });
    y += h + M.bandGap;
  }

  const height = y - M.bandGap + M.pad;
  const width = storeX + M.storeW + M.pad;
  return {
    bands,
    entities: usedE,
    stores: usedS,
    routes,
    entityLane,
    storeLane,
    routeX,
    procX,
    procR,
    storeX,
    width,
    height,
  };
}

/* ─── Draw ───────────────────────────────────────────────────────────── */

function draw(d: Level2): { svg: string; width: number; height: number } {
  const g = geometry(d);
  const parts: string[] = [];
  const idx = new Map(d.subs.map((s, i) => [s.num, i]));

  const extent = new Map<string, { min: number; max: number }>();
  const note = (id: string, y: number) => {
    const e = extent.get(id) ?? { min: y, max: y };
    extent.set(id, { min: Math.min(e.min, y), max: Math.max(e.max, y) });
  };
  for (const b of g.bands) {
    for (const f of b.left) note(f.with, f.y);
    for (const f of b.right) note(f.with, f.y);
  }

  const top = M.pad;
  const bottom = g.height - M.pad;

  // Entities.
  const eY = spread(
    g.entities.map((id) => {
      const e = extent.get(id)!;
      return (e.min + e.max) / 2;
    }),
    M.entityH,
    40,
    top,
    bottom,
  );
  g.entities.forEach((id, i) => {
    const e = extent.get(id)!;
    const cy = eY[i];
    const name = ENTITIES.find((x) => x.id === id)!.name;
    parts.push(rect(M.pad, cy - M.entityH / 2, M.entityW, M.entityH));
    parts.push(centred(M.pad + M.entityW / 2, cy, name, M.entityW - 10, M.boxSize, "bold"));
    parts.push(line(M.pad + M.entityW, cy, g.entityLane(id), cy));
    parts.push(
      line(g.entityLane(id), Math.min(e.min, cy), g.entityLane(id), Math.max(e.max, cy)),
    );
  });

  // Stores.
  const sY = spread(
    g.stores.map((id) => {
      const e = extent.get(id)!;
      return (e.min + e.max) / 2;
    }),
    M.storeH,
    34,
    top,
    bottom,
  );
  g.stores.forEach((id, i) => {
    const e = extent.get(id)!;
    const cy = sY[i];
    const name = STORES.find((x) => x.id === id)!.name;
    const y = cy - M.storeH / 2;
    parts.push(rect(g.storeX, y, M.storeW, M.storeH));
    parts.push(line(g.storeX + M.storeTab, y, g.storeX + M.storeTab, y + M.storeH));
    parts.push(text(g.storeX + M.storeTab / 2, cy + 3.5, id, { size: M.boxSize, anchor: "middle", weight: "bold" }));
    parts.push(centred(
      g.storeX + M.storeTab + (M.storeW - M.storeTab) / 2,
      cy,
      name,
      M.storeW - M.storeTab - 10,
      M.boxSize,
    ));
    parts.push(line(g.storeLane(id), cy, g.storeX, cy));
    parts.push(
      line(g.storeLane(id), Math.min(e.min, cy), g.storeLane(id), Math.max(e.max, cy)),
    );
  });

  // Sub-processes and their boundary flows.
  for (const b of g.bands) {
    parts.push(rect(g.procX, b.boxTop, M.procW, M.procH, 7));
    parts.push(line(g.procX, b.boxTop + 15, g.procR, b.boxTop + 15));
    parts.push(text(g.procX + M.procW / 2, b.boxTop + 11, b.sub.num, { size: M.numSize, anchor: "middle" }));
    parts.push(centred(
      g.procX + M.procW / 2,
      b.boxTop + 15 + (M.procH - 15) / 2,
      b.sub.name,
      M.procW - 14,
      M.boxSize,
      "bold",
    ));

    for (const f of b.left) {
      const lane = g.entityLane(f.with);
      parts.push(f.dir === "in" ? harrow(lane, g.procX, f.y) : harrow(g.procX, lane, f.y));
      parts.push(text(g.procX - 9, f.y - 3, f.label, { anchor: "end" }));
    }
    for (const f of b.right) {
      const lane = g.storeLane(f.with);
      parts.push(f.dir === "in" ? harrow(lane, g.procR, f.y) : harrow(g.procR, lane, f.y));
      parts.push(text(g.procR + 9, f.y - 3, f.label));
    }
  }

  // Neighbour links: straight down the centre, label beside the line.
  const cx = g.procX + M.procW / 2;
  d.subs.forEach((s, i) => {
    for (const link of s.down ?? []) {
      const j = idx.get(link.to);
      if (j !== i + 1) continue;
      const from = g.bands[i].boxBottom;
      const to = g.bands[j].boxTop;
      parts.push(varrow(cx, from, to));
      parts.push(text(cx + 7, (from + to) / 2 + 3, link.label));
    }
  });

  // Everything else goes round through the gutter: down out of the
  // source, left into its own channel, down past whatever sits between
  // the two boxes, then back in at the target's top edge.
  for (const r of g.routes) {
    const src = g.bands[r.from];
    const dst = g.bands[r.to];
    const tap = cx - M.routeTap;
    const x = g.routeX(r.channel);
    const yOut = src.boxBottom + 14;
    const yIn = dst.boxTop - 16;

    parts.push(line(tap, src.boxBottom, tap, yOut));
    parts.push(line(tap, yOut, x, yOut));
    parts.push(line(x, yOut, x, yIn));
    parts.push(line(x, yIn, tap, yIn));
    parts.push(varrow(tap, yIn, dst.boxTop));
    parts.push(text(tap + 7, yOut - 4, r.label));
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${g.width}" height="${g.height}" ` +
    `viewBox="0 0 ${g.width} ${g.height}">` +
    `<rect width="${g.width}" height="${g.height}" fill="#fff"/>` +
    parts.join("") +
    `</svg>`;

  return { svg, width: g.width, height: g.height };
}

/* ─── Checks ─────────────────────────────────────────────────────────── */

/**
 * A diagram that renders is not the same as a diagram that is correct.
 *
 * Two families of check. The geometry ones are the same as level 1's and
 * exist because the first level-1 render silently lost a box behind
 * another one. The balancing ones are specific to level 2 and are the
 * reason this file has a model at all: a flow that crosses a
 * sub-process's boundary must cross the parent's boundary too, in the
 * same direction, or the two levels are describing different systems.
 */
function check(d: Level2): { errors: string[]; unbalanced: string[] } {
  const errors: string[] = [];
  const unbalanced: string[] = [];
  const p = PROCESSES.find((x) => x.num === d.parent);

  if (!p) {
    errors.push(`${d.parent}: no such process at level 1`);
    return { errors, unbalanced };
  }
  if (d.subs.length === 0) {
    if (!d.primitive) errors.push(`${d.parent}: no sub-processes and no reason given`);
    return { errors, unbalanced };
  }
  if (d.subs.length === 1) {
    errors.push(`${d.parent}: one sub-process is not a decomposition`);
  }

  const nums = new Set(d.subs.map((s) => s.num));
  const entityIds = new Set<string>(ENTITIES.map((e) => e.id));
  const storeIds = new Set(STORES.map((s) => s.id));
  const key = (f: Flow) => `${f.with}|${f.dir}|${f.label}`;
  const parentLeft = new Set(p.left.map(key));
  const parentRight = new Set(p.right.map(key));

  const seenLeft = new Set<string>();
  const seenRight = new Set<string>();

  for (const s of d.subs) {
    if (!s.num.startsWith(d.parent.replace(/\.0$/, "") + ".")) {
      errors.push(`${s.num}: numbered outside parent ${d.parent}`);
    }
    for (const f of s.left ?? []) {
      if (!entityIds.has(f.with)) errors.push(`${s.num}: unknown entity "${f.with}"`);
      else if (!parentLeft.has(key(f))) {
        unbalanced.push(`${s.num}: "${f.label}" ${f.dir} ${f.with} is not on ${d.parent}`);
      } else seenLeft.add(key(f));
    }
    for (const f of s.right ?? []) {
      if (!storeIds.has(f.with)) errors.push(`${s.num}: unknown store "${f.with}"`);
      else if (!parentRight.has(key(f))) {
        unbalanced.push(`${s.num}: "${f.label}" ${f.dir} ${f.with} is not on ${d.parent}`);
      } else seenRight.add(key(f));
    }
    for (const link of s.down ?? []) {
      if (!nums.has(link.to)) errors.push(`${s.num}: internal flow to unknown "${link.to}"`);
      if (link.to === s.num) errors.push(`${s.num}: internal flow to itself`);
    }
  }

  // The other direction: a parent flow with nowhere to land means the
  // decomposition dropped something the level above promised.
  for (const f of p.left) {
    if (!seenLeft.has(key(f))) unbalanced.push(`${d.parent}: "${f.label}" ${f.dir} ${f.with} lands in no sub-process`);
  }
  for (const f of p.right) {
    if (!seenRight.has(key(f))) unbalanced.push(`${d.parent}: "${f.label}" ${f.dir} ${f.with} lands in no sub-process`);
  }

  // A sub-process with no flows at all is a box that does nothing.
  for (const s of d.subs) {
    const n = (s.left ?? []).length + (s.right ?? []).length + (s.down ?? []).length;
    if (n === 0) errors.push(`${s.num}: has no flows`);
  }

  // Geometry: labels must fit in their gutters, bands must not collide.
  const g = geometry(d);
  for (const b of g.bands) {
    for (const f of b.left) {
      const room = g.procX - 9 - g.entityLane(f.with);
      if (textW(f.label) > room) {
        errors.push(`${b.sub.num}: left label "${f.label}" needs ${Math.ceil(textW(f.label))}px, has ${Math.floor(room)}px`);
      }
    }
    for (const f of b.right) {
      const room = g.storeLane(f.with) - (g.procR + 9);
      if (textW(f.label) > room) {
        errors.push(`${b.sub.num}: right label "${f.label}" needs ${Math.ceil(textW(f.label))}px, has ${Math.floor(room)}px`);
      }
    }
  }

  // Routing channels must sit clear of the left labels they run past.
  for (const r of g.routes) {
    const x = g.routeX(r.channel);
    for (let i = r.from; i <= r.to; i++) {
      for (const f of g.bands[i].left) {
        const labelLeft = g.procX - 9 - textW(f.label);
        if (x > labelLeft - 6) {
          errors.push(`${d.parent}: routing channel ${r.channel} at x=${x.toFixed(0)} runs through "${f.label}"`);
        }
      }
    }
  }

  // Side columns must not stack on top of one another.
  const extent = new Map<string, { min: number; max: number }>();
  const note = (id: string, y: number) => {
    const e = extent.get(id) ?? { min: y, max: y };
    extent.set(id, { min: Math.min(e.min, y), max: Math.max(e.max, y) });
  };
  for (const b of g.bands) {
    for (const f of b.left) note(f.with, f.y);
    for (const f of b.right) note(f.with, f.y);
  }
  const cols: Array<{ what: string; ids: string[]; size: number; gap: number }> = [
    { what: "entity", ids: g.entities, size: M.entityH, gap: 40 },
    { what: "store", ids: g.stores, size: M.storeH, gap: 34 },
  ];
  for (const col of cols) {
    if (col.ids.length < 2) continue;
    const ys = spread(
      col.ids.map((id) => {
        const e = extent.get(id)!;
        return (e.min + e.max) / 2;
      }),
      col.size,
      col.gap,
      M.pad,
      g.height - M.pad,
    );
    for (let i = 1; i < ys.length; i++) {
      if (ys[i] - ys[i - 1] < col.size) {
        errors.push(`${d.parent}: ${col.what} "${col.ids[i]}" overlaps "${col.ids[i - 1]}"`);
      }
    }
  }

  return { errors, unbalanced };
}

/** Nothing may be drawn outside the canvas. */
function checkBounds(svg: string, w: number, h: number, name: string): string[] {
  const out: string[] = [];
  const bad = (what: string, v: number, axis: "x" | "y") =>
    out.push(`${name}: ${what} at ${axis}=${v.toFixed(0)} is outside 0..${axis === "x" ? w : h}`);

  for (const m of svg.matchAll(/<rect x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)) {
    const [x, y, rw, rh] = m.slice(1).map(Number);
    if (x < 0) bad("a box", x, "x");
    if (x + rw > w) bad("a box right edge", x + rw, "x");
    if (y < 0) bad("a box", y, "y");
    if (y + rh > h) bad("a box bottom edge", y + rh, "y");
  }
  for (const m of svg.matchAll(
    /<text x="(-?[\d.]+)" y="(-?[\d.]+)" font-family="[^"]*" font-size="([\d.]+)"[^>]*text-anchor="(\w+)"[^>]*>([^<]*)</g,
  )) {
    const x = Number(m[1]);
    const size = Number(m[3]);
    const anchor = m[4];
    const len = m[5].length * size * 0.58;
    const left = anchor === "end" ? x - len : anchor === "middle" ? x - len / 2 : x;
    if (left < 0) bad(`text "${m[5].slice(0, 24)}"`, left, "x");
    if (left + len > w) bad(`text "${m[5].slice(0, 24)}"`, left + len, "x");
  }
  return out;
}

/* ─── Main ───────────────────────────────────────────────────────────── */

const outDir = path.join(process.cwd(), "public", "diagrams");
fs.mkdirSync(outDir, { recursive: true });

let errors = 0;
let drawn = 0;
const notes: string[] = [];

for (const d of LEVEL2) {
  const { errors: errs, unbalanced } = check(d);
  for (const e of errs) console.log(`  x ${e}`);
  errors += errs.length;
  notes.push(...unbalanced);

  if (d.subs.length === 0) {
    console.log(`${d.parent.padEnd(5)} primitive — no sheet`);
    continue;
  }
  const r = draw(d);
  const bounds = checkBounds(r.svg, r.width, r.height, d.parent);
  for (const b of bounds) console.log(`  x ${b}`);
  errors += bounds.length;

  const file = `dfd-level2-${d.parent.replace(".", "-")}.svg`;
  fs.writeFileSync(path.join(outDir, file), r.svg);
  drawn++;
  console.log(
    `${d.parent.padEnd(5)} ${String(d.subs.length).padStart(2)} subs  ${String(r.width).padStart(4)} x ${String(r.height).padStart(4)}  ${file}`,
  );
}

if (notes.length) {
  console.log(`\nbalancing notes (${notes.length}):`);
  for (const n of notes) console.log(`  - ${n}`);
}

console.log(`\n${drawn} sheets drawn, ${LEVEL2.length - drawn} process(es) left primitive`);
console.log(errors === 0 ? "geometry OK" : `${errors} geometry problem(s)`);
process.exit(errors === 0 ? 0 : 1);
