/**
 * The team's ERD, drawn from the mcps_consulting schema in Supabase.
 *
 *   npx tsx scripts/diagrams/team-erd-supabase.ts   writes team-erd-schema.json
 *   npx tsx scripts/diagrams/erd-team.ts            draws public/diagrams/erd-team.svg
 *   npx tsx scripts/diagrams/erd-team.ts --schema old.json --out erd-team-v11.svg
 *                                                   draws another copy of the schema
 *
 * Supabase's own Schema Visualizer cannot draw this design without lines
 * on lines: it bends every link halfway between its two tables, joins all
 * the links to one key into a single line, and draws tbl_meeting's link to
 * itself behind the table. So the paper's figure is drawn here, with the
 * checks erd-supabase.ts uses: the build fails if a line crosses a table or
 * the legend, if two lines share a stretch, or if two ends crowd one side
 * of a table.
 *
 * Readable when the whole sheet is in view (team, 9 December 2026): the
 * text and the tables are 1.7 times the old size, but the gaps the lines
 * run in are only as wide as their lines need, each table is exactly as
 * wide as its text, and the legend sits in the title row, so the sheet
 * grows far less than the text does.
 * The build prints how large the text comes out when the whole sheet is
 * fitted to a laptop screen and to a page.
 */

import fs from "node:fs";
import path from "node:path";
import { roundedPath, type Pt } from "./route";

/** type: what Supabase shows; paper: the team's declared type, INT(15), VARCHAR(60), ENUM, … */
type Col = { name: string; type: string; paper?: string; pk: boolean; fk?: { table: string; column: string } };
type Table = { name: string; columns: Col[] };

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const schemaFile = arg("--schema") ?? path.join(process.cwd(), "scripts", "diagrams", "team-erd-schema.json");
/** --style supabase: Supabase's type names (int4, varchar, enum) and its rounded
    tables with ruled rows, in the same clean layout, for the paper. */
const SUPABASE = arg("--style") === "supabase";
const outFile = path.join(process.cwd(), "public", "diagrams", arg("--out") ?? "erd-team.svg");

const FONT = "Arial, Helvetica, sans-serif";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const data: { schema: string; tables: Table[] } = JSON.parse(fs.readFileSync(schemaFile, "utf8"));

/**
 * The team's own five columns, left to right as in their phpMyAdmin
 * picture: content and courses, learners and events, people and bookings,
 * projects, billing. Tables a schema does not have are skipped, so the same
 * layout draws the older ERD.
 */
const LAYOUT: string[][] = process.env.ERD_LAYOUT ? JSON.parse(process.env.ERD_LAYOUT) : [
  ["tbl_newsletter", "tbl_category", "tbl_course", "tbl_courselesson", "tbl_coursesection", "tbl_sectionoption", "tbl_courserating"],
  ["tbl_content", "tbl_contenttag", "tbl_feedback", "tbl_subscriber", "tbl_event", "tbl_eventregistration", "tbl_enrollment", "tbl_lessonprogress"],
  ["tbl_user", "tbl_appointment", "tbl_blockedschedule", "tbl_inquiry", "tbl_sessioncheckin"],
  ["tbl_project", "tbl_projectparticipant", "tbl_projectcourse", "tbl_meeting", "tbl_projectdocument"],
  ["tbl_invoice", "tbl_invoiceitem", "tbl_installment", "tbl_payment", "tbl_paymentchannel"],
];

/** 1.7 times the size of the drawing of 15 October 2026 (14 px names, now 24). */
const S = Number(arg("--scale") ?? 1.7);
const M = {
  pad: 32,
  size: Math.round(14 * S),
  headSize: Math.round(16 * S),
  keySize: Math.round(11 * S),
  titleSize: Math.round(16 * S),
  rowH: Math.round(14 * S * Number(process.env.ERD_ROW ?? 1.4)),
  headH: Math.round(16 * S * 1.75),
  boxPad: 6,
  gapY: 30,
  /** Lines stay thin and close: they are the space the text gives up. */
  channel: 10,
  lane: 10,
  stroke: 1.5,
  foot: 15,
};
/* Arial's advance widths (per 1000 em, ASCII 32-126), measured in Chrome,
   so each table is exactly as wide as its longest name and type. */
const ARIAL = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const ARIAL_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const textW = (s: string, size: number, bold = false) =>
  ([...s].reduce((n, ch) => n + ((bold ? ARIAL_BOLD : ARIAL)[ch.charCodeAt(0) - 32] ?? 600), 0) * size) / 1000;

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
const COLUMNS = LAYOUT.map((c) => c.filter((t) => tables.has(t))).filter((c) => c.length);
const colOf = new Map<string, number>();
COLUMNS.forEach((c, i) => c.forEach((t) => colOf.set(t, i)));
for (const t of tables.keys()) if (!colOf.has(t)) problems.push(`${t} has no place in the layout`);

type Rel = { from: string; column: string; to: string };
const rels: Rel[] = [];
for (const t of data.tables) for (const c of t.columns) if (c.fk) rels.push({ from: t.name, column: c.name, to: c.fk.table });

/* ─── Table size ─────────────────────────────────────────────────────── */

const keyW = Math.ceil(textW("PK FK", M.keySize, true)) + 14;
const typeOf = (c: Col) => (SUPABASE ? c.type.trim() : c.paper ?? c.type);
const boxW = Math.ceil(
  Math.max(
    ...data.tables.flatMap((t) => [
      ...t.columns.map((c) => keyW + textW(c.name, M.size, c.pk) + 16 + textW(typeOf(c), M.size) + 10),
      textW(t.name, M.headSize, true) + 24,
    ]),
  ),
);
const boxH = (t: Table) => M.headH + t.columns.length * M.rowH + M.boxPad;

/* ─── Layout: heights first, the gaps once the lines are counted ────── */

type Box = { t: Table; x: number; y: number; w: number; h: number; col: number };
const box = new Map<string, Box>();

const longReach = rels.filter((r) => Math.abs(colOf.get(r.from)! - colOf.get(r.to)!) > 1).length;
const bandTop = M.pad + M.titleSize + 20;
const top = bandTop + Math.max(1, longReach) * M.lane + 22;

COLUMNS.forEach((names, c) => {
  let y = top;
  for (const name of names) {
    const t = tables.get(name)!;
    const h = boxH(t);
    box.set(name, { t, x: 0, y, w: boxW, h, col: c });
    y += h + M.gapY;
  }
});

const rowY = (b: Box, column: string) => {
  const i = b.t.columns.findIndex((c) => c.name === column);
  return b.y + M.headH + (i < 0 ? 0 : i) * M.rowH + M.rowH / 2;
};

type Plan = { rel: Rel; child: Box; parent: Box; span: number; right: boolean; cy: number; childRight: boolean; parentRight: boolean; gaps: number[] };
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
  /* Gap i is the one to the right of column i. */
  const gaps =
    span > 1
      ? [right ? child.col : child.col - 1, right ? parent.col - 1 : parent.col]
      : [span === 0 ? child.col : right ? child.col : parent.col];
  plans.push({ rel, child, parent, span, right, cy, childRight: right, parentRight, gaps });
}

const lines = COLUMNS.map((_, i) => plans.reduce((n, p) => n + p.gaps.filter((g) => g === i).length, 0));
const gapW = lines.map((n) => Math.max(56, 20 + (n - 1) * M.channel + 20));
const colX: number[] = [];
COLUMNS.forEach((_, c) => (colX[c] = c === 0 ? M.pad : colX[c - 1] + boxW + gapW[c - 1]));
for (const b of box.values()) b.x = colX[b.col];

/* ─── Routing ────────────────────────────────────────────────────────── */

type Route = { rel: Rel; pts: Pt[]; manyAt: Pt; oneAt: Pt };
const routes: Route[] = [];

const used = new Map<number, number>();
const nextChannel = (gap: number) => {
  const k = used.get(gap) ?? 0;
  used.set(gap, k + 1);
  return colX[gap] + boxW + 20 + k * M.channel;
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
  (ends.get(key) ?? []).some((v) => Math.abs(v - y) < 18) ||
  (gapYs.get(gapOf(key)) ?? []).some((v) => Math.abs(v - y) < 7);
const take = (key: string, y: number) => {
  ends.set(key, [...(ends.get(key) ?? []), y]);
  gapYs.set(gapOf(key), [...(gapYs.get(gapOf(key)) ?? []), y]);
};
for (const p of plans) take(sideKey(p.child.t.name, p.right), p.cy);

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
  if (p.parent === p.child && Math.abs(py - p.cy) < 40) py = p.cy + (p.cy - p.parent.y > p.parent.h / 2 ? -1 : 1) * M.rowH * 1.5;
  for (let step = 0; taken(key, py) && step < 60; step++) {
    const cand = py + (step % 2 ? -1 : 1) * 7 * Math.ceil((step + 1) / 2);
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
    const a = nextChannel(p.gaps[0]);
    const b = nextChannel(p.gaps[1]);
    const band = bandTop + bandUsed * M.lane;
    bandUsed++;
    pts = [[cx, p.cy], [a, p.cy], [a, band], [b, band], [b, py], [px, py]];
  } else {
    cx = p.childRight ? child.x + child.w : child.x;
    px = p.parentRight ? parent.x + parent.w : parent.x;
    const chx = nextChannel(p.gaps[0]);
    pts = [[cx, p.cy], [chx, p.cy], [chx, py], [px, py]];
  }
  routes.push({ rel: p.rel, pts, manyAt: [cx, p.cy], oneAt: [px, py] });
}

/* ─── Sheet, title and legend ────────────────────────────────────────── */

const colBottom = (c: number) => Math.max(top, ...[...box.values()].filter((b) => b.col === c).map((b) => b.y + b.h));
const lastRight = colX[COLUMNS.length - 1] + boxW;
const width = Math.ceil(Math.max(lastRight, ...routes.flatMap((r) => r.pts.map((p) => p[0]))) + M.pad);
const height = Math.ceil(Math.max(...COLUMNS.map((_, c) => colBottom(c))) + M.pad);
/* The legend is one line in the title row, so it adds no height. */
const title = `ENTITY RELATIONSHIP DIAGRAM — ${data.schema.toUpperCase()} (SUPABASE)`;
const LS = Math.round(M.size * 0.9);
const legendItems: { w: number; draw: (x: number, y: number) => string }[] = [
  { w: textW("LEGEND:", LS, true), draw: (x, y) => text(x, y, "LEGEND:", { size: LS, weight: "bold" }) },
  { w: textW("PK", LS, true) + 8 + textW("primary key", LS), draw: (x, y) => text(x, y, "PK", { size: LS, weight: "bold" }) + text(x + textW("PK", LS, true) + 8, y, "primary key", { size: LS }) },
  { w: textW("FK", LS, true) + 8 + textW("foreign key", LS), draw: (x, y) => text(x, y, "FK", { size: LS, weight: "bold" }) + text(x + textW("FK", LS, true) + 8, y, "foreign key", { size: LS }) },
  { w: 64 + 12 + textW("one to many", LS), draw: (x, y) =>
      `<line x1="${x}" y1="${y - LS * 0.35}" x2="${x + 64}" y2="${y - LS * 0.35}" stroke="#000" stroke-width="${M.stroke}"/>` +
      oneEnd([x, y - LS * 0.35], 1) + crowsFoot([x + 64, y - LS * 0.35], -1) + text(x + 76, y, "one to many", { size: LS }) },
  { w: textW(`${data.tables.length} tables, ${rels.length} relationships`, LS), draw: (x, y) => text(x, y, `${data.tables.length} tables, ${rels.length} relationships`, { size: LS, style: "italic" }) },
];
const legendW = legendItems.reduce((n, it) => n + it.w, 0) + 34 * (legendItems.length - 1) + 32;
const legend = { x: width - M.pad - legendW, y: M.pad - 8, w: legendW, h: M.titleSize + 20 };
if (M.pad + textW(title, M.titleSize, true) > legend.x - 30) problems.push("the title runs into the legend");
if (legend.y + legend.h > bandTop - 4) problems.push("the legend runs into the lines along the top");

if (process.env.ERD_DEBUG)
  console.log({ boxW, keyW, top, longReach, gapW: gapW.join(","), colBottoms: COLUMNS.map((_, c) => colBottom(c)).join(",") });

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

/* ─── Drawing ────────────────────────────────────────────────────────── */

const parts: string[] = [`<rect width="${width}" height="${height}" fill="#fff"/>`];
parts.push(text(M.pad, M.pad + M.titleSize, title, { size: M.titleSize, weight: "bold" }));

/* Crow's foot: the toes stand on the table, spread where they touch it. */
const F = M.foot;
const spread = Math.round(F / 2);
function crowsFoot([x, y]: Pt, d: number): string {
  return `<path d="M ${x} ${y - spread} L ${x + d * F} ${y} M ${x} ${y} L ${x + d * F} ${y} M ${x} ${y + spread} L ${x + d * F} ${y}" stroke="#000" stroke-width="${M.stroke}" fill="none"/>`;
}
function oneEnd([x, y]: Pt, d: number): string {
  return `<path d="M ${x + d * F} ${y - spread} L ${x + d * F} ${y + spread}" stroke="#000" stroke-width="${M.stroke + 0.3}"/>`;
}

for (const r of routes) {
  parts.push(`<path d="${roundedPath(r.pts, 7)}" fill="none" stroke="#000" stroke-width="${M.stroke}"/>`);
  const manyDir = r.pts[1][0] > r.manyAt[0] ? 1 : -1;
  const oneDir = r.pts[r.pts.length - 2][0] > r.oneAt[0] ? 1 : -1;
  parts.push(crowsFoot(r.manyAt, manyDir));
  parts.push(oneEnd(r.oneAt, oneDir));
}

for (const b of box.values()) {
  parts.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"${SUPABASE ? ' rx="10"' : ""} fill="#fff" stroke="#000" stroke-width="1.6"/>`);
  parts.push(`<line x1="${b.x}" y1="${b.y + M.headH}" x2="${b.x + b.w}" y2="${b.y + M.headH}" stroke="#000" stroke-width="1.6"/>`);
  if (SUPABASE) parts.push(text(b.x + 14, b.y + M.headH / 2 + M.headSize * 0.36, b.t.name, { size: M.headSize, weight: "bold" }));
  else parts.push(text(b.x + b.w / 2, b.y + M.headH / 2 + M.headSize * 0.36, b.t.name, { size: M.headSize, anchor: "middle", weight: "bold" }));
  b.t.columns.forEach((c, i) => {
    if (SUPABASE && i > 0) {
      const ry = b.y + M.headH + i * M.rowH;
      parts.push(`<line x1="${b.x}" y1="${ry}" x2="${b.x + b.w}" y2="${ry}" stroke="#bbb" stroke-width="1"/>`);
    }
    const y = b.y + M.headH + i * M.rowH + M.rowH / 2 + M.size * 0.36;
    const key = c.pk && c.fk ? "PK FK" : c.pk ? "PK" : c.fk ? "FK" : "";
    if (key) parts.push(text(b.x + 8, y, key, { size: M.keySize, weight: "bold" }));
    parts.push(text(b.x + keyW, y, c.name, { size: M.size, weight: c.pk ? "bold" : "normal" }));
    parts.push(text(b.x + b.w - 10, y, typeOf(c), { size: M.size, anchor: "end" }));
  });
}

{
  const { x, y, w, h } = legend;
  parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#000" stroke-width="1.2"/>`);
  let lx = x + 16;
  const ly = y + h / 2 + LS * 0.36;
  for (const it of legendItems) {
    parts.push(it.draw(lx, ly));
    lx += it.w + 34;
  }
}

/* ─── Output and how large it reads ─────────────────────────────────── */

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join("")}</svg>`;
fs.writeFileSync(outFile, svg);
for (const p of problems) console.log(`  x ${p}`);
/* Text height when the whole sheet is fitted: a laptop viewer (1500 x 760 px)
   and a landscape page inside 1-inch margins (9 x 6.5 in, in points). */
const fit = (w: number, h: number) => Math.min(w / width, h / height);
console.log(
  `team erd  ${box.size} tables  ${routes.length} relationships  ${width} x ${height}  ` +
    `names ${M.size}px  -> whole sheet on a laptop: ${(M.size * fit(1500, 760)).toFixed(1)}px, landscape page: ${(M.size * fit(648, 468)).toFixed(1)}pt`,
);
console.log(problems.length === 0 ? "no line crosses a table, no two lines share a stretch, every end has room" : `\n${problems.length} problem(s)`);
process.exit(problems.length === 0 ? 0 : 1);
