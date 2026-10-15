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
import { edgesOf, NODE_W, ROW, type Pos, type SimTable } from "./supabase-visualizer-sim";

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
const W = NODE_W * SX;
const RH = ROW * SY;
const FONT = "Arial, Helvetica, sans-serif";
const SIZE = 17;
const HEAD = 19;
const PAD = 40;
const TITLE_H = 56;
const CHAR = 0.56;
const textW = (s: string, size: number) => s.length * size * CHAR;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const problems: string[] = [];
const tables = schema.tables;
const X = (x: number) => PAD + x * SX;
const Y = (y: number) => PAD + TITLE_H + y * SY;
const heightOf = (t: Table) => RH * (t.columns.length + 1) + 2 * SY;

for (const t of tables) if (!pos[t.name]) problems.push(`${t.name} has no position in the layout`);

/* Every row has to hold its name and its type, apart. */
for (const t of tables) {
  if (textW(t.name, HEAD) + 24 > W) problems.push(`${t.name}: the table name does not fit`);
  for (const c of t.columns) {
    const need = 12 + textW(c.name, SIZE) + 18 + textW(c.type.trim(), SIZE) + 12;
    if (need > W) problems.push(`${t.name}.${c.name}: name and type (${c.type.trim()}) do not fit (${Math.round(need)} > ${W})`);
  }
}
/* No two tables on top of each other. */
for (let i = 0; i < tables.length; i++)
  for (let j = i + 1; j < tables.length; j++) {
    const a = tables[i];
    const b = tables[j];
    const ax = X(pos[a.name].x);
    const ay = Y(pos[a.name].y);
    const bx = X(pos[b.name].x);
    const by = Y(pos[b.name].y);
    if (ax < bx + W + 16 && bx < ax + W + 16 && ay < by + heightOf(b) + 16 && by < ay + heightOf(a) + 16) {
      problems.push(`${a.name} and ${b.name} are too close`);
    }
  }

const parts: string[] = [];
const sim: SimTable[] = tables.map((t) => ({ name: t.name, columns: t.columns.map((c) => ({ name: c.name, fk: c.fk })) }));

/* Lines first, so the tables sit on top of their ends, as in Supabase. */
for (const e of edgesOf(sim, pos)) {
  const pts = e.pts.map(([x, y]) => [X(x), Y(y)] as [number, number]);
  parts.push(
    `<path d="M ${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")}" fill="none" stroke="#555" stroke-width="1.4"/>`,
  );
}

for (const t of tables) {
  const x = X(pos[t.name].x);
  const y = Y(pos[t.name].y);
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

const width = Math.max(...tables.map((t) => X(pos[t.name].x) + W)) + PAD;
const height = Math.max(...tables.map((t) => Y(pos[t.name].y) + heightOf(t))) + PAD;
const title = `<text x="${PAD}" y="${PAD + 24}" font-family="${FONT}" font-size="24" font-weight="bold" fill="#000">ENTITY RELATIONSHIP DIAGRAM — MCPS_CONSULTING (SUPABASE)</text>`;
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
  `<rect width="${width}" height="${height}" fill="#fff"/>${title}${parts.join("")}</svg>`;

const out = path.join(root, "public", "diagrams", "erd-team-supabase.svg");
fs.writeFileSync(out, svg);
console.log(`supabase-style erd  ${tables.length} tables  ${Math.round(width)} x ${Math.round(height)}`);
for (const p of problems) console.log(`  x ${p}`);
console.log(problems.length ? `${problems.length} problem(s)` : "every name and type fits its row; no two tables touch");
process.exit(problems.length ? 1 : 0);
