/**
 * Emit the DFDs as SVG from the model, and check the geometry.
 *
 *   npx tsx scripts/diagrams/render.ts
 *
 * Black on white, Arial, no fills — the diagram is going into a Word
 * document and has to survive being pasted and printed in greyscale.
 *
 * Layout is Gane and Sarson read left to right: entities on the left,
 * processes down the middle, data stores on the right. Every entity and
 * every store gets its own vertical lane, so a line never has to cross a
 * box to reach the thing it connects to.
 */

import fs from "node:fs";
import path from "node:path";
import { ENTITIES, STORES, PROCESSES, type Flow } from "./model";

/* ─── Metrics ────────────────────────────────────────────────────────── */

const M = {
  font: "Arial, Helvetica, sans-serif",
  labelSize: 9,
  boxSize: 11,
  numSize: 9,

  pad: 24,
  /** Vertical distance between two flow lines in the same band. */
  flowGap: 15,
  /** Minimum height of a process band. */
  bandMin: 82,
  bandGap: 12,

  entityW: 150,
  entityH: 42,
  /** First entity lane, then one every laneStep to its right. */
  entityLane0: 210,
  laneStep: 26,

  procW: 330,
  procH: 56,

  /** Gap between the process box and the first store lane. */
  storeLaneGap: 186,
  storeW: 210,
  storeH: 34,
  storeTab: 26,

  arrow: 6,
};

const procX = M.entityLane0 + (ENTITIES.length - 1) * M.laneStep + 320;
const procR = procX + M.procW;
const storeLane0 = procR + M.storeLaneGap;
const storeX = storeLane0 + (STORES.length - 1) * M.laneStep + 40;

const entityLane = (id: string) =>
  M.entityLane0 + ENTITIES.findIndex((e) => e.id === id) * M.laneStep;
const storeLane = (id: string) =>
  storeLane0 + STORES.findIndex((s) => s.id === id) * M.laneStep;

/* ─── Geometry ───────────────────────────────────────────────────────── */

type Seg = { x1: number; y1: number; x2: number; y2: number };
type Placed = {
  proc: (typeof PROCESSES)[number];
  y: number;
  h: number;
  left: Array<Flow & { y: number }>;
  right: Array<Flow & { y: number }>;
};

/** Spread n lines evenly about the centre of a band. */
function lanes(centre: number, n: number): number[] {
  const span = (n - 1) * M.flowGap;
  return Array.from({ length: n }, (_, i) => centre - span / 2 + i * M.flowGap);
}

/**
 * Place a column of boxes near where each one wants to be, without any
 * two touching and without reordering them.
 *
 * Needed because the obvious rule — centre each box on the midpoint of
 * its own trunk — puts CUSTOMER and ADMIN in the same place: one talks
 * to processes 1 through 14 and the other to 2 through 13, so both
 * midpoints land in the middle of the page and one box draws on top of
 * the other. The first render lost CUSTOMER and D3 exactly that way.
 *
 * Two passes: push each box below its predecessor, then pull it back up
 * under its successor. Order survives, overlap does not.
 */
function spread(
  ideals: number[],
  size: number,
  gap: number,
  min: number,
  max: number,
): number[] {
  const pos = [...ideals];
  const step = size + gap;

  for (let i = 1; i < pos.length; i++) {
    pos[i] = Math.max(pos[i], pos[i - 1] + step);
  }
  for (let i = pos.length - 2; i >= 0; i--) {
    pos[i] = Math.min(pos[i], pos[i + 1] - step);
  }

  // If the column is taller than the page, distribute evenly instead of
  // letting the clamp pile everything against one edge.
  const needed = (pos.length - 1) * step;
  if (max - min < needed) {
    return pos.map((_, i) => min + (i * (max - min)) / (pos.length - 1));
  }

  const lo = min + size / 2;
  const hi = max - size / 2;
  const shift = Math.max(0, lo - pos[0]) - Math.max(0, pos[pos.length - 1] - hi);
  return pos.map((p) => p + shift);
}

function layout(): { placed: Placed[]; height: number } {
  let y = M.pad + 40;
  const placed: Placed[] = [];

  for (const proc of PROCESSES) {
    const n = Math.max(proc.left.length, proc.right.length);
    const h = Math.max(M.bandMin, n * M.flowGap + 34);
    const centre = y + h / 2;

    const ly = lanes(centre, proc.left.length);
    const ry = lanes(centre, proc.right.length);

    placed.push({
      proc,
      y,
      h,
      left: proc.left.map((f, i) => ({ ...f, y: ly[i] })),
      right: proc.right.map((f, i) => ({ ...f, y: ry[i] })),
    });
    y += h + M.bandGap;
  }

  return { placed, height: y + M.pad };
}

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

/** Wrap to a pixel width using an average-glyph estimate. */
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
  const lead = size + 3;
  const top = cy - ((lines.length - 1) * lead) / 2;
  return lines
    .map((l, i) =>
      text(cx, top + i * lead + size / 3, l, {
        size,
        anchor: "middle",
        weight,
      }),
    )
    .join("");
}

/** Horizontal line with the arrowhead on whichever end it points at. */
function harrow(xFrom: number, xTo: number, y: number) {
  const dir = xTo > xFrom ? 1 : -1;
  const head =
    `<path d="M ${xTo} ${y} L ${xTo - dir * M.arrow} ${y - 3} ` +
    `L ${xTo - dir * M.arrow} ${y + 3} Z" fill="#000"/>`;
  return `<line x1="${xFrom}" y1="${y}" x2="${xTo}" y2="${y}" stroke="#000" stroke-width="1"/>${head}`;
}

function vline(x: number, y1: number, y2: number) {
  return `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#000" stroke-width="1"/>`;
}

/* ─── Level 1 ────────────────────────────────────────────────────────── */

function renderLevel1(): { svg: string; segs: Seg[]; width: number; height: number } {
  const { placed, height } = layout();
  const width = storeX + M.storeW + M.pad;
  const parts: string[] = [];
  const segs: Seg[] = [];

  // Every lane's vertical extent, so each trunk is drawn exactly as long
  // as it needs to be rather than the full height of the page.
  const extent = new Map<string, { min: number; max: number }>();
  const note = (id: string, y: number) => {
    const e = extent.get(id) ?? { min: y, max: y };
    extent.set(id, { min: Math.min(e.min, y), max: Math.max(e.max, y) });
  };

  for (const p of placed) {
    for (const f of p.left) note(f.with, f.y);
    for (const f of p.right) note(f.with, f.y);
  }

  const top = M.pad + 40;
  const bottom = height - M.pad;

  // Entity boxes, near the middle of their own trunk but never on top of
  // one another. Kept in declared order so the reader can find them.
  const eIdeal = ENTITIES.map((e) => {
    const ex = extent.get(e.id);
    return ex ? (ex.min + ex.max) / 2 : top;
  });
  const eY = spread(eIdeal, M.entityH, 46, top, bottom);

  ENTITIES.forEach((e, i) => {
    const ex = extent.get(e.id);
    if (!ex) return;
    const cy = eY[i];
    const y = cy - M.entityH / 2;
    parts.push(rect(M.pad, y, M.entityW, M.entityH));
    parts.push(centred(M.pad + M.entityW / 2, cy, e.name, M.entityW - 12, M.boxSize, "bold"));
    parts.push(
      `<line x1="${M.pad + M.entityW}" y1="${cy}" x2="${entityLane(e.id)}" y2="${cy}" stroke="#000" stroke-width="1"/>`,
    );
    // The trunk has to reach the box, which spread() may have moved
    // outside the range of the flows it carries.
    parts.push(vline(entityLane(e.id), Math.min(ex.min, cy), Math.max(ex.max, cy)));
    segs.push({ x1: M.pad, y1: y, x2: M.pad + M.entityW, y2: y + M.entityH });
  });

  // Data stores — open-ended Gane and Sarson box with the id in a tab.
  const sIdeal = STORES.map((s) => {
    const ex = extent.get(s.id);
    return ex ? (ex.min + ex.max) / 2 : top;
  });
  const sY = spread(sIdeal, M.storeH, 40, top, bottom);

  STORES.forEach((s, i) => {
    const ex = extent.get(s.id);
    if (!ex) return;
    const cy = sY[i];
    const y = cy - M.storeH / 2;
    parts.push(rect(storeX, y, M.storeW, M.storeH));
    parts.push(vline(storeX + M.storeTab, y, y + M.storeH));
    parts.push(text(storeX + M.storeTab / 2, cy + 3.5, s.id, { size: M.boxSize - 1, anchor: "middle", weight: "bold" }));
    parts.push(
      text(storeX + M.storeTab + 8, cy + 3.5, s.name, { size: M.boxSize - 1 }),
    );
    parts.push(
      `<line x1="${storeLane(s.id)}" y1="${cy}" x2="${storeX}" y2="${cy}" stroke="#000" stroke-width="1"/>`,
    );
    parts.push(vline(storeLane(s.id), Math.min(ex.min, cy), Math.max(ex.max, cy)));
    segs.push({ x1: storeX, y1: y, x2: storeX + M.storeW, y2: y + M.storeH });
  });

  // Processes and their flows.
  for (const p of placed) {
    const by = p.y + (p.h - M.procH) / 2;
    parts.push(rect(procX, by, M.procW, M.procH, 8));
    parts.push(
      `<line x1="${procX}" y1="${by + 16}" x2="${procR}" y2="${by + 16}" stroke="#000" stroke-width="1"/>`,
    );
    parts.push(text(procX + M.procW / 2, by + 12, p.proc.num, { size: M.numSize, anchor: "middle" }));
    parts.push(
      centred(procX + M.procW / 2, by + 16 + (M.procH - 16) / 2, p.proc.name, M.procW - 16, M.boxSize, "bold"),
    );
    segs.push({ x1: procX, y1: by, x2: procR, y2: by + M.procH });

    for (const f of p.left) {
      const lane = entityLane(f.with);
      parts.push(
        f.dir === "in" ? harrow(lane, procX, f.y) : harrow(procX, lane, f.y),
      );
      parts.push(text(procX - 10, f.y - 3, f.label, { anchor: "end" }));
    }
    for (const f of p.right) {
      const lane = storeLane(f.with);
      parts.push(
        f.dir === "in" ? harrow(lane, procR, f.y) : harrow(procR, lane, f.y),
      );
      parts.push(text(procR + 10, f.y - 3, f.label));
    }
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="#fff"/>` +
    parts.join("") +
    `</svg>`;

  return { svg, segs, width, height };
}

/* ─── Level 0 ────────────────────────────────────────────────────────── */

function renderLevel0(): { svg: string; width: number; height: number } {
  // One column of labels per entity, so the context diagram stays
  // readable at 47 flows instead of becoming a cable bundle.
  const groups = ENTITIES.map((e) => ({
    entity: e,
    flows: PROCESSES.flatMap((p) =>
      p.left.filter((f) => f.with === e.id).map((f) => ({ ...f })),
    ),
  })).map((g) => {
    // De-duplicate: the same flow reaching several processes crosses the
    // system boundary once.
    const seen = new Set<string>();
    return {
      ...g,
      flows: g.flows.filter((f) => {
        const k = `${f.dir}:${f.label}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      }),
    };
  });

  const rowH = 15;
  const pad = M.pad;
  const headH = 46;

  // The label column is sized from the longest label rather than guessed
  // at. The first attempt used a fixed offset and ran "Registration
  // Details" off the left edge of the canvas, where nothing catches it:
  // the SVG is valid, the text is present, and it is simply not on the
  // page.
  const widest = Math.max(
    ...groups.flatMap((g) => g.flows.map((f) => f.label.length)),
  );
  const labelW = Math.ceil(widest * M.labelSize * 0.58) + 12;
  const stubW = 96;
  const colGap = 56;
  const colW = labelW + stubW;

  const bodyH = Math.max(...groups.map((g) => g.flows.length)) * rowH + 30;
  const sysW = 300;
  const sysH = 92;

  // The entity box is centred on its trunk, which sits at the right edge
  // of its column — so half a box hangs past the last column and has to
  // be paid for in the canvas width. Without it ACCOUNTANT renders as
  // "ACCOUNTA", which is the same failure as the clipped labels: valid
  // SVG, correct text, off the page.
  const overhang = M.entityW / 2 + 4;
  const width = pad * 2 + colW * 3 + colGap * 2 + overhang;
  const height = pad + headH + bodyH + 160;

  const parts: string[] = [];
  const sysX = width / 2 - sysW / 2;
  const sysY = pad + headH + bodyH + 24;

  groups.forEach((g, gi) => {
    const colStart = pad + gi * (colW + colGap);
    const cx = colStart + colW;
    const bx = cx - M.entityW / 2;
    parts.push(rect(bx, pad, M.entityW, M.entityH));
    parts.push(centred(cx, pad + M.entityH / 2, g.entity.name, M.entityW - 12, M.boxSize, "bold"));

    // A single trunk down from the entity, with each flow branching off
    // it — the alternative is 22 lines converging on one box edge.
    const trunkTop = pad + M.entityH;
    const trunkBottom = pad + headH + g.flows.length * rowH + 10;
    parts.push(vline(cx, trunkTop, trunkBottom));

    g.flows.forEach((f, i) => {
      const y = pad + headH + i * rowH;
      const stub = colStart + labelW;
      parts.push(
        f.dir === "in" ? harrow(stub, cx, y) : harrow(cx, stub, y),
      );
      parts.push(text(stub - 6, y + 3, f.label, { anchor: "end" }));
    });

    // Trunk into the system box.
    parts.push(vline(cx, trunkBottom, sysY + sysH / 2));
    parts.push(
      cx < sysX
        ? harrow(cx, sysX, sysY + sysH / 2)
        : cx > sysX + sysW
          ? harrow(cx, sysX + sysW, sysY + sysH / 2)
          : vline(cx, trunkBottom, sysY),
    );
  });

  parts.push(rect(sysX, sysY, sysW, sysH, 10));
  parts.push(
    `<line x1="${sysX}" y1="${sysY + 18}" x2="${sysX + sysW}" y2="${sysY + 18}" stroke="#000" stroke-width="1"/>`,
  );
  parts.push(text(sysX + sysW / 2, sysY + 13, "0", { size: M.numSize, anchor: "middle" }));
  parts.push(
    centred(
      sysX + sysW / 2,
      sysY + 18 + (sysH - 18) / 2,
      "A Web-Based Consultancy Management System for MCPS Consulting",
      sysW - 20,
      M.boxSize,
      "bold",
    ),
  );

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="#fff"/>` +
    parts.join("") +
    `</svg>`;

  return { svg, width, height };
}

/* ─── Checks ─────────────────────────────────────────────────────────── */

/**
 * Geometry checks, because a diagram that renders is not the same as a
 * diagram that is readable. These are the failures that survive a casual
 * look: a label running under the next box, two boxes overlapping, a
 * flow pointing at a store nothing declares.
 */
function check(): string[] {
  const problems: string[] = [];
  const { placed } = layout();

  const storeIds = new Set(STORES.map((s) => s.id));
  const entityIds = new Set<string>(ENTITIES.map((e) => e.id));

  for (const p of placed) {
    for (const f of p.left) {
      if (!entityIds.has(f.with)) {
        problems.push(`${p.proc.num}: left flow to unknown entity "${f.with}"`);
      }
    }
    for (const f of p.right) {
      if (!storeIds.has(f.with)) {
        problems.push(`${p.proc.num}: right flow to unknown store "${f.with}"`);
      }
    }

    // Label must fit between its lane and the process edge.
    for (const f of p.left) {
      const room = procX - 10 - entityLane(f.with);
      const need = f.label.length * M.labelSize * 0.58;
      if (need > room) {
        problems.push(
          `${p.proc.num}: left label "${f.label}" needs ${Math.ceil(need)}px, has ${room}px`,
        );
      }
    }
    for (const f of p.right) {
      const room = storeLane(f.with) - (procR + 10);
      const need = f.label.length * M.labelSize * 0.58;
      if (need > room) {
        problems.push(
          `${p.proc.num}: right label "${f.label}" needs ${Math.ceil(need)}px, has ${room}px`,
        );
      }
    }

    // Flow lines must stay inside their own band.
    const ys = [...p.left, ...p.right].map((f) => f.y);
    for (const y of ys) {
      if (y < p.y + 2 || y > p.y + p.h - 2) {
        problems.push(`${p.proc.num}: a flow at y=${y.toFixed(0)} escapes its band`);
      }
    }
  }

  // Bands must not overlap.
  for (let i = 1; i < placed.length; i++) {
    const prev = placed[i - 1];
    const cur = placed[i];
    if (cur.y < prev.y + prev.h) {
      problems.push(`${cur.proc.num}: band overlaps ${prev.proc.num}`);
    }
  }

  // Every store should be reachable, or it is dead weight on the page.
  for (const s of STORES) {
    const used = PROCESSES.some((p) => p.right.some((f) => f.with === s.id));
    if (!used) problems.push(`store ${s.id} (${s.name}) is never used`);
  }

  // Boxes in the side columns must not sit on top of each other. This
  // check exists because the first render silently lost CUSTOMER behind
  // ADMIN and D3 behind D7 — everything else passed, the SVG was valid,
  // and only looking at the picture showed it. A check that never fails
  // on a real mistake is not a check.
  const extent = new Map<string, { min: number; max: number }>();
  const note = (id: string, y: number) => {
    const e = extent.get(id) ?? { min: y, max: y };
    extent.set(id, { min: Math.min(e.min, y), max: Math.max(e.max, y) });
  };
  for (const p of placed) {
    for (const f of p.left) note(f.with, f.y);
    for (const f of p.right) note(f.with, f.y);
  }

  const pageTop = M.pad + 40;
  const pageBottom =
    placed[placed.length - 1].y + placed[placed.length - 1].h + M.pad;

  const columns: Array<{ what: string; ids: string[]; size: number; gap: number }> = [
    { what: "entity", ids: ENTITIES.map((e) => e.id), size: M.entityH, gap: 46 },
    { what: "store", ids: STORES.map((s) => s.id), size: M.storeH, gap: 40 },
  ];

  for (const col of columns) {
    const ideals = col.ids.map((id) => {
      const e = extent.get(id);
      return e ? (e.min + e.max) / 2 : pageTop;
    });
    const ys = spread(ideals, col.size, col.gap, pageTop, pageBottom);
    for (let i = 1; i < ys.length; i++) {
      if (ys[i] - ys[i - 1] < col.size) {
        problems.push(
          `${col.what} "${col.ids[i]}" overlaps "${col.ids[i - 1]}" ` +
            `(${(ys[i] - ys[i - 1]).toFixed(0)}px apart, needs ${col.size})`,
        );
      }
    }
  }

  return problems;
}

/* ─── Main ───────────────────────────────────────────────────────────── */

/**
 * Nothing may be drawn outside the canvas.
 *
 * Both level-0 mistakes were this: a label off the left edge, then half
 * an entity box off the right. Neither is an error to a renderer — the
 * SVG is well-formed and the text is in it — so the only thing that
 * catches them is asking whether every coordinate is actually on the
 * page. Parsed back out of the emitted SVG so it checks what shipped,
 * not what the layout code believed it was doing.
 */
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

  // Text is anchored, so its extent depends on which end is pinned.
  for (const m of svg.matchAll(
    /<text x="(-?[\d.]+)" y="(-?[\d.]+)" font-family="[^"]*" font-size="([\d.]+)"[^>]*text-anchor="(\w+)"[^>]*>([^<]*)</g,
  )) {
    const x = Number(m[1]);
    const size = Number(m[3]);
    const anchor = m[4];
    const len = m[5].length * size * 0.58;
    const left = anchor === "end" ? x - len : anchor === "middle" ? x - len / 2 : x;
    const right = left + len;
    if (left < 0) bad(`text "${m[5].slice(0, 24)}"`, left, "x");
    if (right > w) bad(`text "${m[5].slice(0, 24)}"`, right, "x");
  }

  return out;
}

const outDir = path.join(process.cwd(), "public", "diagrams");
fs.mkdirSync(outDir, { recursive: true });

const l0 = renderLevel0();
const l1 = renderLevel1();

const problems = [
  ...check(),
  ...checkBounds(l0.svg, l0.width, l0.height, "level 0"),
  ...checkBounds(l1.svg, l1.width, l1.height, "level 1"),
];
for (const p of problems) console.log(`  x ${p}`);

fs.writeFileSync(path.join(outDir, "dfd-level0.svg"), l0.svg);
fs.writeFileSync(path.join(outDir, "dfd-level1.svg"), l1.svg);

console.log(`\nlevel 0  ${l0.width} x ${l0.height}`);
console.log(`level 1  ${l1.width} x ${l1.height}   ${PROCESSES.length} processes`);
console.log(
  problems.length === 0
    ? "\ngeometry OK"
    : `\n${problems.length} geometry problem(s)`,
);
process.exit(problems.length === 0 ? 0 : 1);
