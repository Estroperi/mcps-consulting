/**
 * Draw the entity relationship diagram.
 *
 *   npx tsx scripts/diagrams/erd-render.ts
 *
 * Black on white, Arial, like every other diagram in the chapter, so the
 * whole paper prints as one document.
 *
 * Crow's foot notation: the many end is three prongs, the one end is a
 * bar. A foreign key that may be NULL gets a circle next to the bar,
 * because that child can exist with no parent — a payment against an
 * enrolment rather than an invoice, a blocked date nobody asked for.
 *
 * ── Keeping the lines apart ─────────────────────────────────────────
 *
 * Every relationship leaves the side of its own row, runs down a channel
 * of its own in the gap between two columns, and comes in at the row it
 * points at. No two lines share a channel, and after routing every
 * segment is tested against every box it does not touch and against
 * every other segment. A line through a table, or two lines along the
 * same stretch, fails the build.
 */

import fs from "node:fs";
import path from "node:path";
import { TABLES, RELATIONSHIPS, LAYOUT, type Table } from "./erd";
import { roundedPath, type Pt } from "./route";

const FONT = "Arial, Helvetica, sans-serif";
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const M = {
  pad: 24,
  colW: 470,
  boxW: 268,
  headH: 30,
  rowH: 19,
  gapY: 46,
  size: 12,
  headSize: 14,
  keySize: 10,
  /** Channels in the gap between two columns. */
  channel: 15,
};

const text = (
  x: number,
  y: number,
  s: string,
  o: { size?: number; anchor?: string; weight?: string; style?: string } = {},
) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${o.size ?? M.size}" font-weight="${o.weight ?? "normal"}" font-style="${o.style ?? "normal"}" text-anchor="${o.anchor ?? "start"}" fill="#000">${esc(s)}</text>`;

/* ─── Layout ─────────────────────────────────────────────────────────── */

const placed = TABLES.filter((t) => LAYOUT[t.name]).sort(
  (a, b) =>
    LAYOUT[a.name].col - LAYOUT[b.name].col || LAYOUT[a.name].order - LAYOUT[b.name].order,
);

const missing = TABLES.filter((t) => !LAYOUT[t.name]).map((t) => t.name);

const boxH = (t: Table) => M.headH + t.columns.length * M.rowH + 8;

type Box = { t: Table; x: number; y: number; w: number; h: number };
const box = new Map<string, Box>();

/* Relationships that reach past a neighbouring column travel in the band
   above the tables, 9px apart. The tables start below the last of them. */
const longReach = RELATIONSHIPS.filter(
  (r) => LAYOUT[r.from] && LAYOUT[r.to] && Math.abs(LAYOUT[r.from].col - LAYOUT[r.to].col) > 1,
).length;
const top = M.pad + 26 + Math.max(0, longReach - 2) * 9;

const cols = [...new Set(placed.map((t) => LAYOUT[t.name].col))].sort((a, b) => a - b);
for (const c of cols) {
  let y = top;
  for (const t of placed.filter((q) => LAYOUT[q.name].col === c)) {
    const h = boxH(t);
    box.set(t.name, { t, x: M.pad + c * M.colW, y, w: M.boxW, h });
    y += h + M.gapY;
  }
}

const width = M.pad * 2 + (Math.max(...cols) + 1) * M.colW - (M.colW - M.boxW);
const height =
  Math.max(...[...box.values()].map((b) => b.y + b.h)) + M.pad + 10;

/** Where a column's row sits inside its box. */
const rowY = (b: Box, column: string) => {
  const i = b.t.columns.findIndex((c) => c.name === column);
  return b.y + M.headH + (i < 0 ? 0 : i) * M.rowH + M.rowH / 2;
};

/* ─── Routing ────────────────────────────────────────────────────────── */

const problems: string[] = [];
for (const n of missing) problems.push(`${n} has no place in the layout`);

type Route = { rel: (typeof RELATIONSHIPS)[number]; pts: Pt[]; manyAt: Pt; oneAt: Pt };
const routes: Route[] = [];

/* Channels live in the gap to the right of a column. A relationship that
   stays inside one column uses the gap to that column's right as well,
   so it never runs down the face of its own tables. */
const used = new Map<number, number>();
const nextChannel = (gapLeft: number, gapRight: number) => {
  const k = used.get(gapLeft) ?? 0;
  used.set(gapLeft, k + 1);
  const x = gapLeft + 18 + k * M.channel;
  if (x > gapRight - 12) problems.push(`too many relationships in the gap at ${gapLeft}`);
  return x;
};

/* A crow's foot attaches to the entity, not to one of its attributes, and
   that is what saves this sheet: eight tables point at tbl_user, and if
   every line aimed at the user_id row they would all arrive along the
   same inch of horizontal. Each parent spreads its incoming ends evenly
   down its own side instead. The child end still leaves its foreign key
   row, because there it says something — which column carries it. */
const incoming = new Map<string, number>();
const arrivals = new Map<string, number>();
for (const rel of RELATIONSHIPS) {
  incoming.set(rel.to, (incoming.get(rel.to) ?? 0) + 1);
}

for (const rel of RELATIONSHIPS) {
  const child = box.get(rel.from);
  const parent = box.get(rel.to);
  if (!child || !parent) {
    problems.push(`${rel.from}.${rel.column} points at ${rel.to}, which is not on the sheet`);
    continue;
  }

  const cCol = LAYOUT[rel.from].col;
  const pCol = LAYOUT[rel.to].col;
  const span = Math.abs(pCol - cCol);

  const cy = rowY(child, rel.column);
  const k = arrivals.get(rel.to) ?? 0;
  arrivals.set(rel.to, k + 1);
  const n = incoming.get(rel.to)!;
  const py = parent.y + M.headH + ((k + 1) * (parent.h - M.headH)) / (n + 1);

  /* Both ends leave on the side that faces the other, and the channel is
     always the gap between the two columns — never a gap on the far side
     of the parent, which would drag the line back across its own box. A
     relationship inside one column uses that column's right-hand gap, so
     it runs beside its tables rather than over them. */
  let pts: Pt[];
  let cx: number;
  let px: number;

  if (span > 1) {
    /* A few relationships reach further than a neighbouring column. They
       go up into the margin above the tables, across, and back down beside
       the parent — the only band on the sheet that is clear the whole
       way. */
    const right = pCol > cCol;
    cx = right ? child.x + child.w : child.x;
    px = right ? parent.x : parent.x + parent.w;
    const near = right ? child.x + child.w : child.x - (M.colW - M.boxW);
    const far = right ? parent.x - (M.colW - M.boxW) : parent.x + parent.w;
    const a = nextChannel(near, near + (M.colW - M.boxW));
    const b = nextChannel(far, far + (M.colW - M.boxW));
    const band = M.pad + 6 + (used.get(-1) ?? 0) * 9;
    used.set(-1, (used.get(-1) ?? 0) + 1);
    pts = [[cx, cy], [a, cy], [a, band], [b, band], [b, py], [px, py]];
  } else {
    const sameCol = span === 0;
    const right = sameCol || pCol > cCol;
    cx = right ? child.x + child.w : child.x;
    px = sameCol ? parent.x + parent.w : right ? parent.x : parent.x + parent.w;
    const gapLeft = right ? child.x + child.w : parent.x + parent.w;
    const chx = nextChannel(gapLeft, gapLeft + (M.colW - M.boxW));
    pts = [[cx, cy], [chx, cy], [chx, py], [px, py]];
  }

  routes.push({ rel, pts, manyAt: [cx, cy], oneAt: [px, py] });
}

/* ─── The check ──────────────────────────────────────────────────────── */

const segs = routes.flatMap((r) =>
  r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, r, label: `${r.rel.from}.${r.rel.column} -> ${r.rel.to}` })),
);

for (const s of segs) {
  const x0 = Math.min(s.a[0], s.b[0]);
  const x1 = Math.max(s.a[0], s.b[0]);
  const y0 = Math.min(s.a[1], s.b[1]);
  const y1 = Math.max(s.a[1], s.b[1]);
  for (const b of box.values()) {
    if (b.t.name === s.r.rel.from || b.t.name === s.r.rel.to) continue;
    if (x1 > b.x - 2 && x0 < b.x + b.w + 2 && y1 > b.y - 2 && y0 < b.y + b.h + 2) {
      problems.push(`${s.label} runs through ${b.t.name}`);
    }
  }
}

for (let i = 0; i < segs.length; i++) {
  for (let j = i + 1; j < segs.length; j++) {
    const p = segs[i];
    const q = segs[j];
    if (p.r === q.r) continue;
    const pv = Math.abs(p.a[0] - p.b[0]) < 0.5;
    const qv = Math.abs(q.a[0] - q.b[0]) < 0.5;
    if (pv !== qv) continue;
    const [pa, pb, qa, qb] = pv
      ? [p.a[1], p.b[1], q.a[1], q.b[1]]
      : [p.a[0], p.b[0], q.a[0], q.b[0]];
    const across = pv ? Math.abs(p.a[0] - q.a[0]) : Math.abs(p.a[1] - q.a[1]);
    if (across > 1.5) continue;
    const lo = Math.max(Math.min(pa, pb), Math.min(qa, qb));
    const hi = Math.min(Math.max(pa, pb), Math.max(qa, qb));
    if (hi - lo > 2) problems.push(`${p.label} and ${q.label} run along the same line`);
  }
}

/* ─── Drawing ────────────────────────────────────────────────────────── */

/* The channels to the right of the last column sit outside the boxes, so
   the sheet is as wide as the furthest line, not the furthest table. */
const sheetW =
  Math.max(width, ...routes.flatMap((r) => r.pts.map((p) => p[0])) , 0) + M.pad;

const parts: string[] = [`<rect width="${sheetW}" height="${height}" fill="#fff"/>`];

/** Three prongs at the child end; a bar, and a circle when optional. */
function crowsFoot(at: Pt, towards: number): string {
  const [x, y] = at;
  const d = towards;
  return (
    `<path d="M ${x} ${y} L ${x + d * 11} ${y - 6} M ${x} ${y} L ${x + d * 11} ${y} M ${x} ${y} L ${x + d * 11} ${y + 6}" stroke="#000" stroke-width="1" fill="none"/>`
  );
}
function oneEnd(at: Pt, towards: number, optional: boolean): string {
  const [x, y] = at;
  const d = towards;
  const bar = `<path d="M ${x + d * 11} ${y - 6} L ${x + d * 11} ${y + 6}" stroke="#000" stroke-width="1"/>`;
  return optional
    ? `${bar}<circle cx="${x + d * 20}" cy="${y}" r="4.5" fill="#fff" stroke="#000" stroke-width="1"/>`
    : bar;
}

for (const r of routes) {
  parts.push(`<path d="${roundedPath(r.pts, 6)}" fill="none" stroke="#000" stroke-width="1"/>`);
  const manyDir = r.pts[1][0] > r.manyAt[0] ? 1 : -1;
  const oneDir = r.pts[2][0] > r.oneAt[0] ? 1 : -1;
  parts.push(crowsFoot(r.manyAt, manyDir));
  parts.push(oneEnd(r.oneAt, oneDir, r.rel.optional));
}

for (const b of box.values()) {
  parts.push(
    `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#fff" stroke="#000" stroke-width="1.2"/>`,
  );
  parts.push(
    `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${M.headH}" fill="#fff" stroke="#000" stroke-width="1.2"/>`,
  );
  parts.push(
    text(b.x + b.w / 2, b.y + M.headH / 2 + M.headSize / 3, b.t.name, {
      size: M.headSize,
      anchor: "middle",
      weight: "bold",
    }),
  );
  b.t.columns.forEach((c, i) => {
    const y = b.y + M.headH + i * M.rowH + M.rowH / 2 + M.size / 3;
    const key = c.pk ? "PK" : c.fk ? "FK" : "";
    if (key) parts.push(text(b.x + 8, y, key, { size: M.keySize, weight: "bold" }));
    parts.push(
      text(b.x + 34, y, c.name, { size: M.size, weight: c.pk ? "bold" : "normal" }),
    );
    parts.push(
      text(b.x + b.w - 8, y, c.type + (c.nullable ? "" : " *"), {
        size: M.keySize,
        anchor: "end",
      }),
    );
  });
}

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetW}" height="${height}" viewBox="0 0 ${sheetW} ${height}">` +
  parts.join("") +
  `</svg>`;

const outDir = path.join(process.cwd(), "public", "diagrams");
fs.mkdirSync(outDir, { recursive: true });

if (process.argv[1] && path.basename(process.argv[1]).startsWith("erd-render")) {
  fs.writeFileSync(path.join(outDir, "erd.svg"), svg);
  for (const p of problems) console.log(`  x ${p}`);
  console.log(
    `erd  ${box.size} tables  ${routes.length} relationships  ${Math.round(sheetW)} x ${Math.round(height)}`,
  );
  console.log(problems.length === 0 ? "\nno line crosses a table, no two lines share a stretch" : `\n${problems.length} problem(s)`);
  process.exit(problems.length === 0 ? 0 : 1);
}

export { svg as ERD_SVG, problems as ERD_PROBLEMS, box as ERD_BOXES };
