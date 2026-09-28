/**
 * The ERD of the live Supabase database, drawn from supabase-schema.json.
 *
 *   npx tsx scripts/diagrams/supabase-snapshot.ts   read the live schema
 *   npx tsx scripts/diagrams/erd-supabase.ts        draw it
 *
 * Same notation and checks as the XAMPP ERD (erd-render.ts): black on
 * white, Arial, crow's foot at the many end and a bar at the one end, every
 * line leaving its foreign-key row and running in a lane of its own, and
 * the build fails if a line crosses a table or runs along another line.
 *
 * What differs is the arrangement. The live database has five tables the
 * code no longer uses and a sign-in table (auth.users) that belongs to
 * Supabase, not to the public schema. The old tables are drawn dashed and
 * kept in a column of their own; auth.users is drawn with a heavier border
 * and sits in the middle, because eleven lines lead to it. Tables are
 * grouped by the part of the system they serve, with wide gaps, so the
 * sheet can be read at a glance and zoomed without crowding.
 */

import fs from "node:fs";
import path from "node:path";
import { roundedPath, type Pt } from "./route";

type Col = { name: string; type: string; pk: boolean; fk?: { table: string; column: string } };
type Table = { name: string; columns: Col[] };
type Snapshot = { takenAt: string; tables: Table[]; views: string[] };

const FONT = "Arial, Helvetica, sans-serif";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const snap: Snapshot = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "scripts", "diagrams", "supabase-schema.json"), "utf8"),
);

/** Supabase's own sign-in table. It is not in the schema the API describes, so its key columns are named here. */
const AUTH_USERS: Table = {
  name: "auth.users",
  columns: [
    { name: "id", type: "uuid", pk: true },
    { name: "email", type: "varchar", pk: false },
    { name: "encrypted_password", type: "varchar", pk: false },
    { name: "email_confirmed_at", type: "timestamptz", pk: false },
    { name: "recovery_sent_at", type: "timestamptz", pk: false },
    { name: "last_sign_in_at", type: "timestamptz", pk: false },
    { name: "raw_user_meta_data", type: "jsonb", pk: false },
    { name: "phone", type: "text", pk: false },
    { name: "created_at", type: "timestamptz", pk: false },
    { name: "updated_at", type: "timestamptz", pk: false },
  ],
};

/** Tables the current code never reads or writes (checked with grep, 28 September 2026). */
const LEGACY = new Set(["leads", "projects", "contracts", "documents", "course_materials"]);

/** Left to right. The order inside a column is top to bottom. */
const GROUPS: { title: string; tables: string[] }[] = [
  { title: "Learning Hub", tables: ["courses", "course_lessons", "course_sections", "section_options", "course_materials"] },
  { title: "Customers", tables: ["profiles", "enrollments", "event_registrations", "bookings"] },
  { title: "Sign-in, payments and system", tables: ["auth.users", "payments", "notifications", "audit_log", "app_settings"] },
  { title: "Old tables, no longer used", tables: ["leads", "projects", "contracts", "documents"] },
  { title: "Projects and billing", tables: ["project_leads", "lead_meetings", "project_lead_docs", "invoices"] },
  { title: "Content, schedule and inquiries", tables: ["posts", "newsletter_comments", "subscribers", "schedule_blocks", "contact_requests"] },
];

const M = {
  pad: 32,
  colW: 560,
  boxW: 300,
  headH: 32,
  rowH: 20,
  gapY: 64,
  size: 12,
  headSize: 14,
  keySize: 10,
  channel: 16,
  lane: 11,
};
const GAP = M.colW - M.boxW;
const CHAR = 0.56;
const textW = (s: string, size: number) => s.length * size * CHAR;
/** The project's own enum types live in the public schema; the prefix says nothing on this sheet. */
const typeLabel = (t: string) => t.replace(/^public\./, "");

const text = (
  x: number,
  y: number,
  s: string,
  o: { size?: number; anchor?: string; weight?: string; style?: string } = {},
) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${o.size ?? M.size}" font-weight="${o.weight ?? "normal"}" font-style="${o.style ?? "normal"}" text-anchor="${o.anchor ?? "start"}" fill="#000">${esc(s)}</text>`;

const problems: string[] = [];

/* ─── The tables and the lines between them ──────────────────────────── */

const tables = new Map<string, Table>([[AUTH_USERS.name, AUTH_USERS], ...snap.tables.map((t) => [t.name, t] as const)]);
const colOf = new Map<string, number>();
GROUPS.forEach((g, i) => g.tables.forEach((t) => colOf.set(t, i)));
for (const t of tables.keys()) if (!colOf.has(t)) problems.push(`${t} has no place in the layout`);
for (const t of colOf.keys()) if (!tables.has(t)) problems.push(`${t} is in the layout but not in the database`);

type Rel = { from: string; column: string; to: string };
const rels: Rel[] = [];
for (const t of snap.tables) {
  for (const c of t.columns) if (c.fk) rels.push({ from: t.name, column: c.name, to: c.fk.table });
}

/* ─── Layout ─────────────────────────────────────────────────────────── */

const boxH = (t: Table) => M.headH + t.columns.length * M.rowH + 8;
type Box = { t: Table; x: number; y: number; w: number; h: number; col: number };
const box = new Map<string, Box>();

const longReach = rels.filter((r) => Math.abs(colOf.get(r.from)! - colOf.get(r.to)!) > 1).length;
const bandTop = M.pad + 40;
const headingY = bandTop + Math.max(1, longReach) * M.lane + 26;
const top = headingY + 20;

GROUPS.forEach((g, c) => {
  let y = top;
  for (const name of g.tables) {
    const t = tables.get(name);
    if (!t) continue;
    const h = boxH(t);
    box.set(name, { t, x: M.pad + c * M.colW, y, w: M.boxW, h, col: c });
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

const used = new Map<number, number>();
const nextChannel = (gapLeft: number) => {
  const k = used.get(gapLeft) ?? 0;
  used.set(gapLeft, k + 1);
  const x = gapLeft + 22 + k * M.channel;
  if (x > gapLeft + GAP - 16) problems.push(`too many lines in the gap at x=${gapLeft}`);
  return x;
};
let bandUsed = 0;

/* Where each line meets a box, per side, so no two ends crowd each other. */
const ends = new Map<string, number[]>();
const sideKey = (name: string, right: boolean) => `${name}|${right ? "R" : "L"}`;
const taken = (key: string, y: number) => (ends.get(key) ?? []).some((v) => Math.abs(v - y) < 15);
const take = (key: string, y: number) => ends.set(key, [...(ends.get(key) ?? []), y]);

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
  const childRight = right;
  const parentRight = span === 0 ? true : !right;
  const cy = rowY(child, rel.column);
  plans.push({ rel, child, parent, span, right, cy, childRight, parentRight });
  take(sideKey(child.t.name, childRight), cy);
}

/* The one ends spread down the parent's side, in the order the lines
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
    const a = nextChannel(p.right ? child.x + child.w : child.x - GAP);
    const b = nextChannel(p.right ? parent.x - GAP : parent.x + parent.w);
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

/* ─── Sheet size, headings and legend ────────────────────────────────── */

const colBottom = (c: number) =>
  Math.max(top, ...[...box.values()].filter((b) => b.col === c).map((b) => b.y + b.h));
const legendCol = 3;
const legend = { x: M.pad + legendCol * M.colW, y: colBottom(legendCol) + M.gapY, w: M.boxW, h: 196 };
const width = M.pad * 2 + GROUPS.length * M.colW - GAP;
const height = Math.max(...GROUPS.map((_, c) => colBottom(c)), legend.y + legend.h) + M.pad;

/* ─── Checks ─────────────────────────────────────────────────────────── */

const segs = routes.flatMap((r) =>
  r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, r, label: `${r.rel.from}.${r.rel.column} -> ${r.rel.to}` })),
);
const obstacles = [
  ...[...box.values()].map((b) => ({ name: b.t.name, x: b.x, y: b.y, w: b.w, h: b.h })),
  { name: "the legend", ...legend },
];
for (const s of segs) {
  const x0 = Math.min(s.a[0], s.b[0]);
  const x1 = Math.max(s.a[0], s.b[0]);
  const y0 = Math.min(s.a[1], s.b[1]);
  const y1 = Math.max(s.a[1], s.b[1]);
  for (const o of obstacles) {
    if (o.name === s.r.rel.from || o.name === s.r.rel.to) continue;
    if (x1 > o.x - 2 && x0 < o.x + o.w + 2 && y1 > o.y - 2 && y0 < o.y + o.h + 2) problems.push(`${s.label} runs through ${o.name}`);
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
    if (hi - lo > 2) problems.push(`${p.label} and ${q.label} run along the same line`);
  }
}
for (const b of box.values()) {
  for (const c of b.t.columns) {
    const room = b.w - 44 - 10 - textW(typeLabel(c.type), M.keySize);
    if (textW(c.name, M.size) > room) problems.push(`${b.t.name}.${c.name} does not fit beside its type`);
  }
}
GROUPS.forEach((g) => {
  if (textW(g.title.toUpperCase(), 12) * 1.08 > M.boxW) problems.push(`heading "${g.title}" is wider than its column`);
});

/* ─── Drawing ────────────────────────────────────────────────────────── */

const parts: string[] = [`<rect width="${width}" height="${height}" fill="#fff"/>`];
const taken_at = new Date(snap.takenAt).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Manila" });
parts.push(text(M.pad, M.pad + 16, "ENTITY RELATIONSHIP DIAGRAM — MCPS CONSULTING LIVE DATABASE (SUPABASE)", { size: 16, weight: "bold" }));

GROUPS.forEach((g, c) => {
  const x = M.pad + c * M.colW + M.boxW / 2;
  parts.push(text(x, headingY, g.title.toUpperCase(), { size: 12, weight: "bold", anchor: "middle" }));
});

/* The toes of the crow's foot stand on the table: spread where they touch
   its side, and meeting on the line 12px out. */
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
  const legacy = LEGACY.has(b.t.name);
  const auth = b.t.name === AUTH_USERS.name;
  const dash = legacy ? ` stroke-dasharray="6 4"` : "";
  const sw = auth ? 2.4 : 1.2;
  parts.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#fff" stroke="#000" stroke-width="${sw}"${dash}/>`);
  parts.push(`<line x1="${b.x}" y1="${b.y + M.headH}" x2="${b.x + b.w}" y2="${b.y + M.headH}" stroke="#000" stroke-width="${sw}"${dash}/>`);
  const title = auth ? "auth.users (Supabase sign-in)" : legacy ? `${b.t.name} (not used)` : b.t.name;
  parts.push(text(b.x + b.w / 2, b.y + M.headH / 2 + M.headSize / 3, title, { size: M.headSize, anchor: "middle", weight: "bold" }));
  b.t.columns.forEach((c, i) => {
    const y = b.y + M.headH + i * M.rowH + M.rowH / 2 + M.size / 3;
    const key = c.pk && c.fk ? "PK FK" : c.pk ? "PK" : c.fk ? "FK" : "";
    if (key) parts.push(text(b.x + 6, y, key, { size: M.keySize - 1, weight: "bold" }));
    parts.push(text(b.x + 44, y, c.name, { size: M.size, weight: c.pk ? "bold" : "normal" }));
    parts.push(text(b.x + b.w - 8, y, typeLabel(c.type), { size: M.keySize, anchor: "end" }));
  });
}

/* The legend: what each mark means, and where the drawing came from. */
{
  const { x, y, w, h } = legend;
  parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#000" stroke-width="1"/>`);
  parts.push(text(x + 14, y + 22, "LEGEND", { size: 12, weight: "bold" }));
  let ly = y + 48;
  parts.push(text(x + 14, ly, "PK", { size: 10, weight: "bold" }));
  parts.push(text(x + 44, ly, "primary key", { size: 11 }));
  parts.push(text(x + 140, ly, "FK", { size: 10, weight: "bold" }));
  parts.push(text(x + 166, ly, "foreign key", { size: 11 }));
  ly += 26;
  parts.push(`<line x1="${x + 14}" y1="${ly - 4}" x2="${x + 58}" y2="${ly - 4}" stroke="#000"/>`);
  parts.push(crowsFoot([x + 58, ly - 4], -1));
  parts.push(oneEnd([x + 14, ly - 4], 1));
  parts.push(text(x + 70, ly, "one (bar) to many (crow's foot)", { size: 11 }));
  ly += 28;
  parts.push(`<rect x="${x + 14}" y="${ly - 13}" width="44" height="18" fill="#fff" stroke="#000" stroke-dasharray="6 4"/>`);
  parts.push(text(x + 70, ly, "old table, not used by the system", { size: 11 }));
  ly += 28;
  parts.push(`<rect x="${x + 14}" y="${ly - 13}" width="44" height="18" fill="#fff" stroke="#000" stroke-width="2.4"/>`);
  parts.push(text(x + 70, ly, "Supabase's own sign-in table", { size: 11 }));
  ly += 30;
  parts.push(text(x + 14, ly, `Read from the live database, ${taken_at}.`, { size: 10, style: "italic" }));
  if (snap.views.length) parts.push(text(x + 14, ly + 16, `View not drawn: ${snap.views.join(", ")}.`, { size: 10, style: "italic" }));
}

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
  parts.join("") +
  `</svg>`;

const outDir = path.join(process.cwd(), "public", "diagrams");
fs.writeFileSync(path.join(outDir, "erd-supabase.svg"), svg);
for (const p of problems) console.log(`  x ${p}`);
console.log(`supabase erd  ${box.size} tables  ${routes.length} relationships  ${Math.round(width)} x ${Math.round(height)}`);
console.log(problems.length === 0 ? "no line crosses a table, no two lines share a stretch, every end has room" : `\n${problems.length} problem(s)`);
process.exit(problems.length === 0 ? 0 : 1);
