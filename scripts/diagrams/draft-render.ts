/**
 * Draw the team's corrected swimlane draft.
 *
 *   npx tsx scripts/diagrams/draft-render.ts
 *
 * Its own renderer rather than another mode of system-render.ts, because
 * the draft's format needs routing the other three sheets do not — a
 * decision per branch, merges fed from both sides, flow finals — and the
 * three working sheets should not change underneath anybody.
 *
 * The request was one sentence: lines must not run together, so a reader
 * can see where each one connects. That is checked, not eyeballed. After
 * routing, every segment of every line is tested against every box it
 * does not belong to, and against every segment of every other line; a
 * line through a box, or two lines along the same stretch, fails the
 * build.
 *
 * ── The routing rules, in the order they are tried ──────────────────
 *
 *   from a fork bar       straight down at the target's column
 *   into a fork bar       straight down at the source's column
 *   between lanes         out of the side, down the gap between columns,
 *                         across the gap above the target's row, into
 *                         the target's top off-centre — so it never lands
 *                         on the line coming down into the same box
 *   out of a decision,    out of the diamond's side point, across, then
 *   across columns        down into the target (or into a merge's side)
 *   into a merge,         down the source column, into the merge's side
 *   across columns        point — left branch left, right branch right
 *   into an action,       down the source column, into the action's side,
 *   across columns        so it cannot meet a line coming in from above
 *   same column           straight down
 */

import fs from "node:fs";
import path from "node:path";
import { DRAFT, type DNode } from "./draft";
import { PROCESSES } from "./model";
import { LEVEL2 } from "./level2";
import { roundedPath, arrowHead, type Pt } from "./route";

const FONT = "Arial, Helvetica, sans-serif";
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const M = {
  pad: 20,
  headH: 50,
  headSize: 24,
  colW: 162,
  actionW: 124,
  objectW: 124,
  size: 12,
  stateSize: 10,
  guardSize: 10,
  diamond: 12,
  dot: 8,
  bar: 6,
  rowGap: 58,
};

const textW = (s: string, size: number) => s.length * size * 0.56;

function wrap(s: string, width: number, size: number): string[] {
  const max = Math.max(4, Math.floor(width / (size * 0.56)));
  const out: string[] = [];
  let ln = "";
  for (const w of s.split(/\s+/)) {
    const next = ln ? `${ln} ${w}` : w;
    if (next.length > max && ln) {
      out.push(ln);
      ln = w;
    } else ln = next;
  }
  if (ln) out.push(ln);
  return out;
}

const text = (
  x: number,
  y: number,
  s: string,
  o: { size?: number; anchor?: string; weight?: string } = {},
) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${o.size ?? M.size}" font-weight="${o.weight ?? "normal"}" text-anchor="${o.anchor ?? "middle"}" fill="#000">${esc(s)}</text>`;

/* ─── Layout ─────────────────────────────────────────────────────────── */

const { lanes, nodes, edges } = DRAFT;

const laneStart = new Map<string, number>();
{
  let c = 0;
  for (const l of lanes) {
    laneStart.set(l.id, c);
    c += l.cols;
  }
}
const totalCols = lanes.reduce((s, l) => s + l.cols, 0);
const colX = (lane: string, col: number) =>
  M.pad + (laneStart.get(lane)! + col) * M.colW + M.colW / 2;

const heightOf = (n: DNode) => {
  switch (n.kind) {
    case "action":
      return Math.max(40, wrap(n.text!, M.actionW - 12, M.size).length * (M.size + 3) + 14);
    case "object":
      return wrap(`: ${n.text}`, M.objectW - 12, M.size).length * (M.size + 3) + M.stateSize + 18;
    case "decision":
    case "merge":
      return M.diamond * 2;
    case "fork":
      return M.bar;
    default:
      return M.dot * 2;
  }
};
const widthOf = (n: DNode) =>
  n.kind === "action" ? M.actionW : n.kind === "object" ? M.objectW : n.kind === "decision" || n.kind === "merge" ? M.diamond * 2 : M.dot * 2;

const rows = [...new Set(nodes.map((n) => n.row))].sort((a, b) => a - b);
const rowY = new Map<number, number>();
const rowTop = new Map<number, number>();
{
  let y = M.pad + M.headH + 26;
  for (const r of rows) {
    const h = Math.max(...nodes.filter((n) => n.row === r).map(heightOf));
    rowTop.set(r, y);
    rowY.set(r, y + h / 2);
    y += h + M.rowGap;
  }
}
const lastRow = rows[rows.length - 1];
const height =
  rowTop.get(lastRow)! + Math.max(...nodes.filter((n) => n.row === lastRow).map(heightOf)) + M.pad + 20;
const width = M.pad * 2 + totalCols * M.colW;

type Box = { n: DNode; x: number; y: number; w: number; h: number };
const box = new Map<string, Box>();
for (const n of nodes) {
  let w = widthOf(n);
  let x = colX(n.lane, n.col);
  if (n.kind === "fork") {
    const l = lanes.find((q) => q.id === n.lane)!;
    const c0 = n.span ? n.col : 0;
    const span = n.span ?? l.cols;
    const left = M.pad + (laneStart.get(n.lane)! + c0) * M.colW + 14;
    const right = M.pad + (laneStart.get(n.lane)! + c0 + span) * M.colW - 14;
    w = right - left;
    x = (left + right) / 2;
  }
  box.set(n.id, { n, x, y: rowY.get(n.row)!, w, h: heightOf(n) });
}

/* ─── Routing ────────────────────────────────────────────────────────── */

const problems: string[] = [];
const kindOf = (id: string) => box.get(id)!.n.kind;
const top = (b: Box): Pt => [b.x, b.y - b.h / 2];
const bottom = (b: Box): Pt => [b.x, b.y + b.h / 2];

/* Lanes a handoff leaves from share the gap beside their column, so each
   one gets its own offset in that gap. Handoffs landing on one row share
   the gap above it, so each gets its own height there. */
const gapUse = new Map<number, number>();
const bandUse = new Map<number, number>();

type Route = { from: string; to: string; pts: Pt[]; guard?: { at: Pt; anchor: string; label: string } };
const routes: Route[] = [];

/* A merge fed from the left and the right uses both side points, so the
   side a branch enters is decided by where it comes from. */
for (const ed of edges) {
  const f = box.get(ed.from);
  const t = box.get(ed.to);
  if (!f || !t) {
    problems.push(`edge ${ed.from} -> ${ed.to} names a node that does not exist`);
    continue;
  }
  const crossing = f.n.lane !== t.n.lane;
  const dir = Math.sign(t.x - f.x) || 1;
  let pts: Pt[];
  let guard: Route["guard"];

  if (f.n.kind === "fork") {
    pts = [[t.x, f.y + f.h / 2], top(t)];
  } else if (t.n.kind === "fork") {
    pts = [bottom(f), [f.x, t.y - t.h / 2]];
  } else if (crossing) {
    if (t.n.row <= f.n.row) {
      problems.push(`handoff ${ed.from} (row ${f.n.row}) -> ${ed.to} (row ${t.n.row}) runs backwards up the sheet`);
    }
    const boundary = f.x + dir * (M.colW / 2);
    const gk = gapUse.get(boundary) ?? 0;
    gapUse.set(boundary, gk + 1);
    /* Never on the boundary itself: at a lane edge that is the partition
       line, and a handoff drawn along it looks like part of the border.
       Each one steps back into its own column's margin instead. */
    const gx = boundary - dir * (7 + (gk % 2) * 7);
    const bk = bandUse.get(t.n.row) ?? 0;
    bandUse.set(t.n.row, bk + 1);
    const band = t.y - t.h / 2 - 16 - bk * 12;
    if (16 + bk * 12 > M.rowGap - 10) problems.push(`too many handoffs land on row ${t.n.row}`);
    const enter = t.x - dir * 34;
    pts = [[f.x + dir * (f.w / 2), f.y], [gx, f.y], [gx, band], [enter, band], [enter, t.y - t.h / 2]];
  } else if (f.n.kind === "decision" && Math.abs(f.x - t.x) > 1) {
    const side: Pt = [f.x + dir * M.diamond, f.y];
    if (t.n.kind === "merge") {
      /* Out of the side, across into the arm's column, down it, and back
         into the merge's side point from that arm. */
      const armX = f.x + dir * M.colW;
      pts = [side, [armX, f.y], [armX, t.y], [t.x + dir * M.diamond, t.y]];
    } else {
      pts = [side, [t.x, f.y], top(t)];
    }
    guard = {
      at: [side[0] + dir * 6, f.y - 6],
      anchor: dir > 0 ? "start" : "end",
      label: ed.guard ?? "",
    };
  } else if (t.n.kind === "merge" && Math.abs(f.x - t.x) > 1) {
    const s = Math.sign(f.x - t.x);
    pts = [bottom(f), [f.x, t.y], [t.x + s * M.diamond, t.y]];
  } else if (t.n.kind === "action" && Math.abs(f.x - t.x) > 1) {
    const s = Math.sign(f.x - t.x);
    pts = [bottom(f), [f.x, t.y], [t.x + s * (t.w / 2), t.y]];
  } else if (Math.abs(f.x - t.x) > 1) {
    const my = (f.y + f.h / 2 + t.y - t.h / 2) / 2;
    pts = [bottom(f), [f.x, my], [t.x, my], top(t)];
  } else if (
    nodes.some(
      (q) =>
        q.lane === f.n.lane &&
        q.col === f.n.col &&
        q.row > Math.min(f.n.row, t.n.row) &&
        q.row < Math.max(f.n.row, t.n.row),
    )
  ) {
    /* Same column, but something stands between — a rejected booking
       skipping past Send Meeting Link on its way to the merge. Drawn
       straight it runs through the box it skips and along the lines
       going into and out of it. So it steps out into the neighbouring
       column, whichever side is empty for those rows, and comes back
       into the target's side. */
    const free = (s: number) =>
      !nodes.some(
        (q) =>
          q.lane === f.n.lane &&
          q.col === f.n.col + s &&
          q.row >= f.n.row &&
          q.row <= t.n.row,
      );
    const s = free(1) ? 1 : -1;
    const armX = f.x + s * M.colW;
    const exit: Pt = f.n.kind === "decision" ? [f.x + s * M.diamond, f.y] : [f.x + s * (f.w / 2), f.y];
    const entryX = t.n.kind === "merge" || t.n.kind === "decision" ? t.x + s * M.diamond : t.x + s * (t.w / 2);
    pts = [exit, [armX, f.y], [armX, t.y], [entryX, t.y]];
    if (f.n.kind === "decision") {
      guard = { at: [exit[0] + s * 6, f.y - 6], anchor: s > 0 ? "start" : "end", label: ed.guard ?? "" };
    }
  } else {
    const into: Pt = t.n.kind === "merge" || t.n.kind === "decision" ? [t.x, t.y - M.diamond] : top(t);
    pts = [bottom(f), into];
    if (f.n.kind === "decision") {
      /* The straight branch's guard goes on the side away from the
         sideways branch, or the two labels land on the same spot. */
      const sibling = edges.find((q) => q.from === ed.from && q.to !== ed.to);
      const sb = sibling ? box.get(sibling.to) : undefined;
      /* Always right of the line and below the diamond. The sideways
         branch's label sits above its own horizontal, so the two never
         meet; and a label hung to the left ran into the next column and
         read as naming that column's line. */
      void sb;
      guard = {
        at: [f.x + 7, f.y + M.diamond + 14],
        anchor: "start",
        label: ed.guard ?? "",
      };
    }
  }
  routes.push({ from: ed.from, to: ed.to, pts, guard });
}

/* ─── The check the request asked for ────────────────────────────────── */

type Seg = { a: Pt; b: Pt; edge: string };
const segsOf = (r: Route): Seg[] =>
  r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, edge: `${r.from} -> ${r.to}` }));

const allSegs = routes.flatMap((r) => segsOf(r).map((s) => ({ ...s, r })));

/* A line may touch the two boxes it connects and nothing else. */
for (const s of allSegs) {
  const x0 = Math.min(s.a[0], s.b[0]);
  const x1 = Math.max(s.a[0], s.b[0]);
  const y0 = Math.min(s.a[1], s.b[1]);
  const y1 = Math.max(s.a[1], s.b[1]);
  for (const b of box.values()) {
    if (b.n.id === s.r.from || b.n.id === s.r.to) continue;
    const bx0 = b.x - b.w / 2 - 2;
    const bx1 = b.x + b.w / 2 + 2;
    const by0 = b.y - b.h / 2 - 2;
    const by1 = b.y + b.h / 2 + 2;
    if (x1 > bx0 && x0 < bx1 && y1 > by0 && y0 < by1) {
      problems.push(`${s.edge} runs through ${b.n.id}`);
    }
  }
}

/* A vertical line sitting on a lane border reads as part of the border. */
{
  const borders = lanes.map((l) => M.pad + laneStart.get(l.id)! * M.colW);
  borders.push(M.pad + totalCols * M.colW);
  for (const s of allSegs) {
    if (Math.abs(s.a[0] - s.b[0]) > 0.5) continue;
    if (borders.some((bx) => Math.abs(bx - s.a[0]) < 3)) problems.push(`${s.edge} runs along a lane border`);
  }
}

/* No two lines along the same stretch, which is exactly what makes a
   reader lose track of which end belongs to which. */
for (let i = 0; i < allSegs.length; i++) {
  for (let j = i + 1; j < allSegs.length; j++) {
    const p = allSegs[i];
    const q = allSegs[j];
    if (p.r === q.r) continue;
    const pv = Math.abs(p.a[0] - p.b[0]) < 0.5;
    const qv = Math.abs(q.a[0] - q.b[0]) < 0.5;
    if (pv !== qv) continue;
    if (pv) {
      if (Math.abs(p.a[0] - q.a[0]) > 1.5) continue;
      const lo = Math.max(Math.min(p.a[1], p.b[1]), Math.min(q.a[1], q.b[1]));
      const hi = Math.min(Math.max(p.a[1], p.b[1]), Math.max(q.a[1], q.b[1]));
      if (hi - lo > 2) problems.push(`${p.edge} and ${q.edge} run along the same vertical`);
    } else {
      if (Math.abs(p.a[1] - q.a[1]) > 1.5) continue;
      const lo = Math.max(Math.min(p.a[0], p.b[0]), Math.min(q.a[0], q.b[0]));
      const hi = Math.min(Math.max(p.a[0], p.b[0]), Math.max(q.a[0], q.b[0]));
      if (hi - lo > 2) problems.push(`${p.edge} and ${q.edge} run along the same horizontal`);
    }
  }
}

/* ─── The model's own shape ──────────────────────────────────────────── */

{
  const seat = new Map<string, string>();
  for (const n of nodes) {
    const k = `${n.lane}|${n.row}|${n.col}`;
    if (n.kind !== "fork" && seat.has(k)) problems.push(`${n.id} and ${seat.get(k)} share a cell`);
    seat.set(k, n.id);
  }
  for (const n of nodes) {
    const outs = edges.filter((e) => e.from === n.id);
    const ins = edges.filter((e) => e.to === n.id);
    if (n.kind === "decision") {
      if (outs.length < 2) problems.push(`decision ${n.id} has only ${outs.length} branch`);
      for (const e of outs) if (!e.guard) problems.push(`branch ${e.from} -> ${e.to} has no guard`);
    }
    if (n.kind === "merge" && ins.length < 2) problems.push(`merge ${n.id} has only ${ins.length} input`);
    if (n.kind === "final" && outs.length) problems.push(`flow final ${n.id} has an outgoing edge`);
    if (n.kind !== "start" && ins.length === 0) problems.push(`${n.id} cannot be reached`);
    if (n.kind !== "final" && n.kind !== "action" && n.kind !== "object" && outs.length === 0) {
      problems.push(`${n.id} leads nowhere`);
    }
  }
}

/* Names that are not on a data flow sheet are allowed on a summary
   swimlane, but they are listed so nobody is surprised by them at the
   defence. */
const dfdNames = new Set<string>([
  ...PROCESSES.map((p) => p.name.toLowerCase()),
  ...LEVEL2.flatMap((d) => d.subs.map((s) => s.name.toLowerCase())),
  "log in to the web system",
]);
const flowNames = new Set(PROCESSES.flatMap((p) => [...p.left, ...p.right].map((f) => f.label.toLowerCase())));
export const OFF_DFD = [
  ...new Set(
    nodes
      .filter(
        (n) =>
          (n.kind === "action" && !dfdNames.has(n.text!.toLowerCase())) ||
          (n.kind === "object" && !flowNames.has(n.text!.toLowerCase())),
      )
      .map((n) => (n.kind === "object" ? `: ${n.text}` : n.text!)),
  ),
];

/* ─── Drawing ────────────────────────────────────────────────────────── */

const parts: string[] = [];
const top_: string[] = [];

parts.push(`<rect width="${width}" height="${height}" fill="#fff"/>`);
for (const l of lanes) {
  const x = M.pad + laneStart.get(l.id)! * M.colW;
  const w = l.cols * M.colW;
  parts.push(`<rect x="${x}" y="${M.pad}" width="${w}" height="${height - M.pad * 2}" fill="#fff" stroke="#000" stroke-width="1.2"/>`);
  parts.push(`<line x1="${x}" y1="${M.pad + M.headH}" x2="${x + w}" y2="${M.pad + M.headH}" stroke="#000" stroke-width="1.2"/>`);
  parts.push(text(x + w / 2, M.pad + M.headH / 2 + M.headSize / 3, l.name, { size: M.headSize, weight: "bold" }));
}

for (const r of routes) {
  const head = arrowHead(r.pts[r.pts.length - 2], r.pts[r.pts.length - 1], 6);
  parts.push(`<path d="${roundedPath(r.pts, 5)}" fill="none" stroke="#000" stroke-width="1"/>${head}`);
  if (r.guard && r.guard.label) {
    top_.push(
      text(r.guard.at[0], r.guard.at[1], `[${r.guard.label}]`, {
        size: M.guardSize,
        anchor: r.guard.anchor,
      }),
    );
  }
}

for (const b of box.values()) {
  const n = b.n;
  if (n.kind === "start") {
    top_.push(`<circle cx="${b.x}" cy="${b.y}" r="${M.dot}" fill="#000"/>`);
  } else if (n.kind === "final") {
    const r = M.dot + 1;
    const k = r * 0.68;
    top_.push(`<circle cx="${b.x}" cy="${b.y}" r="${r}" fill="#fff" stroke="#000" stroke-width="1.2"/>`);
    top_.push(`<path d="M ${b.x - k} ${b.y - k} L ${b.x + k} ${b.y + k} M ${b.x + k} ${b.y - k} L ${b.x - k} ${b.y + k}" stroke="#000" stroke-width="1.2"/>`);
  } else if (n.kind === "fork") {
    top_.push(`<rect x="${b.x - b.w / 2}" y="${b.y - M.bar / 2}" width="${b.w}" height="${M.bar}" fill="#000"/>`);
  } else if (n.kind === "decision" || n.kind === "merge") {
    const d = M.diamond;
    top_.push(`<path d="M ${b.x} ${b.y - d} L ${b.x + d} ${b.y} L ${b.x} ${b.y + d} L ${b.x - d} ${b.y} Z" fill="#fff" stroke="#000" stroke-width="1.2"/>`);
  } else if (n.kind === "action") {
    top_.push(`<rect x="${b.x - b.w / 2}" y="${b.y - b.h / 2}" width="${b.w}" height="${b.h}" rx="12" fill="#fff" stroke="#000" stroke-width="1.2"/>`);
    const lines = wrap(n.text!, M.actionW - 12, M.size);
    const lead = M.size + 3;
    const y0 = b.y - ((lines.length - 1) * lead) / 2 + M.size / 3;
    lines.forEach((ln, i) => top_.push(text(b.x, y0 + i * lead, ln, { weight: "bold" })));
  } else {
    top_.push(`<rect x="${b.x - b.w / 2}" y="${b.y - b.h / 2}" width="${b.w}" height="${b.h}" fill="#fff" stroke="#000" stroke-width="1.2"/>`);
    const lines = wrap(`: ${n.text}`, M.objectW - 12, M.size);
    const lead = M.size + 3;
    const y0 = b.y - b.h / 2 + 9 + M.size * 0.8;
    lines.forEach((ln, i) => top_.push(text(b.x, y0 + i * lead, ln, { weight: "bold" })));
    top_.push(text(b.x, y0 + lines.length * lead + 1, `[${n.state}]`, { size: M.stateSize }));
  }
}

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
  parts.join("") +
  top_.join("") +
  `</svg>`;

const outDir = path.join(process.cwd(), "public", "diagrams");
fs.mkdirSync(outDir, { recursive: true });

/* Run as a script, write and report. Imported by the page, stay quiet. */
if (process.argv[1] && path.basename(process.argv[1]).startsWith("draft-render")) {
  fs.writeFileSync(path.join(outDir, "activity-draft.svg"), svg);
  for (const p of problems) console.log(`  x ${p}`);
  console.log(`draft  ${nodes.length} nodes  ${routes.length} lines  ${Math.round(width)} x ${Math.round(height)}`);
  if (OFF_DFD.length) console.log(`       not on a DFD sheet: ${OFF_DFD.join(", ")}`);
  console.log(problems.length === 0 ? "\nno line crosses a box, no two lines share a stretch" : `\n${problems.length} problem(s)`);
  process.exit(problems.length === 0 ? 0 : 1);
}
