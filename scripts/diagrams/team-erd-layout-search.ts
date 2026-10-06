/**
 * Search for where to put the team's tables so Supabase's Schema Visualizer
 * draws them cleanly.
 *
 *   npx tsx scripts/diagrams/team-erd-layout-search.ts [seconds] [maxW] [maxH]
 *
 * Simulated annealing over table positions, judged by
 * supabase-visualizer-sim.ts — the Visualizer's own line rules. The cost
 * puts the things the team can see first: lines hidden behind tables,
 * lines on top of lines, then crossings, then size. tbl_meeting's link to
 * itself is always drawn behind it, so one "behind" is the floor.
 *
 * Writes the best layout found to team-erd-layout.json, which
 * team-erd-layout.ts turns into the query the team runs.
 */

import fs from "node:fs";
import path from "node:path";
import { score, tableHeight, NODE_W, type Pos, type SimTable } from "./supabase-visualizer-sim";

const root = process.cwd();
const schema: { tables: SimTable[] } = JSON.parse(fs.readFileSync(path.join(root, "scripts", "diagrams", "team-erd-schema.json"), "utf8"));
const tables = schema.tables;
const names = tables.map((t) => t.name);
const H = Object.fromEntries(tables.map((t) => [t.name, tableHeight(t)]));
const seconds = Number(process.argv[2] ?? 60);

const MARGIN = 24;
/* The frame the layout must fit: 1700 × 1250 suited 24 tables; 27 need a
   little more. Both can be given after the seconds. */
const MAX_W = Number(process.argv[3] ?? 1700);
const MAX_H = Number(process.argv[4] ?? 1250);

/* Stricter than the report: parallel lines closer than 8px read as one. */
function cost(pos: Pos): { c: number; s: ReturnType<typeof score> } {
  const s = score(tables, pos, MARGIN);
  const c =
    1e6 * s.overlapping.length +
    1e4 * s.behind.length +
    1e4 * s.onTop.length +
    60 * s.crossings +
    (s.width + s.height);
  return { c, s };
}

function fits(pos: Pos, moved: string[]): boolean {
  for (const a of moved) {
    const pa = pos[a];
    if (pa.x < 0 || pa.y < 0 || pa.x + NODE_W > MAX_W || pa.y + H[a] > MAX_H) return false;
    for (const b of names) {
      if (a === b) continue;
      const pb = pos[b];
      if (pa.x < pb.x + NODE_W + MARGIN && pb.x < pa.x + NODE_W + MARGIN && pa.y < pb.y + H[b] + MARGIN && pb.y < pa.y + H[a] + MARGIN) return false;
    }
  }
  return true;
}

/* Deterministic randomness, so a run can be repeated. */
let seed = 20260928;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];

/* Start: each table right of everything that points at it (longest path
   to the tables that point at nothing), stacked in its column. */
function layered(): Pos {
  const parents = new Map(names.map((n) => [n, new Set<string>()]));
  for (const t of tables) for (const c of t.columns) if (c.fk && c.fk.table !== t.name) parents.get(t.name)!.add(c.fk.table);
  const rank = new Map<string, number>();
  const r = (n: string): number => {
    if (rank.has(n)) return rank.get(n)!;
    const v = Math.max(0, ...[...parents.get(n)!].map((p) => r(p) + 1));
    rank.set(n, v);
    return v;
  };
  names.forEach(r);
  const maxRank = Math.max(...rank.values());
  const pos: Pos = {};
  const colY = new Map<number, number>();
  for (const n of names) {
    const col = maxRank - rank.get(n)!;
    const y = colY.get(col) ?? 0;
    pos[n] = { x: col * (NODE_W + 80), y };
    colY.set(col, y + H[n] + MARGIN + 6);
  }
  return pos;
}

let best: { pos: Pos; c: number; s: ReturnType<typeof score> } | null = null;
const deadline = Date.now() + seconds * 1000;
let restarts = 0;

while (Date.now() < deadline) {
  restarts++;
  let pos = layered();
  // Squeeze the starting layout into the frame if it is too wide.
  const w0 = Math.max(...names.map((n) => pos[n].x + NODE_W));
  if (w0 > MAX_W) for (const n of names) pos[n] = { x: Math.round((pos[n].x * (MAX_W - NODE_W)) / (w0 - NODE_W) / 10) * 10, y: pos[n].y };
  if (!fits(pos, names)) {
    // Fall back to a loose grid that always fits.
    pos = {};
    names.forEach((n, i) => (pos[n] = { x: (i % 7) * 230, y: Math.floor(i / 7) * 330 }));
  }
  let cur = cost(pos);
  const iterations = 120000;
  const T0 = 20000;
  const T1 = 5;
  for (let k = 0; k < iterations && Date.now() < deadline; k++) {
    const T = T0 * Math.pow(T1 / T0, k / iterations);
    const next: Pos = { ...pos };
    const r = rand();
    let moved: string[];
    if (r < 0.6) {
      const n = pick(names);
      next[n] = { x: pos[n].x + (Math.floor(rand() * 9) - 4) * 10, y: pos[n].y + (Math.floor(rand() * 9) - 4) * 11 };
      moved = [n];
    } else if (r < 0.85) {
      const n = pick(names);
      next[n] = { x: Math.floor(rand() * ((MAX_W - NODE_W) / 10)) * 10, y: Math.floor(rand() * ((MAX_H - H[n]) / 11)) * 11 };
      moved = [n];
    } else {
      const a = pick(names);
      const b = pick(names);
      if (a === b) continue;
      next[a] = { ...pos[b] };
      next[b] = { ...pos[a] };
      moved = [a, b];
    }
    if (!fits(next, moved)) continue;
    const cand = cost(next);
    if (cand.c <= cur.c || rand() < Math.exp((cur.c - cand.c) / T)) {
      pos = next;
      cur = cand;
      if (!best || cur.c < best.c) best = { pos: { ...pos }, c: cur.c, s: cur.s };
    }
  }
  if (best) {
    console.log(
      `restart ${restarts}: best behind=${best.s.behind.length} onTop=${best.s.onTop.length} joins=${best.s.joins} crossings=${best.s.crossings} size=${best.s.width}x${best.s.height}`,
    );
  }
}

if (!best) throw new Error("no layout found");
/* Move the picture to the origin. */
const minX = Math.min(...names.map((n) => best!.pos[n].x));
const minY = Math.min(...names.map((n) => best!.pos[n].y));
const out = Object.fromEntries(names.map((n) => [n, { x: best!.pos[n].x - minX, y: best!.pos[n].y - minY }]));
fs.writeFileSync(path.join(root, "scripts", "diagrams", "team-erd-layout.json"), JSON.stringify(out, null, 2) + "\n");
const s = best.s;
console.log(`\nbest: behind=${s.behind.length} onTop=${s.onTop.length} joins=${s.joins} crossings=${s.crossings} size=${s.width}x${s.height}`);
for (const b of s.behind) console.log(`  behind: ${b}`);
for (const o of s.onTop) console.log(`  on top: ${o}`);
