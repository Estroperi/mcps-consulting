/**
 * Draw the system-wide activity and sequence diagrams.
 *
 *   npx tsx scripts/diagrams/system-render.ts
 *
 * Black on white, Arial, like every other diagram in the chapter.
 *
 * The activity diagram is a swimlane with three partitions and vertical
 * lanes, flow running down the page. Each lane is divided into columns
 * so a fork can put its branches side by side, and every node sits on a
 * row from a grid shared by all three lanes — which is what makes a
 * handoff between partitions draw as one clean horizontal instead of a
 * diagonal nobody can follow.
 */

import fs from "node:fs";
import path from "node:path";
import {
  SYSTEM_ACTIVITY,
  SYSTEM_SEQUENCE,
  SEQ_LIFELINES,
  checkVocabulary,
} from "./system";
import { DETAILED_ACTIVITY, checkDetailed } from "./system2";
import { TEAM_ACTIVITY, checkTeamVocabulary } from "./system-team";
import { FIVE_LANE_ACTIVITY, checkFiveLane } from "./system3";
import { roundedPath, arrowHead, type Pt } from "./route";

const FONT = "Arial, Helvetica, sans-serif";
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const textW = (s: string, size: number) => s.length * size * 0.56;

function text(
  x: number,
  y: number,
  s: string,
  o: { size?: number; anchor?: string; weight?: string } = {},
) {
  const { size = 9, anchor = "start", weight = "normal" } = o;
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="#000">${esc(s)}</text>`;
}

function wrap(s: string, width: number, size: number): string[] {
  const max = Math.max(4, Math.floor(width / (size * 0.56)));
  const out: string[] = [];
  let line = "";
  for (const w of s.split(/\s+/)) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > max && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

function centred(cx: number, cy: number, s: string, w: number, size: number, weight = "normal") {
  const lines = wrap(s, w, size);
  const lead = size + 2;
  const top = cy - ((lines.length - 1) * lead) / 2;
  return lines
    .map((l, i) => text(cx, top + i * lead + size / 3, l, { size, anchor: "middle", weight }))
    .join("");
}

const box = (x: number, y: number, w: number, h: number, rx = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="#fff" stroke="#000" stroke-width="1"/>`;

const lineEl = (x1: number, y1: number, x2: number, y2: number, dash = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="1"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;

function edgePath(pts: Pt[], dash = "") {
  const head = arrowHead(pts[pts.length - 2], pts[pts.length - 1], 6);
  return `<path d="${roundedPath(pts, 5)}" fill="none" stroke="#000" stroke-width="1"${dash ? ` stroke-dasharray="${dash}"` : ""}/>${head}`;
}

/* ─── Activity ───────────────────────────────────────────────────────── */

/**
 * The type is sized against the width of the whole sheet, not against
 * the box it sits in.
 *
 * This diagram is seventeen columns wide however it is drawn, so it
 * always reaches the page shrunk to fit — and what a reader ends up
 * with is the font divided by that shrink. Making the text bigger and
 * the columns wider in the same proportion changes nothing at all; the
 * only thing that helps is text that is bigger *relative to the total
 * width*. So the columns are narrower than before and the type is
 * nearly twice the size, and the long names take an extra line inside
 * their box rather than a wider box.
 */
const BASE = {
  pad: 24,
  colW: 148,
  headH: 40,
  rowGap: 68,
  actionW: 132,
  actionH: 52,
  objectW: 132,
  objectH: 46,
  decision: 17,
  node: 15,
  bar: 8,
  size: 14,
  /** The lane names, and the state under an object node. */
  headSize: 19,
  stateSize: 11.5,
};
const A = BASE;

type Model = typeof SYSTEM_ACTIVITY;
type Metrics = typeof A;

function drawActivity(
  model: Model,
  over: Partial<Metrics> = {},
): { svg: string; width: number; height: number; problems: string[] } {
  const A = { ...BASE, ...over };
  const problems: string[] = [];
  const { lanes, nodes, edges } = model;

  const laneX = new Map<string, number>();
  let x = A.pad;
  for (const l of lanes) {
    laneX.set(l.id, x);
    x += l.cols * A.colW;
  }
  const width = x + A.pad;

  const laneOf = (id: string) => lanes.find((l) => l.id === id)!;
  const cx = (nd: { lane: string; col: number }) =>
    (laneX.get(nd.lane) ?? A.pad) + nd.col * A.colW + A.colW / 2;

  const heightOf = (nd: (typeof nodes)[number]) =>
    nd.kind === "action"
      ? Math.max(A.actionH, wrap(nd.text ?? "", A.actionW - 12, A.size).length * (A.size + 2) + 16)
      : nd.kind === "object"
        ? Math.max(
            A.objectH,
            wrap(`: ${nd.text ?? ""}`, A.objectW - 12, A.size).length * (A.size + 2) +
              (nd.state ? A.stateSize + 6 : 0) +
              16,
          )
        : nd.kind === "decision"
          ? A.decision * 2
          : nd.kind === "fork" || nd.kind === "join"
            ? A.bar
            : A.node;

  /* Rows are as tall as the tallest thing in them, not all the height of
     an action box. A row that only carries a handoff object was costing
     a full band of empty page in the other two lanes. */
  const rows = [...new Set(nodes.map((nd) => nd.row))].sort((a, b) => a - b);
  const rowY = new Map<number, number>();
  const rowTop = new Map<number, number>();
  let y = A.pad + A.headH + 34;
  for (const r of rows) {
    const tall = Math.max(...nodes.filter((nd) => nd.row === r).map(heightOf));
    rowY.set(r, y + tall / 2);
    rowTop.set(r, y);
    y += tall + A.rowGap;
  }
  /** The middle of the empty band above a row. */
  const gapAbove = (r: number) => (rowTop.get(r) ?? 0) - A.rowGap / 2;
  const height = y - A.rowGap + A.pad + 16;

  const pos = new Map<string, { x: number; y: number; h: number; w: number }>();
  for (const nd of nodes) {
    const h = heightOf(nd);
    const w = nd.kind === "action" ? A.actionW : nd.kind === "object" ? A.objectW : h;
    pos.set(nd.id, { x: cx(nd), y: rowY.get(nd.row)!, h, w });
  }

  const parts: string[] = [];
  const labels: string[] = [];

  type R = { id: string; x0: number; y0: number; x1: number; y1: number };
  const rects: R[] = nodes.map((nd) => {
    const p = pos.get(nd.id)!;
    if (nd.kind === "fork" || nd.kind === "join") {
      const lx = laneX.get(nd.lane)!;
      const sc = nd.spanFrom ?? nd.col;
      const x0 = nd.span ? lx + sc * A.colW + 10 : lx + 24;
      const x1 = nd.span ? lx + (sc + nd.span) * A.colW - 10 : lx + laneOf(nd.lane).cols * A.colW - 24;
      return { id: nd.id, x0, y0: p.y - A.bar / 2, x1, y1: p.y + A.bar / 2 };
    }
    return { id: nd.id, x0: p.x - p.w / 2, y0: p.y - p.h / 2, x1: p.x + p.w / 2, y1: p.y + p.h / 2 };
  });

  /* Lanes. */
  for (const l of lanes) {
    const lx = laneX.get(l.id)!;
    const lw = l.cols * A.colW;
    parts.push(box(lx, A.pad, lw, A.headH));
    parts.push(centred(lx + lw / 2, A.pad + A.headH / 2, l.name, lw - 12, A.headSize, "bold"));
    parts.push(box(lx, A.pad + A.headH, lw, height - A.pad - A.headH));
  }

  /* Flow inside a partition runs down the page, so those edges leave the
     bottom of a box and enter the top of the next. A handoff to another
     partition is a different thing and reads as a different thing: it
     leaves the side and arrives at the side, so the eye follows it
     across rather than mistaking it for the next step down. */
  const laneIndex = new Map(lanes.map((l, i) => [l.id, i]));
  const laneOfNode = new Map(nodes.map((nd) => [nd.id, nd.lane]));
  const kindOf = new Map(nodes.map((nd) => [nd.id, nd.kind]));
  const rowOf = new Map(nodes.map((nd) => [nd.id, nd.row]));

  /* A handoff runs along the band above the row it lands on. Two that
     land on the same row would therefore be drawn along the same line,
     and where their spans overlap the reader sees one line and cannot
     tell which end belongs to which. Each gets its own height in the
     band instead. */
  const lane = new Map<string, number>();
  const joinLane = new Map<string, number>();
  const perJoin = new Map<string, number>();
  for (const ed of edges) {
    if (kindOf.get(ed.to) !== "join") continue;
    if (laneIndex.get(laneOfNode.get(ed.from)!) === laneIndex.get(laneOfNode.get(ed.to)!)) continue;
    const k = perJoin.get(ed.to) ?? 0;
    perJoin.set(ed.to, k + 1);
    joinLane.set(`${ed.from}|${ed.to}`, k);
  }
  const within = new Map<string, number>();
  const perRow = new Map<number, number>();
  const perTarget = new Map<string, number>();
  for (const ed of edges) {
    const sameLane = laneIndex.get(laneOfNode.get(ed.from)!) === laneIndex.get(laneOfNode.get(ed.to)!);
    if (sameLane) {
      if (kindOf.get(ed.from) === "fork" || kindOf.get(ed.to) === "join") continue;
      const k = perTarget.get(ed.to) ?? 0;
      perTarget.set(ed.to, k + 1);
      within.set(`${ed.from}|${ed.to}`, k);
      continue;
    }
    const r = rowOf.get(ed.to)!;
    const k = perRow.get(r) ?? 0;
    perRow.set(r, k + 1);
    lane.set(`${ed.from}|${ed.to}`, k);
  }

  /* Two handoffs out of the same side of one box would leave from the same
     point and run down the same margin, and read as one line. Each gets
     its own exit and margin, the nearer target on the outside. */
  const outSlot = new Map<string, number>();
  {
    const groups = new Map<string, { ed: (typeof edges)[number]; row: number }[]>();
    for (const ed of edges) {
      if (laneIndex.get(laneOfNode.get(ed.from)!) === laneIndex.get(laneOfNode.get(ed.to)!)) continue;
      const fx = laneIndex.get(laneOfNode.get(ed.from)!)!;
      const tx = laneIndex.get(laneOfNode.get(ed.to)!)!;
      const key = `${ed.from}|${tx > fx ? 1 : -1}`;
      groups.set(key, [...(groups.get(key) ?? []), { ed, row: rowOf.get(ed.to)! }]);
    }
    for (const list of groups.values()) {
      list.sort((p, q) => p.row - q.row).forEach((x, j) => outSlot.set(`${x.ed.from}|${x.ed.to}`, j));
    }
  }

  const drawnEdges: { ed: (typeof edges)[number]; pts: Pt[] }[] = [];
  type Anchor = "start" | "middle" | "end";
  const pendingGuards: { ed: (typeof edges)[number]; cands: [Pt, Anchor][] }[] = [];
  const guardBoxes: { x: number; y: number; w: number; h: number; s: string }[] = [];
  const addEdge = (ed: (typeof edges)[number], pts: Pt[]) => {
    drawnEdges.push({ ed, pts });
    return edgePath(pts);
  };
  for (const ed of edges) {
    const f = pos.get(ed.from);
    const t = pos.get(ed.to);
    if (!f || !t) {
      problems.push(`activity: edge ${ed.from} → ${ed.to} has no position`);
      continue;
    }
    const crossing =
      laneIndex.get(laneOfNode.get(ed.from)!) !== laneIndex.get(laneOfNode.get(ed.to)!);

    let pts: Pt[];
    let guardAt: Pt;
    let anchor: "start" | "middle" | "end";

    /* A fork bar is one node the width of the lane, so a branch leaves it
       directly above its own column rather than from the bar's midpoint.
       Drawn from the midpoint, seven branches fan out through the same
       strip of page and the reader cannot tell which drop belongs to
       which. A join is the same in reverse. */
    const guard = (at: Pt, a: Anchor, more: [Pt, Anchor][] = []) => {
      if (ed.guard) pendingGuards.push({ ed, cands: [[at, a], ...more] });
    };

    if (kindOf.get(ed.from) === "fork") {
      parts.push(addEdge(ed, [[t.x, f.y + f.h / 2], [t.x, t.y - t.h / 2]]));
      guard([t.x - 6, f.y + 20], "end");
      continue;
    }
    if (kindOf.get(ed.to) === "join" && crossing) {
      /* A branch that finished in the System or Database lane still has
         to reach the join of the lane it belongs to. Down its own
         column first, then along a band above the join bar, then into
         the bar — each on its own height and its own entry point, or
         several of them arrive on one line and the reader cannot tell
         which branch finished. */
      const k = joinLane.get(`${ed.from}|${ed.to}`) ?? 0;
      const band = t.y - t.h / 2 - 22 - k * 13;
      const enter = (laneX.get(laneOfNode.get(ed.to)!) ?? A.pad) + 30 + k * 46;
      parts.push(
        addEdge(ed, [
          [f.x, f.y + f.h / 2],
          [f.x, band],
          [enter, band],
          [enter, t.y - t.h / 2],
        ]),
      );
      guard([f.x + 9, f.y + f.h / 2 + 15], "start");
      continue;
    }
    if (kindOf.get(ed.to) === "join") {
      /* A decision that skips straight to the join has to get past the
         rest of its own branch on the way down. Drawn straight it runs
         through every box below it and reads as feeding them. */
      const inTheWay = nodes.some((nd) => {
        const q = pos.get(nd.id)!;
        return (
          nd.id !== ed.from &&
          Math.abs(q.x - f.x) < 0.5 &&
          q.y > f.y &&
          q.y < t.y
        );
      });
      if (inTheWay) {
        const gx = f.x + A.actionW / 2 + 14;
        const out = f.y + f.h / 2 + 12;
        parts.push(addEdge(ed, [
          [f.x, f.y + f.h / 2], [f.x, out], [gx, out],
          [gx, t.y - t.h / 2 - 14], [f.x, t.y - t.h / 2 - 14], [f.x, t.y - t.h / 2],
        ]));
      } else {
        parts.push(addEdge(ed, [[f.x, f.y + f.h / 2], [f.x, t.y - t.h / 2]]));
      }
      /* Right of the line, because a decision whose other branch is an
         ordinary edge already has a guard sitting to the left of it. */
      guard([f.x + 9, f.y + f.h / 2 + 15], "start");
      continue;
    }

    /* A decision's two branches often sit in the same column, one under
       the other. The far one has to get past the near one: drawn
       straight it runs through the box it is skipping, and the two
       guards land on the same spot so only the second is readable. */
    const blocked =
      Math.abs(f.x - t.x) < 0.5 &&
      !crossing &&
      nodes.some((nd) => {
        const q = pos.get(nd.id)!;
        return (
          nd.id !== ed.from &&
          nd.id !== ed.to &&
          Math.abs(q.x - f.x) < 0.5 &&
          q.y > Math.min(f.y, t.y) &&
          q.y < Math.max(f.y, t.y)
        );
      });
    if (blocked) {
      const gx = f.x + A.actionW / 2 + 14;
      const out = f.y + f.h / 2 + 12;
      const back = t.y - t.h / 2 - 14;
      parts.push(addEdge(ed, [
        [f.x, f.y + f.h / 2], [f.x, out], [gx, out],
        [gx, back], [t.x, back], [t.x, t.y - t.h / 2],
      ]));
      guard([f.x + 9, out + 15], "start", [[[f.x - 9, out + 15], "end"], [[gx + 6, back - 4], "start"]]);
      continue;
    }

    if (crossing) {
      /* Out of the side, into the column's own margin, along the gap
         above the target row, then down into the target's top.
         
         The long run has to happen somewhere, and the only place it
         crosses nothing is the band between two rows: every box sits on
         a row, so the gaps are empty the whole width of the page. Run it
         at either end's own height instead and it goes straight through
         whatever the other two lanes have on that row. */
      const dir = t.x > f.x ? 1 : -1;
      const j = outSlot.get(`${ed.from}|${ed.to}`) ?? 0;
      const from: Pt = [f.x + dir * (f.w / 2), f.y - j * 8];
      /* In the gap between this column and the next, not on the edge of
         the boxes below, where it read as their border. */
      const margin = f.x + dir * (A.colW / 2 - 2 + j * 4);
      /* At the edge of its lane that gap is the partition line itself, so
         the line leaves from the bottom of the box instead, off to the
         side it is going, clear of the box's own line down the middle. */
      const fl = laneOfNode.get(ed.from)!;
      const l0 = laneX.get(fl)!;
      const l1 = l0 + laneOf(fl).cols * A.colW;
      const atEdge = margin < l0 + 6 || margin > l1 - 6;
      /* Stacked upwards from just above the target, so an extra handoff
         never pushes a line down into the box it is aiming at. The band
         is one rowGap tall, and the last 8px of it belong to the row
         above. */
      const step = 13;
      const k = lane.get(`${ed.from}|${ed.to}`) ?? 0;
      if (12 + k * step > A.rowGap - 8) {
        problems.push(`activity: too many handoffs land on row ${rowOf.get(ed.to)} to fit above it`);
      }
      const band = t.y - t.h / 2 - 12 - k * step;
      /* Into the target on the side it comes from, so it never cuts
         across the target's own line coming down into its middle. */
      const enter = t.x - dir * 30;
      const bx = f.x + dir * (30 + j * 8);
      pts = atEdge
        ? [[bx, f.y + f.h / 2], [bx, band], [enter, band], [enter, t.y - t.h / 2]]
        : [from, [margin, from[1]], [margin, band], [enter, band], [enter, t.y - t.h / 2]];
      guardAt = [((atEdge ? bx : margin) + enter) / 2, band - 5];
      anchor = "middle";
    } else {
      const down = t.y >= f.y;
      const from: Pt = [f.x, f.y + (down ? f.h / 2 : -f.h / 2)];
      const to: Pt = [t.x, t.y - (down ? t.h / 2 : -t.h / 2)];
      const same = Math.abs(f.x - t.x) < 0.5;
      /* Two edges that step across into the same box from the same row
         would take the same line across and be drawn on top of each
         other, so they cross at different heights. */
      const my =
        ed.atRow !== undefined
          ? gapAbove(ed.atRow)
          : (from[1] + to[1]) / 2 - (within.get(`${ed.from}|${ed.to}`) ?? 0) * 10;
      pts = same ? [from, to] : [from, [f.x, my], [t.x, my], to];
      guardAt = same ? [f.x - 6, from[1] + 15] : [(f.x + t.x) / 2, my - 4];
      anchor = same ? "end" : "middle";
    }
    parts.push(addEdge(ed, pts));
    {
      const a0 = pts[0];
      const z = pts[pts.length - 1];
      const alt: [Pt, "start" | "middle" | "end"][] =
        pts.length === 2
          ? [
              [[a0[0] + 6, a0[1] + 15], "start"],
              [[a0[0] - 6, z[1] - 8], "end"],
              [[a0[0] + 6, z[1] - 8], "start"],
            ]
          : [
              [[pts[1][0] + (pts[2][0] > pts[1][0] ? 8 : -8), pts[1][1] - 4], pts[2][0] > pts[1][0] ? "start" : "end"],
              [[pts[2][0] + (pts[2][0] > pts[1][0] ? -8 : 8), pts[2][1] - 4], pts[2][0] > pts[1][0] ? "end" : "start"],
              [[(pts[1][0] + pts[2][0]) / 2, pts[1][1] + 15], "middle"],
              [[z[0] + 6, z[1] - 6], "start"],
              [[z[0] - 6, z[1] - 6], "end"],
            ];
      guard(guardAt, anchor, alt);
    }
  }

  /* Guards, now that every line is drawn: the first candidate spot that
     covers no box, no other guard and no line but the guard's own. */
  const crossesBox = (b: { x: number; y: number; w: number; h: number }, a: Pt, c: Pt) => {
    if (Math.abs(a[0] - c[0]) < 0.01) {
      const lo = Math.min(a[1], c[1]);
      const hi = Math.max(a[1], c[1]);
      return a[0] > b.x && a[0] < b.x + b.w && hi > b.y && lo < b.y + b.h;
    }
    if (Math.abs(a[1] - c[1]) < 0.01) {
      const lo = Math.min(a[0], c[0]);
      const hi = Math.max(a[0], c[0]);
      return a[1] > b.y && a[1] < b.y + b.h && hi > b.x && lo < b.x + b.w;
    }
    return false;
  };
  const coversLine = (b: { x: number; y: number; w: number; h: number }, own: (typeof edges)[number]) =>
    drawnEdges.some(
      (d) => d.ed !== own && d.pts.some((p, i) => i > 0 && crossesBox(b, d.pts[i - 1], p)),
    );
  for (const { ed, cands } of pendingGuards) {
    const label = `[${ed.guard}]`;
    const w = textW(label, A.size);
    const boxAt = (p: Pt, an: Anchor) => {
      const bx = an === "end" ? p[0] - w : an === "middle" ? p[0] - w / 2 : p[0];
      return { x: bx - 2, y: p[1] - A.size + 2, w: w + 4, h: A.size + 2, s: label };
    };
    // A guard stays inside its own partition: past the sheet's edge it is
    // cut off, and across a partition line it reads as the other lane's.
    const laneId = laneOfNode.get(ed.from)!;
    const lane0 = laneX.get(laneId)! + 4;
    const lane1 = laneX.get(laneId)! + laneOf(laneId).cols * A.colW - 4;
    const inLane = (b: { x: number; w: number }) => b.x >= lane0 && b.x + b.w <= lane1;
    const free = (b: { x: number; y: number; w: number; h: number }) =>
      inLane(b) &&
      !rects.some((r) => b.x < r.x1 && r.x0 < b.x + b.w && b.y < r.y1 && r.y0 < b.y + b.h) &&
      !guardBoxes.some((g) => b.x < g.x + g.w && g.x < b.x + b.w && b.y < g.y + g.h && g.y < b.y + b.h) &&
      !coversLine(b, ed);
    let [at, a] = cands[0];
    for (const [p, an] of cands) {
      if (free(boxAt(p, an))) {
        at = p;
        a = an;
        break;
      }
    }
    const box0 = boxAt(at, a);
    if (coversLine(box0, ed)) problems.push(`activity: guard "${label}" covers another line`);
    if (!inLane(box0)) problems.push(`activity: guard "${label}" runs out of its partition`);
    guardBoxes.push(box0);
    const x0 = box0.x + 2;
    labels.push(`<rect x="${x0 - 3}" y="${at[1] - A.size + 1}" width="${w + 6}" height="${A.size + 3}" fill="#fff"/>`);
    labels.push(text(at[0], at[1], label, { size: A.size, anchor: a }));
  }

  /* Two lines may cross but never run along each other, unless they
     share an end (branches leaving one decision, flows into one box). */
  for (let i = 0; i < drawnEdges.length; i++)
    for (let j = i + 1; j < drawnEdges.length; j++) {
      const p = drawnEdges[i];
      const q = drawnEdges[j];
      if (p.ed.from === q.ed.from || p.ed.to === q.ed.to) continue;
      let along = false;
      for (let a = 1; a < p.pts.length && !along; a++)
        for (let b = 1; b < q.pts.length && !along; b++) {
          const [p0, p1] = [p.pts[a - 1], p.pts[a]];
          const [q0, q1] = [q.pts[b - 1], q.pts[b]];
          if (Math.abs(p0[0] - p1[0]) < 0.5 && Math.abs(q0[0] - q1[0]) < 0.5 && Math.abs(p0[0] - q0[0]) < 2) {
            const lo = Math.max(Math.min(p0[1], p1[1]), Math.min(q0[1], q1[1]));
            const hi = Math.min(Math.max(p0[1], p1[1]), Math.max(q0[1], q1[1]));
            if (hi - lo > 6) along = true;
          }
          if (Math.abs(p0[1] - p1[1]) < 0.5 && Math.abs(q0[1] - q1[1]) < 0.5 && Math.abs(p0[1] - q0[1]) < 2) {
            const lo = Math.max(Math.min(p0[0], p1[0]), Math.min(q0[0], q1[0]));
            const hi = Math.min(Math.max(p0[0], p1[0]), Math.max(q0[0], q1[0]));
            if (hi - lo > 6) along = true;
          }
        }
      if (along) problems.push(`activity: ${p.ed.from} → ${p.ed.to} runs along ${q.ed.from} → ${q.ed.to}`);
    }

  /* Nodes. */
  for (const nd of nodes) {
    const p = pos.get(nd.id)!;
    if (nd.kind === "start") {
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${A.node / 2}" fill="#000"/>`);
    } else if (nd.kind === "end") {
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${A.node / 2}" fill="#fff" stroke="#000" stroke-width="1"/>`);
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${A.node / 2 - 3.5}" fill="#000"/>`);
    } else if (nd.kind === "final") {
      const r = A.node / 2;
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="#fff" stroke="#000" stroke-width="1"/>`);
      parts.push(lineEl(p.x - r * 0.7, p.y - r * 0.7, p.x + r * 0.7, p.y + r * 0.7));
      parts.push(lineEl(p.x + r * 0.7, p.y - r * 0.7, p.x - r * 0.7, p.y + r * 0.7));
    } else if (nd.kind === "fork" || nd.kind === "join") {
      /* The bar spans every column the branches use, so it reads as one
         split rather than as a line that happens to be near them. */
      const l = laneOf(nd.lane);
      const lx = laneX.get(nd.lane)!;
      /* A partition-wide bar runs the width of the lane. A nested one
         covers only the columns it splits into, starting at its own. */
      const sc = nd.spanFrom ?? nd.col;
      const x0 = nd.span ? lx + sc * A.colW + 10 : lx + 24;
      const x1 = nd.span
        ? lx + (sc + nd.span) * A.colW - 10
        : lx + l.cols * A.colW - 24;
      parts.push(`<rect x="${x0}" y="${p.y - A.bar / 2}" width="${x1 - x0}" height="${A.bar}" fill="#000"/>`);
    } else if (nd.kind === "decision") {
      const r = A.decision;
      parts.push(
        `<path d="M ${p.x} ${p.y - r} L ${p.x + r} ${p.y} L ${p.x} ${p.y + r} L ${p.x - r} ${p.y} Z" fill="#fff" stroke="#000" stroke-width="1"/>`,
      );
    } else if (nd.kind === "action") {
      parts.push(box(p.x - A.actionW / 2, p.y - p.h / 2, A.actionW, p.h, 9));
      parts.push(centred(p.x, p.y, nd.text ?? "", A.actionW - 12, A.size, "bold"));
    } else {
      /* Square corners, name with a leading colon, state in brackets
         underneath. The name wraps the way an action's does — at this
         size a flow called Shared Project Document does not fit on one
         line, and a name running out of its box is worse than one on
         two lines. */
      parts.push(box(p.x - A.objectW / 2, p.y - p.h / 2, A.objectW, p.h));
      const lines = wrap(`: ${nd.text}`, A.objectW - 12, A.size);
      const lead = A.size + 2;
      const top = p.y - p.h / 2 + 10 + A.size / 3;
      lines.forEach((ln, i) =>
        parts.push(text(p.x, top + i * lead, ln, { size: A.size, anchor: "middle" })),
      );
      if (nd.state) {
        parts.push(
          text(p.x, top + lines.length * lead + 1, `[${nd.state}]`, {
            size: A.stateSize,
            anchor: "middle",
          }),
        );
      }
    }
  }

  /* ── Checks ──────────────────────────────────────────────────────
     A line may not run through a box it does not start or end at, and a
     guard may not sit on a box or on another guard. Boxes are shrunk by
     a pixel so a line drawn along an edge (a bar it leaves) is not a hit. */
  const segHits = (a: Pt, b: Pt, r: R) => {
    const pad = 1.5;
    const [x0, y0, x1, y1] = [r.x0 + pad, r.y0 + pad, r.x1 - pad, r.y1 - pad];
    if (Math.abs(a[0] - b[0]) < 0.01) {
      const x = a[0];
      const lo = Math.min(a[1], b[1]);
      const hi = Math.max(a[1], b[1]);
      return x > x0 && x < x1 && hi > y0 && lo < y1;
    }
    if (Math.abs(a[1] - b[1]) < 0.01) {
      const yy = a[1];
      const lo = Math.min(a[0], b[0]);
      const hi = Math.max(a[0], b[0]);
      return yy > y0 && yy < y1 && hi > x0 && lo < x1;
    }
    return false;
  };
  for (const { ed, pts } of drawnEdges) {
    for (const r of rects) {
      if (r.id === ed.from || r.id === ed.to) continue;
      for (let i = 1; i < pts.length; i++) {
        if (segHits(pts[i - 1], pts[i], r)) {
          problems.push(`activity: ${ed.from} → ${ed.to} runs through ${r.id}`);
          break;
        }
      }
    }
  }
  for (const g of guardBoxes) {
    for (const r of rects) {
      if (g.x < r.x1 && r.x0 < g.x + g.w && g.y < r.y1 && r.y0 < g.y + g.h) {
        problems.push(`activity: guard "${g.s}" sits on ${r.id}`);
      }
    }
  }
  for (let i = 0; i < guardBoxes.length; i++)
    for (let j = i + 1; j < guardBoxes.length; j++) {
      const a = guardBoxes[i];
      const b = guardBoxes[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
        problems.push(`activity: guards "${a.s}" and "${b.s}" overlap`);
      }
    }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="#fff"/>` +
    parts.join("") +
    labels.join("") +
    `</svg>`;
  return { svg, width, height, problems };
}

/* ─── Sequence ───────────────────────────────────────────────────────── */

const S = { pad: 26, headH: 34, actorH: 46, rowH: 30, top: 26, bar: 9, size: 8.5 };

function drawSequence(): { svg: string; width: number; height: number; problems: string[] } {
  const problems: string[] = [];
  const msgs = SYSTEM_SEQUENCE;

  const widest = Math.max(
    0,
    ...msgs.map((m) => {
      const a = SEQ_LIFELINES.findIndex((l) => l.id === m.from);
      const b = SEQ_LIFELINES.findIndex((l) => l.id === m.to);
      return textW(`${m.n}: ${m.text}`, S.size) / Math.max(1, Math.abs(b - a));
    }),
  );
  const colW = Math.max(210, Math.ceil(widest) + 36);

  const x = new Map(SEQ_LIFELINES.map((l, i) => [l.id, S.pad + colW / 2 + i * colW]));
  const headBottom = S.pad + S.actorH;
  const y = (k: number) => headBottom + S.top + (k - 1) * S.rowH;
  const height = y(msgs.length) + 56;
  const width = S.pad * 2 + SEQ_LIFELINES.length * colW;

  const parts: string[] = [];
  const labels: string[] = [];

  const span = new Map<string, { a: number; b: number }>();
  for (const m of msgs) {
    for (const id of [m.from, m.to]) {
      const s = span.get(id) ?? { a: m.n, b: m.n };
      span.set(id, { a: Math.min(s.a, m.n), b: Math.max(s.b, m.n) });
    }
  }

  for (const l of SEQ_LIFELINES) {
    const lx = x.get(l.id)!;
    if (l.actor) {
      const cy = S.pad + 14;
      parts.push(`<circle cx="${lx}" cy="${cy}" r="5.5" fill="#fff" stroke="#000" stroke-width="1"/>`);
      parts.push(lineEl(lx, cy + 5.5, lx, cy + 19));
      parts.push(lineEl(lx - 8, cy + 11, lx + 8, cy + 11));
      parts.push(lineEl(lx, cy + 19, lx - 7, cy + 29));
      parts.push(lineEl(lx, cy + 19, lx + 7, cy + 29));
      parts.push(text(lx, headBottom + 11, l.name, { size: 9.5, anchor: "middle", weight: "bold" }));
    } else {
      const w = Math.min(colW - 30, Math.max(110, textW(l.name, 10) + 24));
      parts.push(box(lx - w / 2, S.pad, w, S.headH));
      parts.push(centred(lx, S.pad + S.headH / 2, l.name, w - 10, 10, "bold"));
    }
    parts.push(lineEl(lx, l.actor ? headBottom + 15 : S.pad + S.headH, lx, height - S.pad, "4 3"));
    const sp = span.get(l.id);
    if (sp) parts.push(box(lx - S.bar / 2, y(sp.a) - 7, S.bar, y(sp.b) - y(sp.a) + 14));
  }

  for (const m of msgs) {
    const my = y(m.n);
    const fx = x.get(m.from)!;
    const tx = x.get(m.to)!;
    const dash = m.kind === "return" ? "5 3" : "";

    if (m.from === m.to) {
      const r = 20;
      parts.push(
        edgePath(
          [
            [fx + S.bar / 2, my - 5],
            [fx + S.bar / 2 + r, my - 5],
            [fx + S.bar / 2 + r, my + 7],
            [fx + S.bar / 2 + 1, my + 7],
          ],
          dash,
        ),
      );
      labels.push(text(fx + S.bar / 2 + r + 7, my + 1, `${m.n}: ${m.text}`, { size: S.size }));
      continue;
    }

    const dir = tx > fx ? 1 : -1;
    parts.push(edgePath([[fx + dir * (S.bar / 2), my], [tx - dir * (S.bar / 2), my]], dash));

    const label = `${m.n}: ${m.text}`;
    const w = textW(label, S.size);
    const mid = (fx + tx) / 2;
    if (w > Math.abs(tx - fx) - 10) {
      problems.push(`sequence: message ${m.n} "${m.text}" is wider than its arrow`);
    }
    labels.push(`<rect x="${mid - w / 2 - 4}" y="${my - 13}" width="${w + 8}" height="12" fill="#fff"/>`);
    labels.push(text(mid, my - 4, label, { size: S.size, anchor: "middle" }));
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="#fff"/>` +
    parts.join("") +
    labels.join("") +
    `</svg>`;
  return { svg, width, height, problems };
}

/* ─── Main ───────────────────────────────────────────────────────────── */

const outDir = path.join(process.cwd(), "public", "diagrams");
fs.mkdirSync(outDir, { recursive: true });

const vocab = checkVocabulary();
for (const p of vocab) console.log(`  x ${p}`);

/* The swimlane the team drew (15 October 2026), with the changes since
   added — system-team.ts. It is the sheet the paper uses. */
const teamVocab = checkTeamVocabulary();
for (const p of teamVocab) console.log(`  x ${p}`);
/* Bigger type and tighter rows than BASE (8 December 2026, "make the
   scale so it is readable"): the sheet is height-bound on a screen, so
   type over sheet height is what the reader gets — 17/3400 against the
   old 14/3500. size is also the viewer's `readable` in viewer-page.ts. */
const team = drawActivity(TEAM_ACTIVITY, { rowGap: 42, size: 17, actionW: 160, objectW: 160, colW: 172, actionH: 58, objectH: 52, stateSize: 13, headSize: 24, decision: 19, node: 17, bar: 9 });
for (const p of team.problems) console.log(`  x ${p}`);
fs.writeFileSync(path.join(outDir, "activity-system.svg"), team.svg);
console.log(`activity  team      ${TEAM_ACTIVITY.nodes.length} nodes  ${Math.round(team.width)} x ${Math.round(team.height)}`);

/* Our one-box-per-process summary of 13 October, kept for the record. */
const act = drawActivity(SYSTEM_ACTIVITY, { rowGap: 56 });
for (const p of act.problems) console.log(`  x ${p}`);
fs.writeFileSync(path.join(outDir, "activity-system-summary.svg"), act.svg);
console.log(`activity  summary   ${SYSTEM_ACTIVITY.nodes.length} nodes  ${Math.round(act.width)} x ${Math.round(act.height)}`);

const seq = drawSequence();
for (const p of seq.problems) console.log(`  x ${p}`);
fs.writeFileSync(path.join(outDir, "sequence-system.svg"), seq.svg);
console.log(`sequence  ${SYSTEM_SEQUENCE.length} messages  ${Math.round(seq.width)} x ${Math.round(seq.height)}`);

let total = vocab.length + act.problems.length + seq.problems.length + teamVocab.length + team.problems.length;

/* The detailed and five-lane variants of September were drawn on the
   thirteen-process set and its step names; they are kept for the record
   but no longer match the DFDs, so they are built only when asked for:
   npx tsx scripts/diagrams/system-render.ts --legacy */
if (process.argv.includes("--legacy")) {
  const det = drawActivity(DETAILED_ACTIVITY);
  const detVocab = checkDetailed();
  for (const p of [...detVocab, ...det.problems]) console.log(`  x ${p}`);
  fs.writeFileSync(path.join(outDir, "activity-system-detailed.svg"), det.svg);
  console.log(`activity  detailed  ${DETAILED_ACTIVITY.nodes.length} nodes  ${Math.round(det.width)} x ${Math.round(det.height)}`);

  const five = drawActivity(FIVE_LANE_ACTIVITY, { rowGap: 104, colW: 140, actionW: 124, objectW: 124 });
  const fiveVocab = checkFiveLane();
  for (const p of [...fiveVocab, ...five.problems]) console.log(`  x ${p}`);
  fs.writeFileSync(path.join(outDir, "activity-system-five.svg"), five.svg);
  console.log(`activity  five-lane ${FIVE_LANE_ACTIVITY.nodes.length} nodes  ${Math.round(five.width)} x ${Math.round(five.height)}`);
  total += detVocab.length + det.problems.length + fiveVocab.length + five.problems.length;
}

console.log(total === 0 ? "\nvocabulary and geometry OK" : `\n${total} problem(s)`);
process.exit(total === 0 ? 0 : 1);
