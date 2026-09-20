/**
 * Draw MP-10 as the team drew it.
 *
 *   npx tsx scripts/diagrams/mp10-render.ts
 *
 * Same renderer as the corrected set, so the two sheets on the review
 * page are drawn by one pen and any difference between them is a
 * difference in the model, not in the drawing.
 *
 * Geometry problems are reported and do not stop the run: this sheet is
 * reproduced on purpose, flaws and all.
 */

import fs from "node:fs";
import path from "node:path";
import { drawActivity } from "./major-render";
import { DRAWN } from "./mp10";

const out = path.join(process.cwd(), "public", "diagrams");
const act = drawActivity(DRAWN);
fs.writeFileSync(path.join(out, "activity-mp-10-drawn.svg"), act.svg);

console.log(
  `\nas drawn  activity ${String(act.width).padStart(4)} x ${String(act.height).padStart(5)}`,
);
if (act.problems.length) {
  console.log("  geometry notes:");
  for (const p of act.problems) console.log(`   · ${p}`);
} else {
  console.log("  geometry OK");
}
