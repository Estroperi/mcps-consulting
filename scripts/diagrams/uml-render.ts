/**
 * Draw the activity and sequence diagrams.
 *
 *   npx tsx scripts/diagrams/uml-render.ts
 *
 * Black on white, Arial, same as every other diagram in the chapter, so
 * the whole paper prints as one document.
 *
 * ── Activity, portrait ──────────────────────────────────────────────
 *
 * Lanes are vertical columns with their names in a header band, read
 * left to right in the same order as the DFDs: the entities, then
 * System, then Data Store. The flow runs down the page, which is what
 * makes it portrait and what makes it readable on a printed A4.
 *
 * Every node gets its own row. That is the rule that keeps the lines
 * clean: an edge between two nodes in the same lane is a straight
 * vertical, and an edge that changes lane is one elbow through the gap
 * between their rows. Nothing needs to be routed around anything,
 * because nothing shares a row with anything else.
 *
 * ── Sequence ────────────────────────────────────────────────────────
 *
 * Lifelines across the top, time down the page, one message per row.
 * Actors are stick figures, everything else is a named box. Activation
 * bars are drawn from the first message a lifeline receives to the last
 * it sends, which is what a reader checks them for.
 */

import fs from "node:fs";
import path from "node:path";
import { ACTIVITIES, SEQUENCES, type Activity, type Sequence } from "./uml";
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
  pad: 22,
  laneW: 214,
  /** Routing gutter down the right of each lane, kept clear of the boxes. */
  gutter: 46,
  headH: 30,
  rowGap: 30,
  actionW: 152,
  actionH: 44,
  objectW: 160,
  objectH: 36,
  decision: 17,
  node: 13,
  size: 9,
};

function drawActivity(a: Activity): { svg: string; width: number; height: number; problems: string[] } {
  const problems: string[] = [];
  const laneX = new Map(a.lanes.map((l, i) => [l.id, A.pad + i * A.laneW]));
  /* Boxes sit left of centre so the right of each lane stays free. An
     edge that skips a row has to get past whatever it is skipping, and
     the only place to do that without leaving the lane is here. */
  const cx = (lane: string) => (laneX.get(lane) ?? A.pad) + (A.laneW - A.gutter) / 2;

  /* One node per row. Row height depends on what sits in it. */
  const h = (n: Activity["nodes"][number]) =>
    n.kind === "action"
      ? Math.max(A.actionH, wrap(n.text, A.actionW - 14, A.size).length * (A.size + 2.5) + 18)
      : n.kind === "object"
        ? A.objectH
        : n.kind === "decision"
          ? A.decision * 2
          : A.node;

  let y = A.pad + A.headH + 18;
  const pos = new Map<string, { x: number; y: number; h: number; row: number; lane: string }>();
  a.nodes.forEach((n, row) => {
    const nh = h(n);
    pos.set(n.id, { x: cx(n.lane), y: y + nh / 2, h: nh, row, lane: n.lane });
    y += nh + A.rowGap;
  });
  const height = y - A.rowGap + A.pad;
  const width = A.pad * 2 + a.lanes.length * A.laneW;

  const parts: string[] = [];
  const labels: string[] = [];

  /* Lane bands. The header rule is heavier than the dividers so the
     names read as a title row rather than as another node. */
  a.lanes.forEach((l, i) => {
    const x = A.pad + i * A.laneW;
    parts.push(box(x, A.pad, A.laneW, A.headH));
    parts.push(centred(x + A.laneW / 2, A.pad + A.headH / 2, l.name, A.laneW - 12, 10, "bold"));
    parts.push(box(x, A.pad + A.headH, A.laneW, height - A.pad - A.headH));
  });

  /* Edges first, so nodes cover the ends.
   *
   * A same-lane edge is a straight vertical only when there is nothing
   * between the two rows. When there is — a decision's second branch, or
   * a step that hands off past the one below it — the line goes out into
   * the lane's gutter and back, because drawn straight it would run
   * through whatever it was skipping and read as connecting to it. */
  let channel = 0;
  for (const e of a.edges) {
    const f = pos.get(e.from);
    const t = pos.get(e.to);
    if (!f || !t) {
      problems.push(`${a.parent}: edge ${e.from} → ${e.to} has no position`);
      continue;
    }
    const fromB: Pt = [f.x, f.y + f.h / 2];
    const toT: Pt = [t.x, t.y - t.h / 2];
    const sameLane = Math.abs(f.x - t.x) < 0.5;
    const blocked =
      sameLane &&
      a.nodes.some((nd) => {
        const q = pos.get(nd.id)!;
        return q.lane === f.lane && q.row > Math.min(f.row, t.row) && q.row < Math.max(f.row, t.row);
      });

    let pts: Pt[];
    /* The guard's anchor matters more than its position. A decision's two
       branches leave the same point, so both guards want the same spot:
       the straight one is pushed left of the line and the routed one
       right of it, and they stop fighting. */
    let guardAt: Pt;
    let guardAnchor: "start" | "end";
    if (sameLane && !blocked) {
      pts = [fromB, toT];
      guardAt = [f.x - 7, fromB[1] + 14];
      guardAnchor = "end";
    } else if (!sameLane) {
      const my = (fromB[1] + toT[1]) / 2;
      pts = [fromB, [f.x, my], [t.x, my], toT];
      guardAt = [f.x + (t.x > f.x ? 9 : -9), my - 5];
      guardAnchor = t.x > f.x ? "start" : "end";
    } else {
      const gx = (laneX.get(f.lane) ?? A.pad) + A.laneW - A.gutter + 14 + (channel++ % 3) * 12;
      const out = fromB[1] + 13;
      const back = toT[1] - 15;
      pts = [fromB, [f.x, out], [gx, out], [gx, back], [t.x, back], toT];
      guardAt = [f.x + 9, out - 5];
      guardAnchor = "start";
    }
    parts.push(edge(pts));

    if (e.guard) {
      const label = `[${e.guard}]`;
      const w = textW(label, 8.5);
      const x0 = guardAnchor === "end" ? guardAt[0] - w : guardAt[0];
      labels.push(`<rect x="${x0 - 3}" y="${guardAt[1] - 8}" width="${w + 6}" height="11" fill="#fff"/>`);
      labels.push(text(guardAt[0], guardAt[1], label, { size: 8.5, anchor: guardAnchor }));
    }
  }

  /* Nodes. */
  for (const n of a.nodes) {
    const p = pos.get(n.id)!;
    if (n.kind === "start") {
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${A.node / 2}" fill="#000"/>`);
    } else if (n.kind === "end") {
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${A.node / 2}" fill="none" stroke="#000" stroke-width="1"/>`);
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${A.node / 2 - 3.5}" fill="#000"/>`);
    } else if (n.kind === "decision") {
      const r = A.decision;
      parts.push(
        `<path d="M ${p.x} ${p.y - r} L ${p.x + r} ${p.y} L ${p.x} ${p.y + r} L ${p.x - r} ${p.y} Z" fill="#fff" stroke="#000" stroke-width="1"/>`,
      );
    } else if (n.kind === "action") {
      parts.push(box(p.x - A.actionW / 2, p.y - p.h / 2, A.actionW, p.h, 10));
      parts.push(centred(p.x, p.y, n.text, A.actionW - 14, A.size, "bold"));
    } else {
      /* Object node: square corners, name with a leading colon, state in
         brackets underneath. Square because that is what tells a reader
         it is data rather than a step. */
      parts.push(box(p.x - A.objectW / 2, p.y - p.h / 2, A.objectW, p.h));
      parts.push(text(p.x, p.y - 2, `: ${n.text}`, { size: A.size, anchor: "middle" }));
      if (n.state) {
        parts.push(text(p.x, p.y + 11, `[${n.state}]`, { size: 8, anchor: "middle" }));
      }
      if (textW(`: ${n.text}`, A.size) > A.objectW - 10) {
        problems.push(`${a.parent}: object ": ${n.text}" is wider than its box`);
      }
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

const S = {
  pad: 24,
  headH: 34,
  actorH: 46,
  colW: 210,
  rowH: 34,
  top: 30,
  bar: 9,
  size: 9,
};

function drawSequence(s: Sequence): { svg: string; width: number; height: number; problems: string[] } {
  const problems: string[] = [];

  /* Columns are sized from the longest message rather than fixed, because
     a label that does not fit between two lifelines has nowhere else to
     go — it either overlaps the next one or overlaps the lifeline. */
  const widest = Math.max(
    0,
    ...s.messages
      .filter((m) => m.kind !== "self")
      .map((m) => textW(`${m.n}: ${m.text}`, S.size) / Math.max(1, Math.abs(
        s.lifelines.findIndex((l) => l.id === m.to) - s.lifelines.findIndex((l) => l.id === m.from),
      ))),
  );
  const colW = Math.max(S.colW, Math.ceil(widest) + 34);
  const x = new Map(s.lifelines.map((l, i) => [l.id, S.pad + colW / 2 + i * colW]));
  const headTop = S.pad;
  const headBottom = headTop + S.actorH;

  const y = (n: number) => headBottom + S.top + (n - 1) * S.rowH;
  const height = y(s.messages.length) + 60;
  const width = S.pad * 2 + s.lifelines.length * colW;

  const parts: string[] = [];
  const labels: string[] = [];

  /* Activation bars: first receipt to last send, per lifeline. */
  const span = new Map<string, { a: number; b: number }>();
  for (const m of s.messages) {
    for (const id of [m.from, m.to]) {
      const e = span.get(id) ?? { a: m.n, b: m.n };
      span.set(id, { a: Math.min(e.a, m.n), b: Math.max(e.b, m.n) });
    }
  }

  for (const l of s.lifelines) {
    const lx = x.get(l.id)!;
    if (l.actor) {
      const cy = headTop + 14;
      parts.push(`<circle cx="${lx}" cy="${cy}" r="5.5" fill="#fff" stroke="#000" stroke-width="1"/>`);
      parts.push(line(lx, cy + 5.5, lx, cy + 19));
      parts.push(line(lx - 8, cy + 11, lx + 8, cy + 11));
      parts.push(line(lx, cy + 19, lx - 7, cy + 29));
      parts.push(line(lx, cy + 19, lx + 7, cy + 29));
      parts.push(text(lx, headBottom + 10, l.name, { size: 9.5, anchor: "middle", weight: "bold" }));
    } else {
      const w = Math.min(colW - 28, Math.max(96, textW(l.name, 9.5) + 22));
      parts.push(box(lx - w / 2, headTop, w, S.headH));
      parts.push(centred(lx, headTop + S.headH / 2, l.name, w - 10, 9.5, "bold"));
    }
    /* The lifeline itself, dashed, from the head to the foot. */
    const top = l.actor ? headBottom + 14 : headTop + S.headH;
    parts.push(line(lx, top, lx, height - S.pad, "4 3"));

    const sp = span.get(l.id);
    if (sp) {
      const a = y(sp.a) - 8;
      const b = y(sp.b) + 8;
      parts.push(box(lx - S.bar / 2, a, S.bar, b - a));
    }
  }

  for (const m of s.messages) {
    const my = y(m.n);
    const fx = x.get(m.from)!;
    const tx = x.get(m.to)!;
    const dash = m.kind === "return" ? "5 3" : "";

    if (m.kind === "self") {
      const r = 22;
      const pts: Pt[] = [
        [fx + S.bar / 2, my - 6],
        [fx + S.bar / 2 + r, my - 6],
        [fx + S.bar / 2 + r, my + 8],
        [fx + S.bar / 2 + 1, my + 8],
      ];
      parts.push(edge(pts, dash));
      labels.push(text(fx + S.bar / 2 + r + 8, my + 1, `${m.n}: ${m.text}`, { size: S.size }));
      continue;
    }

    const dir = tx > fx ? 1 : -1;
    const from: Pt = [fx + dir * (S.bar / 2), my];
    const to: Pt = [tx - dir * (S.bar / 2), my];
    parts.push(edge([from, to], dash));

    const label = `${m.n}: ${m.text}`;
    const mid = (from[0] + to[0]) / 2;
    const w = textW(label, S.size);
    if (w > Math.abs(to[0] - from[0]) - 8) {
      problems.push(`${s.parent}: message ${m.n} "${m.text}" is wider than its arrow`);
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

let problems = 0;

for (const a of ACTIVITIES) {
  const r = drawActivity(a);
  for (const p of r.problems) console.log(`  x ${p}`);
  problems += r.problems.length;
  fs.writeFileSync(path.join(outDir, `activity-${a.parent.replace(".", "-")}.svg`), r.svg);
  console.log(
    `activity ${a.parent.padEnd(5)} ${String(a.nodes.length).padStart(3)} nodes  ${String(Math.round(r.width)).padStart(4)} x ${String(Math.round(r.height)).padStart(4)}`,
  );
}

for (const s of SEQUENCES) {
  const r = drawSequence(s);
  for (const p of r.problems) console.log(`  x ${p}`);
  problems += r.problems.length;
  fs.writeFileSync(path.join(outDir, `sequence-${s.parent.replace(".", "-")}.svg`), r.svg);
  console.log(
    `sequence ${s.parent.padEnd(5)} ${String(s.messages.length).padStart(3)} msgs   ${String(Math.round(r.width)).padStart(4)} x ${String(Math.round(r.height)).padStart(4)}`,
  );
}

console.log(problems === 0 ? "\ngeometry OK" : `\n${problems} problem(s)`);
process.exit(problems === 0 ? 0 : 1);
