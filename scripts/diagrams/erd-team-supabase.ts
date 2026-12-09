/**
 * The team's ERD the way Supabase's Schema Visualizer arranges it, drawn
 * large enough to read in the paper.
 *
 *   npx tsx scripts/diagrams/erd-team-supabase.ts   → public/diagrams/erd-team-supabase.svg
 *
 * Same tables, same places (team-erd-layout.json, the layout the team
 * pastes into the Visualizer) and the same lines (supabase-visualizer-sim.ts
 * routes them as the Visualizer does), with each type named as Supabase
 * names it — int4, varchar, enum. Only the scale differs: the boxes are
 * wider and the rows taller than the Visualizer's, so every column name
 * and its type are printed at the same, readable size (team, 15 October
 * 2026: "make the tiny data types big, non overlap").
 *
 * The build fails if a name and its type do not both fit on their row, or
 * if two tables come too close.
 */

import fs from "node:fs";
import path from "node:path";
import { NODE_W, ROW, type Pos } from "./supabase-visualizer-sim";

type Col = { name: string; type: string; pk: boolean; fk?: { table: string; column: string } };
type Table = { name: string; columns: Col[] };

const root = process.cwd();
const schema: { tables: Table[] } = JSON.parse(
  fs.readFileSync(path.join(root, "scripts", "diagrams", "team-erd-schema.json"), "utf8"),
);
const pos: Pos = JSON.parse(fs.readFileSync(path.join(root, "scripts", "diagrams", "team-erd-layout.json"), "utf8"));

/* How much larger than the Visualizer: wider than tall, because the names
   and types sit side by side on one row. */
const SX = 2.25;
const SY = 1.6;
/* The tables stay where Supabase puts them (the same SX, SY spacing);
   only the boxes and their text grow by K, into the room between tables
   (Wesly, 9 December 2026: "largen the font" on this tab). */
const K = Number(process.env.ERD_SB_K ?? 1.48);
const W = Math.round(NODE_W * SX * K);
const RH = Math.round(Number(process.env.ERD_SB_SIZE ?? 29) * 1.6);
const FONT = "Arial, Helvetica, sans-serif";
const SIZE = Number(process.env.ERD_SB_SIZE ?? 29);
const HEAD = SIZE + 2;
const PAD = 40;
/* The title sits top left, above the framed diagram, not inside it
   (Wesly, 9 December 2026: "move the label top left outside of picture"). */
const TITLE_H = 70;
const FRAME = 24;
const ARIAL = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const ARIAL_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
/* Measured Arial advance widths (per 1000 em), as in erd-team.ts. */
const textW = (s: string, size: number, bold = false) =>
  ([...s].reduce((n, ch) => n + ((bold ? ARIAL_BOLD : ARIAL)[ch.charCodeAt(0) - 32] ?? 600), 0) * size) / 1000;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const problems: string[] = [];
const tables = schema.tables;
const X = (x: number) => PAD + FRAME + x;
const Y = (y: number) => PAD + TITLE_H + FRAME + y;
const heightOf = (t: Table) => RH * (t.columns.length + 1) + 2;

for (const t of tables) if (!pos[t.name]) problems.push(`${t.name} has no position in the layout`);

/* Each table starts where Supabase puts it. Where the larger boxes would
   touch, space is opened between them (Wesly, 9 December 2026: "make it
   70% bigger"): a table that needs room on its left moves right together
   with everything to its right, and one that needs room above moves down
   with the tables below it in the same column. Tables Supabase set a few
   pixels apart share a column. The arrangement follows Supabase; the gaps widen. */
const GAP = Number(process.env.ERD_SB_GAP ?? 30);
const P: Record<string, { x: number; y: number }> = {};
/* Tables Supabase set a few pixels apart (x 0, 20, 40) share one column. */
const SNAP = Number(process.env.ERD_SB_SNAP ?? 140);
const xs = [...new Set(tables.map((t) => pos[t.name].x))].sort((p, q) => p - q);
const colX = new Map<number, number>();
for (const x of xs) { const prev = [...colX.values()].filter((v) => x - v < SNAP).pop(); colX.set(x, prev ?? x); }
for (const t of tables) P[t.name] = { x: colX.get(pos[t.name].x)! * SX, y: pos[t.name].y * SY };
const hOf = new Map(tables.map((t) => [t.name, heightOf(t)]));
for (let pass = 0; pass < 5000; pass++) {
  let moved = false;
  outer: for (let i = 0; i < tables.length; i++)
    for (let j = 0; j < tables.length; j++) {
      if (i === j) continue;
      const a = P[tables[i].name], b = P[tables[j].name];
      const ha = hOf.get(tables[i].name)!, hb = hOf.get(tables[j].name)!;
      if (!(a.x <= b.x && b.x < a.x + W + GAP && a.y < b.y + hb + GAP && b.y < a.y + ha + GAP)) continue;
      const needX = a.x + W + GAP - b.x;
      const needY = a.y <= b.y ? a.y + ha + GAP - b.y : Infinity;
      if (needY <= needX * Number(process.env.ERD_SB_BIAS ?? 1) && needY !== Infinity) {
        const bx0 = b.x, by0 = b.y;
        for (const t of tables) { const p = P[t.name]; if (p.y >= by0 && p.x < bx0 + W && bx0 < p.x + W) p.y += needY; }
      } else {
        const bx0 = b.x;
        const by0 = b.y, hb0 = hb; for (const t of tables) { const p = P[t.name]; const hp = hOf.get(t.name)!; if (p.x >= bx0 && t.name !== tables[i].name && (process.env.ERD_SB_LOCAL !== "0" ? p.y < by0 + hb0 + GAP && by0 < p.y + hp + GAP : true)) p.x += needX; }
      }
      moved = true;
      break outer;
    }
  if (!moved) break;
}

/* Every row has to hold its name and its type, apart. */
for (const t of tables) {
  if (textW(t.name, HEAD, true) + 24 > W) problems.push(`${t.name}: the table name does not fit`);
  for (const c of t.columns) {
    const need = 12 + textW(c.name, SIZE, c.pk) + 18 + textW(c.type.trim(), SIZE) + 12;
    if (need > W) problems.push(`${t.name}.${c.name}: name and type (${c.type.trim()}) do not fit (${Math.round(need)} > ${W})`);
  }
}
/* No two tables on top of each other. */
for (let i = 0; i < tables.length; i++)
  for (let j = i + 1; j < tables.length; j++) {
    const a = tables[i];
    const b = tables[j];
    const ax = X(P[a.name].x);
    const ay = Y(P[a.name].y);
    const bx = X(P[b.name].x);
    const by = Y(P[b.name].y);
    if (ax < bx + W + 16 && bx < ax + W + 16 && ay < by + heightOf(b) + 16 && by < ay + heightOf(a) + 16) {
      problems.push(`${a.name} and ${b.name} are too close`);
    }
  }

const parts: string[] = [];
/* Lines first, so the tables sit on top of their ends, as in Supabase.
   The Visualizer's own rule (supabase-visualizer-sim.ts edgesOf), applied to
   the boxes as drawn: out of the right side of the FK row, into the left
   side of the key's row, stepping clear of each box. */
const byName = new Map(tables.map((t) => [t.name, t]));
const rowY = (t: string, c: string) =>
  Y(P[t].y) + 1 + RH * (byName.get(t)!.columns.findIndex((x) => x.name === c) + 1) + RH / 2;
const OFF = 20 * SX;
for (const t of tables) for (const c of t.columns) {
  if (!c.fk) continue;
  const sx = X(P[t.name].x) + W;
  const sy = rowY(t.name, c.name);
  const tx = X(P[c.fk.table].x);
  const ty = rowY(c.fk.table, c.fk.column);
  const sgx = sx + OFF;
  const tgx = tx - OFF;
  const pts: [number, number][] =
    sgx < tgx
      ? [[sx, sy], [(sgx + tgx) / 2, sy], [(sgx + tgx) / 2, ty], [tx, ty]]
      : [[sx, sy], [sgx, sy], [sgx, (sy + ty) / 2], [tgx, (sy + ty) / 2], [tgx, ty], [tx, ty]];
  parts.push(
    `<path d="M ${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")}" fill="none" stroke="#555" stroke-width="1.4"/>`,
  );
}

for (const t of tables) {
  const x = X(P[t.name].x);
  const y = Y(P[t.name].y);
  const h = heightOf(t);
  parts.push(`<rect x="${x}" y="${y}" width="${W}" height="${h}" rx="6" fill="#fff" stroke="#000" stroke-width="1.4"/>`);
  parts.push(
    `<text x="${x + 14}" y="${y + RH / 2 + HEAD * 0.36}" font-family="${FONT}" font-size="${HEAD}" font-weight="bold" fill="#000">${esc(t.name)}</text>`,
  );
  t.columns.forEach((c, i) => {
    const ry = y + RH * (i + 1);
    parts.push(`<line x1="${x}" y1="${ry}" x2="${x + W}" y2="${ry}" stroke="#bbb" stroke-width="1"/>`);
    const ty = ry + RH / 2 + SIZE * 0.36;
    parts.push(
      `<text x="${x + 12}" y="${ty}" font-family="${FONT}" font-size="${SIZE}" font-weight="${c.pk ? "bold" : "normal"}" fill="#000">${esc(c.name)}</text>`,
    );
    parts.push(
      `<text x="${x + W - 12}" y="${ty}" font-family="${FONT}" font-size="${SIZE}" fill="#333" text-anchor="end">${esc(c.type.trim())}</text>`,
    );
  });
}

const width = Math.max(...tables.map((t) => X(P[t.name].x) + W)) + FRAME + PAD;
const height = Math.max(...tables.map((t) => Y(P[t.name].y) + heightOf(t))) + FRAME + PAD;
const title =
  `<text x="${PAD}" y="${PAD + 32}" font-family="${FONT}" font-size="36" font-weight="bold" fill="#000">ENTITY RELATIONSHIP DIAGRAM: MCPS_CONSULTING (SUPABASE)</text>` +
  `<rect x="${PAD}" y="${PAD + TITLE_H}" width="${width - 2 * PAD}" height="${height - 2 * PAD - TITLE_H}" fill="none" stroke="#000" stroke-width="2"/>`;
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
  `<rect width="${width}" height="${height}" fill="#fff"/>${title}${parts.join("")}</svg>`;

const out = path.join(root, "public", "diagrams", "erd-team-supabase.svg");
fs.writeFileSync(out, svg);
console.log(`supabase-style erd  ${tables.length} tables  ${Math.round(width)} x ${Math.round(height)}`);
for (const p of problems) console.log(`  x ${p}`);
console.log(problems.length ? `${problems.length} problem(s)` : "every name and type fits its row; no two tables touch");
process.exit(problems.length ? 1 : 0);
