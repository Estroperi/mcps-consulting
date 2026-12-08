/**
 * Draw the major-process diagrams.
 *
 *   npx tsx scripts/diagrams/major-render.ts
 *
 * Three families, all from scripts/diagrams/major.ts:
 *
 *   activity-mp-XX.svg   one plain activity diagram per major process
 *   sequence-mp-XX.svg   one per sequence sheet — one per major process,
 *                        unless one is set to ride on another's sheet
 *   deployment.svg       one, for the whole system
 *
 * Black on white, Arial, same as every other diagram in the chapter, so
 * the whole paper prints as one document.
 *
 * These are plain activity diagrams, not swimlanes. The swimlane is a
 * separate, single diagram (system-render.ts) that summarises who is
 * responsible; splitting one lane per role into every process sheet as
 * well would say the same thing eleven more times.
 *
 * Everything here is checked before it is written: an edge whose line
 * would pass through a box it does not connect to is a build failure,
 * not something to find later in the PDF.
 */

import fs from "node:fs";
import path from "node:path";
import { MAJORS, SEQUENCE_SHEETS, type Major, type ANode, type SMessage, type SFragment, type SLifeline } from "./major";
import { drawDeployment } from "./deployment-render";
import { roundedPath, arrowHead, type Pt } from "./route";

/* ─── Shared primitives ──────────────────────────────────────────────── */

const FONT = "Arial, Helvetica, sans-serif";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const textW = (s: string, size: number) => s.length * size * 0.56;

function text(
  x: number,
  y: number,
  s: string,
  o: { size?: number; anchor?: string; weight?: string; style?: string } = {},
) {
  const { size = 9, anchor = "start", weight = "normal", style = "normal" } = o;
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" font-style="${style}" text-anchor="${anchor}" fill="#000">${esc(s)}</text>`;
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
  const lead = size + 2.5;
  const top = cy - ((lines.length - 1) * lead) / 2;
  return lines
    .map((l, i) => text(cx, top + i * lead + size / 3, l, { size, anchor: "middle", weight }))
    .join("");
}

const line = (x1: number, y1: number, x2: number, y2: number, dash = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="1"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;

const box = (x: number, y: number, w: number, h: number, rx = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="#fff" stroke="#000" stroke-width="1"/>`;

function edge(pts: Pt[], dash = "") {
  const head = arrowHead(pts[pts.length - 2], pts[pts.length - 1], 6);
  return `<path d="${roundedPath(pts, 5)}" fill="none" stroke="#000" stroke-width="1"${dash ? ` stroke-dasharray="${dash}"` : ""}/>${head}`;
}

/* ─── Activity ───────────────────────────────────────────────────────── */

const A = {
  pad: 24,
  colW: 210,
  rowGap: 34,
  actionW: 172,
  actionH: 42,
  decision: 18,
  node: 15,
  /** Clear lane down the right, for an edge that has to run backwards. */
  gutter: 54,
  /** Fork and join bars. */
  bar: 6,
  size: 10,
  /** The performer line under an activity's name. */
  bySize: 8.5,
  titleH: 26,
};

type Placed = { node: ANode; x: number; y: number; w: number; h: number };

/**
 * `performers: false` leaves out the italic line naming who does each
 * step. The team draws the eleven without it; the MP-10 review sheet,
 * which argues about who does what, keeps it.
 */
export function drawActivity(
  mp: Major,
  opts: { performers?: boolean } = {},
): { svg: string; width: number; height: number; problems: string[] } {
  const problems: string[] = [];
  const nodes = mp.activity.nodes;
  const by = (n: ANode) => (opts.performers === false ? undefined : n.by);

  const cols = nodes.map((n) => n.col);
  const minCol = Math.min(...cols);
  const maxCol = Math.max(...cols);
  const spineX = A.pad + (0 - minCol) * A.colW + A.colW / 2;
  const colX = (c: number) => spineX + c * A.colW;

  const nodeH = (n: ANode) =>
    n.kind === "action"
      ? Math.max(
          A.actionH,
          wrap(n.text!, A.actionW - 16, A.size).length * (A.size + 2.5) +
            (by(n) ? A.bySize + 5 : 0) +
            18,
        )
      : n.kind === "decision"
        ? A.decision * 2
        : n.kind === "fork" || n.kind === "join"
          ? A.bar
          : A.node;
  const nodeW = (n: ANode) =>
    n.kind === "action" ? A.actionW : n.kind === "decision" ? A.decision * 2 : A.node;

  /* Rows are laid out one after another, each as tall as its tallest
     node, so two nodes that share a row line up on their centres. */
  const rows = [...new Set(nodes.map((n) => n.row))].sort((p, q) => p - q);
  const rowY = new Map<number, number>();
  let y = A.pad + A.titleH + 14;
  for (const r of rows) {
    const h = Math.max(...nodes.filter((n) => n.row === r).map(nodeH));
    rowY.set(r, y + h / 2);
    y += h + A.rowGap;
  }

  const pos = new Map<string, Placed>();
  for (const n of nodes) {
    pos.set(n.id, {
      node: n,
      x: colX(n.col),
      y: rowY.get(n.row)!,
      w: nodeW(n),
      h: nodeH(n),
    });
  }

  const height = y - A.rowGap + A.pad;
  const width = A.pad * 2 + (maxCol - minCol + 1) * A.colW + A.gutter;
  const gutterX = A.pad + (maxCol - minCol + 1) * A.colW + A.gutter / 2;

  const parts: string[] = [];
  const labels: string[] = [];

  /* A fork or join bar is as wide as the branches it splits into or
     gathers, so every branch drops from, or lands on, the bar directly
     above or below its own column. */
  const barSpan = new Map<string, [number, number]>();
  for (const n of nodes) {
    if (n.kind !== "fork" && n.kind !== "join") continue;
    const ends = mp.activity.edges
      .filter((ed) => (n.kind === "fork" ? ed.from === n.id : ed.to === n.id))
      .map((ed) => pos.get(n.kind === "fork" ? ed.to : ed.from)!.x);
    const xs = [colX(n.col), ...ends];
    barSpan.set(n.id, [Math.min(...xs) - 36, Math.max(...xs) + 36]);
  }

  /** Is there a node sitting in column `col` strictly between two rows? */
  const blocked = (col: number, r1: number, r2: number) =>
    nodes.some((n) => n.col === col && n.row > Math.min(r1, r2) && n.row < Math.max(r1, r2));

  /* A decision with one branch going sideways wants its other guard on
     the opposite side, or the two labels land on the same spot. */
  const sideOf = new Map<string, number>();
  for (const ed of mp.activity.edges) {
    const f = pos.get(ed.from);
    const t = pos.get(ed.to);
    if (!f || !t || f.node.kind !== "decision") continue;
    if (t.node.col !== f.node.col) sideOf.set(ed.from, Math.sign(t.node.col - f.node.col));
  }

  let channel = 0;
  for (const ed of mp.activity.edges) {
    const f = pos.get(ed.from);
    const t = pos.get(ed.to);
    if (!f || !t) {
      problems.push(`${mp.num}: edge ${ed.from} -> ${ed.to} has no position`);
      continue;
    }

    /* Bars first. A branch leaves a fork, and arrives at a join, straight
       down its own column — never from the middle of the bar, or all the
       branches would fan out of one point. */
    const isBar = (k: string) => k === "fork" || k === "join";
    if (isBar(f.node.kind) || isBar(t.node.kind)) {
      const leavingBar = isBar(f.node.kind);
      const x = leavingBar ? t.x : f.x;
      const col = leavingBar ? t.node.col : f.node.col;
      if (blocked(col, f.node.row, t.node.row)) {
        problems.push(`${mp.num}: ${ed.from} -> ${ed.to} would run through a box in column ${col}`);
      }
      const y0 = leavingBar ? f.y + A.bar / 2 : f.y + f.h / 2;
      const y1 = isBar(t.node.kind) ? t.y - A.bar / 2 : t.y - t.h / 2;
      parts.push(edge([[x, y0], [x, y1]]));
      /* A decision can lead straight into a fork — present, so both the
         minutes and the documents start — and that branch still needs its
         guard, on the side away from the decision's other branch. */
      if (ed.guard) {
        const away = -(sideOf.get(ed.from) ?? 1);
        labels.push(
          text(x + away * 8, y0 + 15, `[${ed.guard}]`, {
            size: 9.5,
            anchor: away > 0 ? "start" : "end",
          }),
        );
      }
      continue;
    }

    const sameCol = f.node.col === t.node.col;
    const dir = Math.sign(t.node.col - f.node.col);
    /* A decision's branch straight across into a merge on the same row
       is neither up nor down: one horizontal line, point to point. */
    const across = t.node.row === f.node.row && !sameCol && f.node.kind === "decision" && t.node.kind === "merge";
    const backward = !across && t.node.row <= f.node.row;

    /* Where the line leaves. A decision lets a branch out of its left or
       right point; everything else lets it out of the bottom. */
    const exitSide = f.node.kind === "decision" && !sameCol && !backward;
    const from: Pt = exitSide
      ? [f.x + dir * (f.w / 2), f.y]
      : [f.x, f.y + f.h / 2];

    /* Where it arrives. A merge takes a branch in at its left or right
       point, which is what stops two branches meeting on the same
       stretch of line above it.

       A loop back up the page arrives at the side too, whatever it is
       arriving at: it comes along the gutter horizontally, and an
       arrowhead pointing sideways into the top edge of a box reads as a
       mistake. */
    /* Except a decision's branch sideways into a merge further down: that
       runs across and then straight down, so it comes in at the top — at
       the side it would have ended in a diagonal. */
    const entrySide = (t.node.kind === "merge" && !sameCol && !exitSide) || backward;

    /* A loop comes back in along its target's row, from the gutter on the
       right. Anything in that row to the target's right would be run
       through. */
    if (backward && nodes.some((n) => n.row === t.node.row && n.col > t.node.col)) {
      problems.push(`${mp.num}: ${ed.from} -> ${ed.to} comes back in through a box on row ${t.node.row}`);
    }
    const entryDir = entrySide ? (backward ? 1 : -dir) : 0;
    const to: Pt = entrySide
      ? [t.x + entryDir * (t.w / 2), t.y]
      : [t.x, t.y - t.h / 2];

    let pts: Pt[];
    let guardAt: Pt = [0, 0];
    let guardAnchor: "start" | "end" = "start";

    if (across) {
      const lo = Math.min(f.node.col, t.node.col);
      const hi = Math.max(f.node.col, t.node.col);
      if (nodes.some((n) => n.row === f.node.row && n.col > lo && n.col < hi)) {
        problems.push(`${mp.num}: ${ed.from} -> ${ed.to} runs across a box on its row`);
      }
      const a0: Pt = [f.x + dir * (f.w / 2), f.y];
      const a1: Pt = [t.x - dir * (t.w / 2), t.y];
      pts = [a0, a1];
      guardAt = [a0[0] + dir * 10, a0[1] - 6];
      guardAnchor = dir > 0 ? "start" : "end";
    } else if (backward && f.node.kind === "decision") {
      /* A loop out of a decision leaves from its right point, straight
         across to the gutter. Out of the bottom it shared the first few
         pixels with the branch going on down, and the two guards sat on
         top of each other under the diamond. */
      const right: Pt = [f.x + f.w / 2, f.y];
      if (nodes.some((n) => n.row === f.node.row && n.col > f.node.col)) {
        problems.push(`${mp.num}: ${ed.from} -> ${ed.to} loops back through a box to the right of it`);
      }
      const gx = gutterX + (channel++ % 3) * 10;
      pts = [right, [gx, right[1]], [gx, to[1]], to];
      guardAt = [right[0] + 10, right[1] - 6];
      guardAnchor = "start";
    } else if (backward) {
      /* Out, round the right-hand gutter, and back in. */
      const gx = gutterX + (channel++ % 3) * 10;
      const outY = from[1] + 16;
      pts = [from, [from[0], outY], [gx, outY], [gx, to[1]], to];
      guardAt = [from[0] + 8, outY - 5];
      guardAnchor = "start";
    } else if (sameCol) {
      if (blocked(f.node.col, f.node.row, t.node.row)) {
        problems.push(`${mp.num}: ${ed.from} -> ${ed.to} would run through a box in its own column`);
      }
      pts = [from, to];
      const away = -(sideOf.get(ed.from) ?? 1);
      guardAt = [f.x + away * 8, from[1] + 15];
      guardAnchor = away > 0 ? "start" : "end";
    } else if (exitSide) {
      if (blocked(t.node.col, f.node.row, t.node.row)) {
        problems.push(`${mp.num}: ${ed.from} -> ${ed.to} would run through a box in column ${t.node.col}`);
      }
      pts = [from, [t.x, from[1]], to];
      guardAt = [from[0] + dir * 10, from[1] - 6];
      guardAnchor = dir > 0 ? "start" : "end";
    } else {
      if (blocked(f.node.col, f.node.row, t.node.row)) {
        problems.push(`${mp.num}: ${ed.from} -> ${ed.to} would run through a box in column ${f.node.col}`);
      }
      /* Down its own column first, then across into the target. When the
         target is a merge the across-run ends at its side point; when it
         is an ordinary node the run sits in the gap above it. */
      const acrossY = entrySide ? t.y : to[1] - 18;
      pts = entrySide
        ? [from, [f.x, acrossY], to]
        : [from, [f.x, acrossY], [t.x, acrossY], to];
      guardAt = [f.x + 8, from[1] + 14];
      guardAnchor = "start";
    }

    parts.push(edge(pts));

    if (ed.guard) {
      const label = `[${ed.guard}]`;
      const w = textW(label, 8.5);
      const x0 = guardAnchor === "end" ? guardAt[0] - w : guardAt[0];
      labels.push(`<rect x="${x0 - 3}" y="${guardAt[1] - 8.5}" width="${w + 6}" height="11" fill="#fff"/>`);
      labels.push(text(guardAt[0], guardAt[1], label, { size: 9.5, anchor: guardAnchor }));
    }
  }

  for (const p of pos.values()) {
    const n = p.node;
    if (n.kind === "start") {
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${A.node / 2}" fill="#000"/>`);
    } else if (n.kind === "end") {
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${A.node / 2}" fill="#fff" stroke="#000" stroke-width="1"/>`);
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${A.node / 2 - 3.5}" fill="#000"/>`);
    } else if (n.kind === "fork" || n.kind === "join") {
      const [x0, x1] = barSpan.get(n.id)!;
      parts.push(`<rect x="${x0}" y="${p.y - A.bar / 2}" width="${x1 - x0}" height="${A.bar}" fill="#000"/>`);
    } else if (n.kind === "decision" || n.kind === "merge") {
      const r = n.kind === "decision" ? A.decision : A.node / 2;
      parts.push(
        `<path d="M ${p.x} ${p.y - r} L ${p.x + r} ${p.y} L ${p.x} ${p.y + r} L ${p.x - r} ${p.y} Z" fill="#fff" stroke="#000" stroke-width="1"/>`,
      );
    } else {
      parts.push(box(p.x - A.actionW / 2, p.y - p.h / 2, A.actionW, p.h, 10));
      /* Name in bold, performer in italics under it. Without the
         performer a process several roles share reads as one role's
         work, and these are plain activity diagrams — there are no lanes
         to say otherwise. */
      const names = wrap(n.text!, A.actionW - 16, A.size);
      const lead = A.size + 2.5;
      const block = names.length * lead + (by(n) ? A.bySize + 5 : 0);
      let ty = p.y - block / 2 + A.size / 1.6;
      for (const ln of names) {
        parts.push(text(p.x, ty, ln, { size: A.size, anchor: "middle", weight: "bold" }));
        ty += lead;
      }
      if (by(n)) {
        parts.push(
          text(p.x, ty + 2, by(n)!, { size: A.bySize, anchor: "middle", style: "italic" }),
        );
      }
    }
  }

  const title = `${mp.num}  ${mp.name.toUpperCase()}`;
  parts.unshift(text(A.pad, A.pad + 12, title, { size: 13, weight: "bold" }));

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="#fff"/>` +
    parts.join("") +
    labels.join("") +
    `</svg>`;
  return { svg, width, height, problems };
}

/* ─── Sequence ───────────────────────────────────────────────────────── */

/*
 * A sheet has to be seen whole. The set is read on a screen and pasted
 * into the paper from a screenshot, and a sheet that scrolls is read in
 * pieces — the piece with the answer in it is always the one off-screen.
 * So nothing here is spaced for comfort: every row is exactly as tall as
 * what is stacked in it, and nothing is taller.
 *
 * What is stacked above a message's arrow, top to bottom:
 *
 *   an alt's dashed divider and its [else] guard, if the else starts here
 *   the header of each fragment that starts here — tab and [guard] —
 *     outermost highest
 *   the message's label, one line or more
 *   the arrow
 *
 * Each of those is a band of known height, so no two of them can be drawn
 * on top of each other, and the checks at the end prove it anyway.
 */
const S = {
  pad: 24,
  titleH: 24,
  headH: 36,
  actorH: 44,
  /** From the bottom of the lifeline heads to the first arrow. */
  top: 32,
  /** Arrow to arrow, for a one-line label with nothing between them. */
  rowH: 27,
  /** Each extra line of a wrapped label. */
  lineH: 12,
  /** One fragment header — the tab and its guard. */
  fragHead: 18,
  /** An alt's divider and its else guard. */
  fragElse: 16,
  /** Below a fragment's last message, so the box closes clear of it. */
  fragTail: 8,
  /** The widest a sheet may be: wider than a screen is not whole. Six
      lifelines at this width still fit writeProjectDocumentDetails() on
      one arrow — a method name cannot be wrapped. */
  maxW: 1320,
  /** The narrowest a column may be, however short its messages. */
  colMin: 150,
  bar: 9,
  size: 10,
};

/** A self-call's label starts this far right of its lifeline, past the
    loop, and has to end this far short of the next lifeline's bar. */
const SELF_INDENT = 56;

type Rect = { x: number; y: number; w: number; h: number; what: string };

const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function drawSequence(
  mp: Pick<Major, "num" | "name" | "sequence">,
): { svg: string; width: number; height: number; problems: string[] } {
  const problems: string[] = [];
  const { lifelines, messages } = mp.sequence;
  const fragments = mp.sequence.fragments ?? [];
  const idx = (id: string) => lifelines.findIndex((l) => l.id === id);

  /* A fragment has to name messages that exist, cover them in order, and
     nest inside any fragment it overlaps — a box that half-overlaps
     another is not a fragment, it is two boxes drawn wrong. */
  for (const fr of fragments) {
    const where = `${mp.num}: ${fr.kind} [${fr.guard}]`;
    if (fr.from < 1 || fr.to > messages.length || fr.from > fr.to) {
      problems.push(`${where} covers messages ${fr.from}-${fr.to}, which is outside 1-${messages.length}`);
    }
    // Each further branch starts after the one before it, inside the box.
    let prev = fr.from;
    for (const x of fr.elses ?? []) {
      if (x.from <= prev || x.from > fr.to) {
        problems.push(`${where} has its [${x.guard}] branch at ${x.from}, out of order or outside its own range`);
      }
      prev = x.from;
    }
    if (fr.kind === "alt" && !(fr.elses ?? []).length) {
      problems.push(`${where} is an alt with no second branch`);
    }
    if (fr.kind !== "alt" && (fr.elses ?? []).length) {
      problems.push(`${where} is not an alt, so it cannot have branches`);
    }
  }
  for (const a of fragments) {
    for (const b of fragments) {
      if (a === b) continue;
      const overlaps = a.from <= b.to && b.from <= a.to;
      const nested = (a.from <= b.from && b.to <= a.to) || (b.from <= a.from && a.to <= b.to);
      if (overlaps && !nested) {
        problems.push(`${mp.num}: ${a.kind} [${a.guard}] and ${b.kind} [${b.guard}] overlap without nesting`);
      }
      // A box inside an alt sits inside one of its branches, never across
      // the dashed line between two.
      const inside = a.from <= b.from && b.to <= a.to;
      for (const x of inside ? a.elses ?? [] : []) {
        if (b.from < x.from && x.from <= b.to) {
          problems.push(`${mp.num}: ${b.kind} [${b.guard}] runs across the [${x.guard}] line of ${a.kind} [${a.guard}]`);
        }
      }
    }
  }
  for (const m of messages) {
    if (idx(m.from) < 0) problems.push(`${mp.num}: message from unknown lifeline ${m.from}`);
    if (idx(m.to) < 0) problems.push(`${mp.num}: message to unknown lifeline ${m.to}`);
  }
  if (problems.length) return { svg: "", width: 0, height: 0, problems };

  /* ── Columns ──────────────────────────────────────────────────────────
     Sized from the longest message where there is room for it, and capped
     so the sheet stays one screen wide. A label too long for its arrow is
     wrapped onto a second line rather than allowed to widen the sheet. */
  const maxColW = Math.floor((S.maxW - S.pad * 2) / lifelines.length);
  /* A self-call's label runs out to the right of its lifeline and has to
     stop short of the next one, so it needs a column of its own width. */
  const needed = Math.max(
    0,
    ...messages.map((m, i) => {
      const w = textW(`${i + 1}: ${m.text}`, S.size);
      return m.kind === "self" ? w + SELF_INDENT : w / Math.max(1, Math.abs(idx(m.to) - idx(m.from))) + 36;
    }),
  );
  const colW = Math.max(S.colMin, Math.min(maxColW, Math.ceil(needed)));
  const x = new Map(lifelines.map((l, i) => [l.id, S.pad + colW / 2 + i * colW]));

  /** Break a label into lines that fit, at spaces or after commas. The
      message number is never left on a line by itself. */
  function wrapLabel(label: string, room: number): string[] {
    if (textW(label, S.size) <= room) return [label];
    const words = label.split(/\s+/);
    if (words.length > 1 && /^\d+:$/.test(words[0])) words.splice(0, 2, `${words[0]} ${words[1]}`);
    const out: string[] = [];
    let cur = "";
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (cur && textW(next, S.size) > room) {
        out.push(cur);
        cur = w;
      } else cur = next;
    }
    if (cur) out.push(cur);
    return out;
  }

  /* Every label, wrapped once: the rows are spaced from these, and the
     label drawn is the label measured. */
  const room = (m: SMessage) =>
    m.kind === "self" ? colW - SELF_INDENT : Math.abs(idx(m.to) - idx(m.from)) * colW - S.bar - 12;
  const lines = messages.map((m, i) => wrapLabel(`${i + 1}: ${m.text}`, room(m)));
  const labelW = (n: number) => Math.max(...lines[n - 1].map((l) => textW(l, S.size)));
  const extra = (n: number) => (lines[n - 1].length - 1) * S.lineH;
  messages.forEach((m, i) => {
    if (labelW(i + 1) > room(m)) {
      problems.push(`${mp.num}: message ${i + 1} "${m.text}" has a word too long for its arrow`);
    }
  });

  /* ── Rows ──────────────────────────────────────────────────────────── */
  const depth = (fr: SFragment) =>
    fragments.filter((o) => o !== fr && o.from <= fr.from && fr.to <= o.to).length;
  const startsAt = (n: number) =>
    fragments.filter((f) => f.from === n).sort((p, q) => depth(p) - depth(q));
  /** The branch lines drawn just above message n, outermost first. */
  const elsesAt = (n: number) =>
    fragments
      .flatMap((f) => (f.elses ?? []).filter((x) => x.from === n).map((x) => ({ fr: f, guard: x.guard })))
      .sort((p, q) => depth(p.fr) - depth(q.fr));
  /** Innermost first: the innermost box closes nearest its last arrow. */
  const endsAt = (n: number) =>
    fragments.filter((f) => f.to === n).sort((p, q) => depth(q) - depth(p));

  const headTop = S.pad + S.titleH;
  /* An actor's name may run over several lines ("USER" over
     "(CUSTOMER, CONSULTANT, ACCOUNTANT)" for whoever signs in): the heads grow
     to the tallest, so no lifeline or first arrow runs into it. */
  const nameLines = (l: SLifeline) => l.name.split("\n");
  const actorLines = Math.max(1, ...lifelines.filter((l) => l.actor).map((l) => nameLines(l).length));
  const headBottom = headTop + S.actorH + (actorLines - 1) * 13;

  const rowY: number[] = [];
  let prev = headBottom + S.top - S.rowH;
  for (let n = 1; n <= messages.length; n++) {
    const bands = startsAt(n).length * S.fragHead + elsesAt(n).length * S.fragElse;
    const tails = n > 1 ? endsAt(n - 1).length * S.fragTail : 0;
    rowY[n] = prev + S.rowH + extra(n) + bands + tails;
    prev = rowY[n];
  }
  const y = (n: number) => rowY[n];
  const labelTop = (n: number) => y(n) - 14 - extra(n);
  const last = messages.length;
  const height = Math.ceil(y(last) + 10 + endsAt(last).length * S.fragTail + 26);

  /* ── Fragment boxes ────────────────────────────────────────────────────
     Wide enough for the lifelines they cover, for any self-message label
     that runs out to the right inside them, for their own guard, and for
     every fragment nested inside — children are sized first. */
  const selfLabelRight = (n: number) => x.get(messages[n - 1].from)! + S.bar / 2 + 32 + labelW(n);
  /** A box edge that would run down a lifeline, or along its activation
      bar, is moved out past it: the two lines read as one. */
  const clearOf = (edgeX: number, dir: 1 | -1) => {
    for (const l of lifelines) {
      const lx = x.get(l.id)!;
      if (Math.abs(edgeX - lx) < S.bar / 2 + 6) return lx + dir * (S.bar / 2 + 9);
    }
    return edgeX;
  };
  const tabW = (fr: SFragment) => textW(fr.kind, 10) + 16;
  const extent = new Map<SFragment, { x0: number; x1: number }>();
  for (const fr of [...fragments].sort((p, q) => p.to - p.from - (q.to - q.from))) {
    const inside = messages.slice(fr.from - 1, fr.to);
    const cols = inside.flatMap((m) => [idx(m.from), idx(m.to)]);
    const inset = 16 + depth(fr) * 9;
    let x0 = x.get(lifelines[Math.min(...cols)].id)! - colW / 2 + inset;
    let x1 = x.get(lifelines[Math.max(...cols)].id)! + colW / 2 - inset;
    for (let n = fr.from; n <= fr.to; n++) {
      if (messages[n - 1].kind === "self") x1 = Math.max(x1, selfLabelRight(n) + 10);
    }
    x1 = Math.max(
      x1,
      x0 + tabW(fr) + textW(`[${fr.guard}]`, S.size) + 16,
      ...(fr.elses ?? []).map((x) => x0 + textW(`[${x.guard}]`, S.size) + 16),
    );
    for (const child of fragments) {
      const e = extent.get(child);
      if (!e || child === fr || !(fr.from <= child.from && child.to <= fr.to)) continue;
      x0 = Math.min(x0, e.x0 - 9);
      x1 = Math.max(x1, e.x1 + 9);
    }
    extent.set(fr, { x0: clearOf(x0, -1), x1: clearOf(x1, 1) });
  }

  const rightmost = Math.max(
    S.pad + lifelines.length * colW,
    ...[...extent.values()].map((e) => e.x1),
    ...messages.map((m, i) => (m.kind === "self" ? selfLabelRight(i + 1) : 0)),
  );
  const width = Math.ceil(rightmost + S.pad);

  const parts: string[] = [];
  const labels: string[] = [];
  /* Fragment guards go on last: a message label must never cover the
     condition the box is drawn for. */
  const guards: string[] = [];
  /** Every piece of text on the sheet, for the collision check at the end. */
  const texts: Rect[] = [];

  /* Activation bars: first message a lifeline touches, to the last. */
  const span = new Map<string, { a: number; b: number }>();
  messages.forEach((m, i) => {
    for (const id of [m.from, m.to]) {
      const p = span.get(id) ?? { a: i + 1, b: i + 1 };
      span.set(id, { a: Math.min(p.a, i + 1), b: Math.max(p.b, i + 1) });
    }
  });

  for (const l of lifelines) {
    const lx = x.get(l.id)!;
    if (l.actor) {
      const cy = headTop + 14;
      parts.push(`<circle cx="${lx}" cy="${cy}" r="5.5" fill="#fff" stroke="#000" stroke-width="1"/>`);
      parts.push(line(lx, cy + 5.5, lx, cy + 19));
      parts.push(line(lx - 8, cy + 11, lx + 8, cy + 11));
      parts.push(line(lx, cy + 19, lx - 7, cy + 29));
      parts.push(line(lx, cy + 19, lx + 7, cy + 29));
      // The name, then any lines under it a size smaller: "USER" over
      // "(CUSTOMER, CONSULTANT, ACCOUNTANT)", as the team's sample has it.
      nameLines(l).forEach((ln, i) =>
        parts.push(
          text(lx, headTop + S.actorH + 9 + i * 13, ln, { size: i === 0 ? 11 : 9, anchor: "middle", weight: "bold" }),
        ),
      );
    } else {
      const w = Math.min(colW - 26, Math.max(100, textW(l.name, 9.5) + 22));
      parts.push(box(lx - w / 2, headTop, w, S.headH));
      parts.push(centred(lx, headTop + S.headH / 2, l.name, w - 10, 9.5, "bold"));
    }
    const top = l.actor ? headBottom + 13 : headTop + S.headH;
    parts.push(line(lx, top, lx, height - S.pad + 6, "4 3"));

    const sp = span.get(l.id);
    if (sp) parts.push(box(lx - S.bar / 2, y(sp.a) - 9, S.bar, y(sp.b) - y(sp.a) + 18));
  }

  /* The boxes, outermost first, so a nested one draws inside its parent. */
  for (const fr of [...fragments].sort((a, b) => depth(a) - depth(b))) {
    const { x0, x1 } = extent.get(fr)!;
    const st = startsAt(fr.from);
    const y0 = labelTop(fr.from) - S.fragHead * (st.length - st.indexOf(fr)) + 1;
    const y1 = y(fr.to) + 10 + endsAt(fr.to).indexOf(fr) * S.fragTail;

    parts.push(
      `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="none" stroke="#000" stroke-width="1"/>`,
    );
    // The label tab: a rectangle with its bottom-right corner cut off.
    const tw = tabW(fr);
    parts.push(
      `<path d="M ${x0} ${y0} L ${x0 + tw} ${y0} L ${x0 + tw} ${y0 + 10} L ${x0 + tw - 5} ${y0 + 15} L ${x0} ${y0 + 15} Z" fill="#fff" stroke="#000" stroke-width="1"/>`,
    );
    guards.push(text(x0 + 7, y0 + 11, fr.kind, { size: 10, weight: "bold" }));
    const gw = textW(`[${fr.guard}]`, S.size);
    guards.push(`<rect x="${x0 + tw + 5}" y="${y0 + 2}" width="${gw + 6}" height="12" fill="#fff"/>`);
    guards.push(text(x0 + tw + 8, y0 + 11, `[${fr.guard}]`, { size: S.size }));
    texts.push({ x: x0, y: y0, w: tw + 5 + gw + 6, h: 15, what: `${fr.kind} [${fr.guard}]` });

    for (const branch of fr.elses ?? []) {
      const el = elsesAt(branch.from);
      const k = el.findIndex((q) => q.fr === fr && q.guard === branch.guard);
      const ey =
        labelTop(branch.from) -
        startsAt(branch.from).length * S.fragHead -
        S.fragElse * (el.length - k) +
        1;
      parts.push(
        `<line x1="${x0}" y1="${ey}" x2="${x1}" y2="${ey}" stroke="#000" stroke-width="1" stroke-dasharray="5 3"/>`,
      );
      const eg = `[${branch.guard}]`;
      const ew = textW(eg, S.size);
      guards.push(`<rect x="${x0 + 4}" y="${ey + 2}" width="${ew + 6}" height="12" fill="#fff"/>`);
      guards.push(text(x0 + 7, ey + 12, eg, { size: S.size }));
      texts.push({ x: x0 + 4, y: ey + 2, w: ew + 6, h: 12, what: `else ${eg}` });
    }
  }

  messages.forEach((m, i) => {
    const n = i + 1;
    const my = y(n);
    const fx = x.get(m.from)!;
    const tx = x.get(m.to)!;
    const dash = m.kind === "return" ? "5 3" : "";
    const ls = lines[i];
    const w = labelW(n);

    if (m.kind === "self") {
      const r = 24;
      const pts: Pt[] = [
        [fx + S.bar / 2, my - 7],
        [fx + S.bar / 2 + r, my - 7],
        [fx + S.bar / 2 + r, my + 8],
        [fx + S.bar / 2 + 1, my + 8],
      ];
      parts.push(edge(pts, dash));
      const lx = fx + S.bar / 2 + r + 8;
      const top = my - 8 - extra(n);
      labels.push(`<rect x="${lx - 2}" y="${top}" width="${w + 4}" height="${11 + extra(n)}" fill="#fff"/>`);
      ls.forEach((t, k) =>
        labels.push(text(lx, my + 1 - (ls.length - 1 - k) * S.lineH, t, { size: S.size })),
      );
      texts.push({ x: lx - 2, y: top, w: w + 4, h: 11 + extra(n), what: `message ${n}` });
      return;
    }

    const dir = tx > fx ? 1 : -1;
    const from: Pt = [fx + dir * (S.bar / 2), my];
    const to: Pt = [tx - dir * (S.bar / 2), my];
    parts.push(edge([from, to], dash));

    /* An arrow that passes other lifelines on its way has its label put in
       the gap between two of them, the one nearest the middle, when the
       label fits there — so it does not sit on a lifeline it is only
       passing. Nearer the sender on a tie, which is where reading starts.
       If it fits no gap, it is centred on the arrow. */
    let mid = (from[0] + to[0]) / 2;
    const [lo, hi] = [Math.min(idx(m.from), idx(m.to)), Math.max(idx(m.from), idx(m.to))];
    if (hi - lo > 1 && w <= colW - S.bar - 16) {
      const centre = mid;
      let best = Infinity;
      for (let g = lo; g < hi; g++) {
        const c = S.pad + colW * (g + 1);
        const better =
          Math.abs(c - centre) < Math.abs(best - centre) - 0.5 ||
          (Math.abs(Math.abs(c - centre) - Math.abs(best - centre)) <= 0.5 && Math.abs(c - fx) < Math.abs(best - fx));
        if (better) best = c;
      }
      mid = best;
    }
    const top = labelTop(n);
    labels.push(`<rect x="${mid - w / 2 - 4}" y="${top}" width="${w + 8}" height="${12 + extra(n)}" fill="#fff"/>`);
    ls.forEach((t, k) =>
      labels.push(text(mid, my - 5 - (ls.length - 1 - k) * S.lineH, t, { size: S.size, anchor: "middle" })),
    );
    texts.push({ x: mid - w / 2 - 4, y: top, w: w + 8, h: 12 + extra(n), what: `message ${n}` });
  });

  /* Nothing written on the sheet may sit on anything else written on it:
     a guard over a label, or one label over the next, is the fault a
     generated diagram makes without anyone noticing until it is printed. */
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      if (overlap(texts[i], texts[j])) {
        problems.push(`${mp.num}: ${texts[i].what} is drawn over ${texts[j].what}`);
      }
    }
  }

  parts.unshift(text(S.pad, S.pad + 12, `${mp.num}  ${mp.name.toUpperCase()}`, { size: 13, weight: "bold" }));

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="#fff"/>` +
    parts.join("") +
    labels.join("") +
    guards.join("") +
    `</svg>`;
  return { svg, width, height, problems };
}

/* ─── Checks ─────────────────────────────────────────────────────────── */

/**
 * Every level-1 process has to turn up in exactly one major process, or
 * the set is not a decomposition of the system — it is a selection from
 * it, and something the panel asks about would have no diagram.
 */
function checkCoverage(): string[] {
  const problems: string[] = [];
  const seen = new Map<string, string[]>();
  for (const mp of MAJORS) {
    for (const p of mp.covers) {
      seen.set(p, [...(seen.get(p) ?? []), mp.num]);
    }
  }
  for (let i = 1; i <= 15; i++) {
    const p = `${i}.0`;
    const owners = seen.get(p);
    // Two owners are allowed only when both say the split is on purpose —
    // 1.0 LOG IN is drawn as MP-01 Register and MP-02 Login.
    const split = owners?.every((n) => MAJORS.find((m) => m.num === n)?.split);
    if (!owners) problems.push(`level-1 process ${p} is in no major process`);
    else if (owners.length > 1 && !split) problems.push(`level-1 process ${p} is claimed by ${owners.join(" and ")}`);
  }
  /* A shared process has to be owned somewhere too, or "shared" is
     hiding the fact that nothing draws it in full. */
  for (const mp of MAJORS) {
    for (const p of mp.shares ?? []) {
      const owners = seen.get(p) ?? [];
      if (owners.length === 0) problems.push(`${mp.num} shares ${p}, which no major process owns`);
    }
  }
  return problems;
}

/** An activity diagram has to start once, end somewhere, and connect up. */
function checkActivity(mp: Major): string[] {
  const problems: string[] = [];
  const { nodes, edges } = mp.activity;
  const ids = new Set(nodes.map((n) => n.id));

  for (const ed of edges) {
    if (!ids.has(ed.from)) problems.push(`${mp.num}: edge from unknown node ${ed.from}`);
    if (!ids.has(ed.to)) problems.push(`${mp.num}: edge to unknown node ${ed.to}`);
  }

  const seat = new Map<string, string>();
  for (const n of nodes) {
    const key = `${n.row}|${n.col}`;
    if (seat.has(key)) problems.push(`${mp.num}: ${n.id} and ${seat.get(key)} share row ${n.row} column ${n.col}`);
    seat.set(key, n.id);
  }

  const out = new Map<string, number>();
  const into = new Map<string, number>();
  for (const ed of edges) {
    out.set(ed.from, (out.get(ed.from) ?? 0) + 1);
    into.set(ed.to, (into.get(ed.to) ?? 0) + 1);
  }
  for (const n of nodes) {
    const o = out.get(n.id) ?? 0;
    const i = into.get(n.id) ?? 0;
    if (n.kind === "start" && (o !== 1 || i !== 0)) problems.push(`${mp.num}: start node has ${i} in, ${o} out`);
    if (n.kind === "end" && (o !== 0 || i < 1)) problems.push(`${mp.num}: end node has ${i} in, ${o} out`);
    if (n.kind === "action" && (o !== 1 || i < 1)) problems.push(`${mp.num}: action ${n.id} has ${i} in, ${o} out`);
    if (n.kind === "decision" && o < 2) problems.push(`${mp.num}: decision ${n.id} has only ${o} branch(es)`);
    if (n.kind === "merge" && (i < 2 || o !== 1)) problems.push(`${mp.num}: merge ${n.id} has ${i} in, ${o} out`);
    if (n.kind === "fork" && (i !== 1 || o < 2)) problems.push(`${mp.num}: fork ${n.id} has ${i} in, ${o} out`);
    if (n.kind === "join" && (i < 2 || o !== 1)) problems.push(`${mp.num}: join ${n.id} has ${i} in, ${o} out`);
  }

  /* Every branch out of a decision needs a guard, or the reader cannot
     tell which way the flow went. */
  for (const n of nodes.filter((q) => q.kind === "decision")) {
    for (const ed of edges.filter((q) => q.from === n.id)) {
      if (!ed.guard) problems.push(`${mp.num}: branch ${ed.from} -> ${ed.to} has no guard`);
    }
  }

  /* Nothing may be stranded: walk forward from start and see it all. */
  const next = new Map<string, string[]>();
  for (const ed of edges) next.set(ed.from, [...(next.get(ed.from) ?? []), ed.to]);
  const start = nodes.find((n) => n.kind === "start");
  if (!start) problems.push(`${mp.num}: no start node`);
  else {
    const reached = new Set([start.id]);
    const queue = [start.id];
    while (queue.length) {
      for (const id of next.get(queue.shift()!) ?? []) {
        if (!reached.has(id)) {
          reached.add(id);
          queue.push(id);
        }
      }
    }
    for (const n of nodes) {
      if (!reached.has(n.id)) problems.push(`${mp.num}: ${n.id} cannot be reached from the start`);
    }
  }
  return problems;
}

/* ─── Main ───────────────────────────────────────────────────────────── */

/* Wrapped, so the drawing functions can be imported by the MP-10 review
   sheet without this run firing — it ends in process.exit, which used to
   take the importing script down with it before it had written a byte. */
function main() {
const outDir = path.join(process.cwd(), "public", "diagrams");
fs.mkdirSync(outDir, { recursive: true });

let problems = 0;
const report = (list: string[]) => {
  for (const p of list) console.log(`  x ${p}`);
  problems += list.length;
};

report(checkCoverage());

for (const mp of MAJORS) {
  report(checkActivity(mp));

  const slug = mp.num.toLowerCase().replace("mp-", "mp-");
  const act = drawActivity(mp, { performers: false });
  report(act.problems);
  fs.writeFileSync(path.join(outDir, `activity-${slug}.svg`), act.svg);

  console.log(
    `${mp.num}  ${mp.name.padEnd(38)} activity ${String(Math.round(act.width)).padStart(4)} x ${String(Math.round(act.height)).padStart(4)}`,
  );
}

/* Sequences are drawn per sheet, not per major process: a sheet can
   carry more than one, when a process is set to ride on another's. A
   process that does has no file of its own, so a stale one is removed. */
for (const sheet of SEQUENCE_SHEETS) {
  const seq = drawSequence(sheet);
  report(seq.problems);
  fs.writeFileSync(path.join(outDir, `sequence-${sheet.key}.svg`), seq.svg);
  console.log(
    `${sheet.num.padEnd(15)} sequence ${String(Math.round(seq.width)).padStart(4)} x ${String(Math.round(seq.height)).padStart(4)}   ${sheet.sequence.messages.length} messages`,
  );
}
for (const mp of MAJORS.filter((m) => m.sequenceOn)) {
  const stale = path.join(outDir, `sequence-${mp.num.toLowerCase()}.svg`);
  if (fs.existsSync(stale)) fs.unlinkSync(stale);
}

const dep = drawDeployment();
report(dep.problems);
fs.writeFileSync(path.join(outDir, "deployment.svg"), dep.svg);
console.log(`      ${"Deployment".padEnd(38)}          ${String(Math.round(dep.width)).padStart(4)} x ${String(Math.round(dep.height)).padStart(4)}`);

console.log(problems === 0 ? "\ngeometry OK" : `\n${problems} problem(s)`);
process.exit(problems === 0 ? 0 : 1);
}

if (/major-render\.ts$/.test(process.argv[1] ?? "")) main();
