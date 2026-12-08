/**
 * The team's ERD, drawn from the mcps_consulting schema in Supabase.
 *
 *   npx tsx scripts/diagrams/team-erd-supabase.ts   writes team-erd-schema.json
 *   npx tsx scripts/diagrams/erd-team.ts            draws public/diagrams/erd-team.svg
 *
 * Supabase's own Schema Visualizer cannot draw this design without lines
 * on lines: it bends every link halfway between its two tables, joins all
 * the links to one key into a single line, and draws tbl_meeting's link to
 * itself behind the table. So the paper's figure is drawn here, from the
 * same 24 tables and 33 links, with the checks erd-supabase.ts uses: the
 * build fails if a line crosses a table or the legend, if two lines share a
 * stretch, or if two ends crowd one side of a table.
 *
 * The columns are the team's own, left to right as in their phpMyAdmin
 * picture, and each type is the name Supabase shows for it.
 */

import fs from "node:fs";
import path from "node:path";
import { roundedPath, type Pt } from "./route";

/** type: what Supabase shows; paper: the team's declared type, INT(15), VARCHAR(60), ENUM, … */
type Col = { name: string; type: string; paper?: string; pk: boolean; fk?: { table: string; column: string } };
type Table = { name: string; columns: Col[] };

const FONT = "Arial, Helvetica, sans-serif";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const data: { schema: string; tables: Table[] } = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "scripts", "diagrams", "team-erd-schema.json"), "utf8"),
);

/** The team's columns, left to right; top to bottom inside each. */
const COLUMNS: string[][] = [
  ["tbl_newsletter", "tbl_category", "tbl_course", "tbl_courselesson", "tbl_coursesection", "tbl_sectionoption", "tbl_courserating"],
  ["tbl_content", "tbl_contenttag", "tbl_feedback", "tbl_subscriber", "tbl_event", "tbl_eventregistration", "tbl_enrollment", "tbl_lessonprogress"],
  ["tbl_user", "tbl_appointment", "tbl_blockedschedule", "tbl_inquiry", "tbl_sessioncheckin"],
  ["tbl_project", "tbl_projectparticipant", "tbl_projectcourse", "tbl_meeting", "tbl_projectdocument"],
  ["tbl_invoice", "tbl_invoiceitem", "tbl_installment", "tbl_payment", "tbl_paymentchannel"],
];

const M = {
  pad: 28,
  boxW: 340,
  gap: 196,
  headH: 34,
  rowH: 24,
  gapY: 40,
  size: 14,
  headSize: 17,
  keySize: 12,
  /** The data types are the same size as the column names (team, 15 October 2026). */
  typeSize: 14,
  channel: 14,
  lane: 11,
};
const colW = M.boxW + M.gap;
const CHAR = 0.56;
const textW = (s: string, size: number) => s.length * size * CHAR;

const text = (
  x: number,
  y: number,
  s: string,
  o: { size?: number; anchor?: string; weight?: string; style?: string } = {},
) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${o.size ?? M.size}" font-weight="${o.weight ?? "normal"}" font-style="${o.style ?? "normal"}" text-anchor="${o.anchor ?? "start"}" fill="#000">${esc(s)}</text>`;

const problems: string[] = [];

/* ─── Tables and relationships ───────────────────────────────────────── */

const tables = new Map(data.tables.map((t) => [t.name, t] as const));
const colOf = new Map<string, number>();
COLUMNS.forEach((c, i) => c.forEach((t) => colOf.set(t, i)));
for (const t of tables.keys()) if (!colOf.has(t)) problems.push(`${t} has no place in the layout`);
for (const t of colOf.keys()) if (!tables.has(t)) problems.push(`${t} is in the layout but not in the schema`);

type Rel = { from: string; column: string; to: string };
const rels: Rel[] = [];
for (const t of data.tables) for (const c of t.columns) if (c.fk) rels.push({ from: t.name, column: c.name, to: c.fk.table });

/* ─── Layout ─────────────────────────────────────────────────────────── */

const boxH = (t: Table) => M.headH + t.columns.length * M.rowH + 8;
type Box = { t: Table; x: number; y: number; w: number; h: number; col: number };
const box = new Map<string, Box>();

const longReach = rels.filter((r) => Math.abs(colOf.get(r.from)! - colOf.get(r.to)!) > 1).length;
const bandTop = M.pad + 40;
const top = bandTop + Math.max(1, longReach) * M.lane + 24;

COLUMNS.forEach((names, c) => {
  let y = top;
  for (const name of names) {
    const t = tables.get(name);
    if (!t) continue;
    const h = boxH(t);
    box.set(name, { t, x: M.pad + c * colW, y, w: M.boxW, h, col: c });
    y += h + M.gapY;
  }
});

const rowY = (b: Box, column: string) => {
  const i = b.t.columns.findIndex((c) => c.name === column);
  return b.y + M.headH + (i < 0 ? 0 : i) * M.rowH + M.rowH / 2;
};

/* ─── Routing ────────────────────────────────────────────────────────── */

type Route = { rel: Rel; pts: Pt[]; manyAt: Pt; oneAt: Pt };
const routes: Route[] = [];

const lastRight = M.pad + (COLUMNS.length - 1) * colW + M.boxW;
const used = new Map<number, number>();
const nextChannel = (gapLeft: number) => {
  const k = used.get(gapLeft) ?? 0;
  used.set(gapLeft, k + 1);
  const x = gapLeft + 22 + k * M.channel;
  // The gap after the last column has no table on its far side to run into.
  if (gapLeft !== lastRight && x > gapLeft + M.gap - 16) problems.push(`too many lines in the gap at x=${gapLeft}`);
  return x;
};
let bandUsed = 0;

const ends = new Map<string, number[]>();
const sideKey = (name: string, right: boolean) => `${name}|${right ? "R" : "L"}`;
/* Ends also share the gap they stub into with the tables across it: two
   stubs at one height from opposite sides of a gap would run along the
   same line, so a height used anywhere in that gap is taken too. */
const gapYs = new Map<number, number[]>();
const gapOf = (key: string) => {
  const [name, side] = key.split("|");
  const c = box.get(name)?.col ?? 0;
  return side === "R" ? c : c - 1;
};
const taken = (key: string, y: number) =>
  (ends.get(key) ?? []).some((v) => Math.abs(v - y) < 15) ||
  (gapYs.get(gapOf(key)) ?? []).some((v) => Math.abs(v - y) < 6);
const take = (key: string, y: number) => {
  ends.set(key, [...(ends.get(key) ?? []), y]);
  gapYs.set(gapOf(key), [...(gapYs.get(gapOf(key)) ?? []), y]);
};

type Plan = { rel: Rel; child: Box; parent: Box; span: number; right: boolean; cy: number; childRight: boolean; parentRight: boolean };
const plans: Plan[] = [];
for (const rel of rels) {
  const child = box.get(rel.from);
  const parent = box.get(rel.to);
  if (!child || !parent) {
    problems.push(`${rel.from}.${rel.column} points at ${rel.to}, which is not on the sheet`);
    continue;
  }
  const span = Math.abs(parent.col - child.col);
  const right = span === 0 || parent.col > child.col;
  const parentRight = span === 0 ? true : !right;
  const cy = rowY(child, rel.column);
  plans.push({ rel, child, parent, span, right, cy, childRight: right, parentRight });
  take(sideKey(child.t.name, right), cy);
}

/* The one ends spread down the parent's side in the order the lines
   arrive, and step past any end already there. */
const incoming = new Map<string, number>();
for (const p of plans) incoming.set(sideKey(p.parent.t.name, p.parentRight), (incoming.get(sideKey(p.parent.t.name, p.parentRight)) ?? 0) + 1);
const arrivals = new Map<string, number>();

for (const p of plans) {
  const key = sideKey(p.parent.t.name, p.parentRight);
  const k = arrivals.get(key) ?? 0;
  arrivals.set(key, k + 1);
  const n = incoming.get(key)!;
  const lo = p.parent.y + M.headH + 8;
  const hi = p.parent.y + p.parent.h - 8;
  let py = Math.round(lo + ((k + 1) * (hi - lo)) / (n + 1));
  // A line back into its own table must not come in on the row it left.
  if (p.parent === p.child && Math.abs(py - p.cy) < 30) py = p.cy + (p.cy - p.parent.y > p.parent.h / 2 ? -34 : 34);
  for (let step = 0; taken(key, py) && step < 40; step++) {
    const cand = py + (step % 2 ? -1 : 1) * 6 * Math.ceil((step + 1) / 2);
    if (cand > lo && cand < hi && !taken(key, cand)) {
      py = cand;
      break;
    }
  }
  if (taken(key, py)) problems.push(`no room for ${p.rel.from}.${p.rel.column} on the side of ${p.rel.to}`);
  take(key, py);

  const { child, parent } = p;
  let pts: Pt[];
  let cx: number;
  let px: number;
  if (p.span > 1) {
    cx = p.right ? child.x + child.w : child.x;
    px = p.right ? parent.x : parent.x + parent.w;
    const a = nextChannel(p.right ? child.x + child.w : child.x - M.gap);
    const b = nextChannel(p.right ? parent.x - M.gap : parent.x + parent.w);
    const band = bandTop + bandUsed * M.lane;
    bandUsed++;
    pts = [[cx, p.cy], [a, p.cy], [a, band], [b, band], [b, py], [px, py]];
  } else {
    cx = p.childRight ? child.x + child.w : child.x;
    px = p.parentRight ? parent.x + parent.w : parent.x;
    const gapLeft = p.span === 0 ? child.x + child.w : p.right ? child.x + child.w : parent.x + parent.w;
    const chx = nextChannel(gapLeft);
    pts = [[cx, p.cy], [chx, p.cy], [chx, py], [px, py]];
  }
  routes.push({ rel: p.rel, pts, manyAt: [cx, p.cy], oneAt: [px, py] });
}

/* ─── Sheet, title and legend ────────────────────────────────────────── */

const colBottom = (c: number) => Math.max(top, ...[...box.values()].filter((b) => b.col === c).map((b) => b.y + b.h));
const legendCol = COLUMNS.map((_, c) => c).sort((a, b) => colBottom(a) - colBottom(b))[0];
const legend = { x: M.pad + legendCol * colW, y: colBottom(legendCol) + M.gapY, w: M.boxW, h: 132 };
const width = Math.ceil(Math.max(lastRight, ...routes.flatMap((r) => r.pts.map((p) => p[0]))) + M.pad + 16);
const height = Math.ceil(Math.max(...COLUMNS.map((_, c) => colBottom(c)), legend.y + legend.h) + M.pad);

/* ─── Checks ─────────────────────────────────────────────────────────── */

const segs = routes.flatMap((r) =>
  r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, r, label: `${r.rel.from}.${r.rel.column} -> ${r.rel.to}` })),
);
const obstacles = [...[...box.values()].map((b) => ({ name: b.t.name, x: b.x, y: b.y, w: b.w, h: b.h })), { name: "the legend", ...legend }];
for (const s of segs) {
  const x0 = Math.min(s.a[0], s.b[0]);
  const x1 = Math.max(s.a[0], s.b[0]);
  const y0 = Math.min(s.a[1], s.b[1]);
  const y1 = Math.max(s.a[1], s.b[1]);
  for (const o of obstacles) {
    if (o.name === s.r.rel.from || o.name === s.r.rel.to) continue;
    if (x1 > o.x - 2 && x0 < o.x + o.w + 2 && y1 > o.y - 2 && y0 < o.y + o.h + 2) problems.push(`${s.label} runs through ${o.name}`);
  }
  // A line may touch its own tables only at its two ends.
  for (const name of [s.r.rel.from, s.r.rel.to]) {
    const o = box.get(name)!;
    if (x1 > o.x + 1 && x0 < o.x + o.w - 1 && y1 > o.y + 1 && y0 < o.y + o.h - 1) problems.push(`${s.label} runs across ${name}`);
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
    const [pa, pb, qa, qb] = pv ? [p.a[1], p.b[1], q.a[1], q.b[1]] : [p.a[0], p.b[0], q.a[0], q.b[0]];
    const across = pv ? Math.abs(p.a[0] - q.a[0]) : Math.abs(p.a[1] - q.a[1]);
    if (across > 1.5) continue;
    const lo = Math.max(Math.min(pa, pb), Math.min(qa, qb));
    const hi = Math.min(Math.max(pa, pb), Math.max(qa, qb));
    if (hi - lo > 2) problems.push(`${p.label} and ${q.label} run along the same line (${pv ? "x" : "y"}=${Math.round(pv ? p.a[0] : p.a[1])})`);
  }
}
for (const b of box.values()) {
  for (const c of b.t.columns) {
    const room = b.w - 48 - 10 - textW(c.paper ?? c.type, M.typeSize);
    if (textW(c.name, M.size) > room) problems.push(`${b.t.name}.${c.name} does not fit beside its type`);
  }
}

/* ─── Drawing ────────────────────────────────────────────────────────── */

const parts: string[] = [`<rect width="${width}" height="${height}" fill="#fff"/>`];
parts.push(text(M.pad, M.pad + 16, `ENTITY RELATIONSHIP DIAGRAM — ${data.schema.toUpperCase()} (SUPABASE)`, { size: 16, weight: "bold" }));

/* Crow's foot: the toes stand on the table, spread where they touch it. */
function crowsFoot([x, y]: Pt, d: number): string {
  return `<path d="M ${x} ${y - 6} L ${x + d * 12} ${y} M ${x} ${y} L ${x + d * 12} ${y} M ${x} ${y + 6} L ${x + d * 12} ${y}" stroke="#000" stroke-width="1" fill="none"/>`;
}
function oneEnd([x, y]: Pt, d: number): string {
  return `<path d="M ${x + d * 12} ${y - 6} L ${x + d * 12} ${y + 6}" stroke="#000" stroke-width="1.2"/>`;
}

for (const r of routes) {
  parts.push(`<path d="${roundedPath(r.pts, 6)}" fill="none" stroke="#000" stroke-width="1"/>`);
  const manyDir = r.pts[1][0] > r.manyAt[0] ? 1 : -1;
  const oneDir = r.pts[r.pts.length - 2][0] > r.oneAt[0] ? 1 : -1;
  parts.push(crowsFoot(r.manyAt, manyDir));
  parts.push(oneEnd(r.oneAt, oneDir));
}

for (const b of box.values()) {
  parts.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#fff" stroke="#000" stroke-width="1.2"/>`);
  parts.push(`<line x1="${b.x}" y1="${b.y + M.headH}" x2="${b.x + b.w}" y2="${b.y + M.headH}" stroke="#000" stroke-width="1.2"/>`);
  parts.push(text(b.x + b.w / 2, b.y + M.headH / 2 + M.headSize / 3, b.t.name, { size: M.headSize, anchor: "middle", weight: "bold" }));
  b.t.columns.forEach((c, i) => {
    const y = b.y + M.headH + i * M.rowH + M.rowH / 2 + M.size / 3;
    const key = c.pk && c.fk ? "PK FK" : c.pk ? "PK" : c.fk ? "FK" : "";
    if (key) parts.push(text(b.x + 6, y, key, { size: M.keySize - 1, weight: "bold" }));
    parts.push(text(b.x + 48, y, c.name, { size: M.size, weight: c.pk ? "bold" : "normal" }));
    parts.push(text(b.x + b.w - 8, y, c.paper ?? c.type, { size: M.typeSize, anchor: "end" }));
  });
}

{
  const { x, y, w, h } = legend;
  parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#000" stroke-width="1"/>`);
  parts.push(text(x + 14, y + 22, "LEGEND", { size: 12, weight: "bold" }));
  let ly = y + 48;
  parts.push(text(x + 14, ly, "PK", { size: 10, weight: "bold" }));
  parts.push(text(x + 40, ly, "primary key", { size: 11 }));
  parts.push(text(x + 128, ly, "FK", { size: 10, weight: "bold" }));
  parts.push(text(x + 152, ly, "foreign key", { size: 11 }));
  ly += 26;
  parts.push(`<line x1="${x + 14}" y1="${ly - 4}" x2="${x + 58}" y2="${ly - 4}" stroke="#000"/>`);
  parts.push(crowsFoot([x + 58, ly - 4], -1));
  parts.push(oneEnd([x + 14, ly - 4], 1));
  parts.push(text(x + 70, ly, "one to many", { size: 11 }));
  ly += 28;
  parts.push(text(x + 14, ly, `Schema ${data.schema} in Supabase:`, { size: 10, style: "italic" }));
  parts.push(text(x + 14, ly + 15, `${data.tables.length} tables, ${rels.length} relationships.`, { size: 10, style: "italic" }));
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`;
fs.writeFileSync(path.join(process.cwd(), "public", "diagrams", "erd-team.svg"), svg);
for (const p of problems) console.log(`  x ${p}`);
console.log(`team erd  ${box.size} tables  ${routes.length} relationships  ${width} x ${height}`);
console.log(problems.length === 0 ? "no line crosses a table, no two lines share a stretch, every end has room" : `\n${problems.length} problem(s)`);
process.exit(problems.length === 0 ? 0 : 1);
