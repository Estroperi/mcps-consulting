/**
 * Emit the context diagram and the level-1 DFD as SVG.
 *
 *   npx tsx scripts/diagrams/render.ts
 *
 * Both go through sheet.ts, the same engine level 2 uses, so all sixteen
 * diagrams read as one document: entities on the left, boxes down the
 * middle, stores on the right, one traceable line per flow with its
 * label sitting in a break in that line.
 *
 * The context diagram is the same layout with a single box and no
 * stores. Drawing it any other way meant a second set of conventions for
 * the reader to learn on the first page of the chapter.
 */

import fs from "node:fs";
import path from "node:path";
import { ENTITIES, STORES, PROCESSES, type Flow } from "./model";
import { renderSheet, checkSheet, checkBounds, type SheetNode } from "./sheet";

/**
 * Level 0 is level 1 with the fifteen processes collapsed into one.
 *
 * Which means its flows are level 1's entity flows, de-duplicated: the
 * same login credentials reaching three different processes crosses the
 * system boundary once, and drawing it three times would say the
 * customer logs in three times.
 */
function contextNode(): SheetNode {
  const seen = new Set<string>();
  const left: Flow[] = [];
  for (const p of PROCESSES) {
    for (const f of p.left) {
      const k = `${f.with}|${f.dir}|${f.label}`;
      if (seen.has(k)) continue;
      seen.add(k);
      left.push(f);
    }
  }
  // Each entity's flows together, in the entities' own order: with the
  // processes in their own order instead, a customer flow of 10.0 comes
  // after the admin's flows of the same process and the two bundles cross.
  left.sort(
    (a, b) =>
      ENTITIES.findIndex((e) => e.id === a.with) - ENTITIES.findIndex((e) => e.id === b.with),
  );
  return {
    num: "0",
    name: "A Web-Based Consultancy Management System featuring AI-Assisted Client and Project Operations for MCPS Consulting",
    left,
    right: [],
  };
}

/** Flows must point at something that exists, and stores must be used. */
function check(): string[] {
  const problems: string[] = [];
  const entityIds = new Set<string>(ENTITIES.map((e) => e.id));
  const storeIds = new Set(STORES.map((s) => s.id));

  for (const p of PROCESSES) {
    for (const f of p.left) {
      if (!entityIds.has(f.with)) problems.push(`${p.num}: unknown entity "${f.with}"`);
    }
    for (const f of p.right) {
      if (!storeIds.has(f.with)) problems.push(`${p.num}: unknown store "${f.with}"`);
    }
    if (p.left.length === 0) problems.push(`${p.num}: touches no entity`);
    if (p.right.length === 0) problems.push(`${p.num}: touches no store`);
  }

  for (const s of STORES) {
    const used = PROCESSES.some((p) => p.right.some((f) => f.with === s.id));
    if (!used) problems.push(`store ${s.id} (${s.name}) is never used`);
  }

  // A store nothing ever writes to is a store whose contents arrived by
  // magic, which is the first thing a panel asks about.
  for (const s of STORES) {
    const written = PROCESSES.some((p) =>
      p.right.some((f) => f.with === s.id && f.dir === "out"),
    );
    if (!written) problems.push(`store ${s.id} (${s.name}) is read but never written`);
  }

  return problems;
}

const outDir = path.join(process.cwd(), "public", "diagrams");
fs.mkdirSync(outDir, { recursive: true });

// Tighter attachment spacing on the context diagram: one box carries
// every flow in the system, and at level-1 spacing it would be taller
// than the page it has to print on.
const l0 = renderSheet({ subs: [contextNode()] }, { attachGap: 11 });
const l1 = renderSheet({ subs: PROCESSES });

const problems = [
  ...check(),
  ...checkSheet({ subs: [contextNode()] }, "level 0", { attachGap: 11 }),
  ...checkSheet({ subs: PROCESSES }, "level 1"),
  ...checkBounds(l0.svg, l0.width, l0.height, "level 0"),
  ...checkBounds(l1.svg, l1.width, l1.height, "level 1"),
];
for (const p of problems) console.log(`  x ${p}`);

fs.writeFileSync(path.join(outDir, "dfd-level0.svg"), l0.svg);
fs.writeFileSync(path.join(outDir, "dfd-level1.svg"), l1.svg);

const flows = PROCESSES.reduce((n, p) => n + p.left.length + p.right.length, 0);
console.log(`\nlevel 0  ${Math.round(l0.width)} x ${Math.round(l0.height)}`);
console.log(`level 1  ${Math.round(l1.width)} x ${Math.round(l1.height)}   ${PROCESSES.length} processes, ${flows} flows`);
console.log(problems.length === 0 ? "\ngeometry OK" : `\n${problems.length} problem(s)`);
process.exit(problems.length === 0 ? 0 : 1);
