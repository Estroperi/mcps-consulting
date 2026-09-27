/**
 * Emit the level-2 DFDs as SVG, and check them.
 *
 *   npx tsx scripts/diagrams/render2.ts
 *
 * The drawing itself is sheet.ts, shared with level 1 so the two levels
 * look like the same document. What lives here is the part that is only
 * true of level 2: balancing each sheet against its parent.
 */

import fs from "node:fs";
import path from "node:path";
import { ENTITIES, STORES, PROCESSES, type Flow } from "./model";
import { LEVEL2, figureId, figureFile, type Level2 } from "./level2";
import { renderSheet, checkSheet, checkBounds } from "./sheet";

/**
 * A flow crossing a sub-process boundary must cross the parent's
 * boundary too, in the same direction, and every parent flow must land
 * in some sub-process. Both directions, because either one alone lets
 * the two levels describe different systems.
 *
 * The second half is judged per parent, not per figure: 1.0 is drawn as
 * two figures, Register and Log In, and between them — not each on its
 * own — they have to carry every flow on 1.0's box.
 */
const landed = new Map<string, Set<string>>();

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
  if (d.subs.length === 1) errors.push(`${d.parent}: one sub-process is not a decomposition`);

  const nums = new Set(d.subs.map((s) => s.num));
  const entityIds = new Set<string>(ENTITIES.map((e) => e.id));
  const storeIds = new Set(STORES.map((s) => s.id));
  const key = (f: Flow) => `${f.with}|${f.dir}|${f.label}`;
  const parentLeft = new Set(p.left.map(key));
  const parentRight = new Set(p.right.map(key));
  const seen = landed.get(d.parent) ?? new Set<string>();
  landed.set(d.parent, seen);

  for (const s of d.subs) {
    if (!s.num.startsWith(d.parent.replace(/\.0$/, "") + ".")) {
      errors.push(`${s.num}: numbered outside parent ${d.parent}`);
    }
    for (const f of s.left ?? []) {
      if (!entityIds.has(f.with)) errors.push(`${s.num}: unknown entity "${f.with}"`);
      else if (!parentLeft.has(key(f))) unbalanced.push(`${s.num}: "${f.label}" ${f.dir} ${f.with} is not on ${d.parent}`);
      else seen.add(key(f));
    }
    for (const f of s.right ?? []) {
      if (!storeIds.has(f.with)) errors.push(`${s.num}: unknown store "${f.with}"`);
      else if (!parentRight.has(key(f))) unbalanced.push(`${s.num}: "${f.label}" ${f.dir} ${f.with} is not on ${d.parent}`);
      else seen.add(key(f));
    }
    for (const link of s.down ?? []) {
      if (!nums.has(link.to)) errors.push(`${s.num}: internal flow to unknown "${link.to}"`);
      if (link.to === s.num) errors.push(`${s.num}: internal flow to itself`);
    }
    const n = (s.left ?? []).length + (s.right ?? []).length + (s.down ?? []).length;
    if (n === 0) errors.push(`${s.num}: has no flows`);
  }

  return { errors, unbalanced };
}

/** Every parent flow must land in a sub-process of one of its figures. */
function checkLanded(): string[] {
  const out: string[] = [];
  const key = (f: Flow) => `${f.with}|${f.dir}|${f.label}`;
  for (const [parent, seen] of landed) {
    const p = PROCESSES.find((x) => x.num === parent);
    if (!p || LEVEL2.every((d) => d.parent !== parent || d.subs.length === 0)) continue;
    for (const f of [...p.left, ...p.right]) {
      if (!seen.has(key(f))) out.push(`${parent}: "${f.label}" ${f.dir} ${f.with} lands in no sub-process`);
    }
  }
  return out;
}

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
    console.log(`${figureId(d).padEnd(13)} primitive — no sheet`);
    continue;
  }
  const r = renderSheet({ subs: d.subs });
  const bounds = [
    ...checkSheet({ subs: d.subs }, figureId(d)),
    ...checkBounds(r.svg, r.width, r.height, figureId(d)),
  ];
  for (const b of bounds) console.log(`  x ${b}`);
  errors += bounds.length;

  const file = figureFile(d);
  fs.writeFileSync(path.join(outDir, file), r.svg);
  drawn++;
  console.log(
    `${figureId(d).padEnd(13)} ${String(d.subs.length).padStart(2)} subs  ${String(Math.round(r.width)).padStart(4)} x ${String(Math.round(r.height)).padStart(4)}  ${file}`,
  );
}

notes.push(...checkLanded());

if (notes.length) {
  console.log(`\nbalancing notes (${notes.length}):`);
  for (const n of notes) console.log(`  - ${n}`);
}

console.log(`\n${drawn} sheets drawn, ${LEVEL2.length - drawn} process(es) left primitive`);
console.log(errors === 0 ? "geometry OK" : `${errors} geometry problem(s)`);
process.exit(errors === 0 ? 0 : 1);
