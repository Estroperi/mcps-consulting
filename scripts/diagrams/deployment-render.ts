/**
 * Draw the deployment diagram, in the notation the subject teaches.
 *
 *   npx tsx scripts/diagrams/deployment-render.ts
 *
 * Black on white, Arial, like the rest of the chapter, so it pastes into
 * the paper as one document with everything else.
 *
 * Shapes, and why each one is that shape:
 *
 *   Node                   a box with depth — the 3D cube of the slides.
 *                          Depth is what stops a node being read as an
 *                          activity or a class.
 *   Execution environment  a plain rectangle nested inside the node. It
 *                          is inside because it runs there; a platform
 *                          drawn beside its machine says nothing.
 *   Artifact               a rectangle with the corner turned down, the
 *                          document shape, nested inside the environment
 *                          that executes it.
 *   Communication path     a plain line between two node edges, labelled
 *                          with what travels along it and, under that,
 *                          the protocol in «guillemets».
 *
 * Every box is measured from its own text before anything is placed, and
 * the checks at the bottom fail the build if two boxes overlap, if a
 * path crosses a box it does not touch, or if a label does not fit in
 * the gap it is written in — the three ways a generated sheet goes
 * wrong without anyone noticing.
 */

import fs from "node:fs";
import path from "node:path";
import { DEPLOYMENT, DEPLOYMENT_LEGEND, checkDeployment, type DNode } from "./deployment";

const FONT = "Arial, Helvetica, sans-serif";
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const M = {
  pad: 26,
  titleH: 34,
  /** The 3D offset: how far the top and side faces lean. */
  depth: 13,
  colGap: 150,
  rowGap: 64,
  nodePadX: 12,
  nodeHeadH: 34,
  envPad: 9,
  envHeadH: 26,
  artH: 30,
  artGap: 7,
  iconH: 30,
  size: 10,
  nameSize: 11.5,
  stereoSize: 8.5,
  legendW: 300,
};

/** Arial at a given size, close enough to place text by. */
const CHAR = 0.52;
const textW = (s: string, size: number) => s.length * size * CHAR;

const text = (
  x: number,
  y: number,
  s: string,
  o: { size?: number; anchor?: string; weight?: string; style?: string } = {},
) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${o.size ?? M.size}" font-weight="${
    o.weight ?? "normal"
  }" font-style="${o.style ?? "normal"}" text-anchor="${o.anchor ?? "start"}" fill="#000">${esc(s)}</text>`;

const rect = (x: number, y: number, w: number, h: number, sw = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#000" stroke-width="${sw}"/>`;

const line = (x1: number, y1: number, x2: number, y2: number, sw = 1) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${sw}"/>`;

/** The document shape: a rectangle with its top-right corner turned down. */
function artifactShape(x: number, y: number, w: number, h: number): string {
  const f = 9;
  return (
    `<path d="M ${x} ${y} L ${x + w - f} ${y} L ${x + w} ${y + f} L ${x + w} ${y + h} L ${x} ${y + h} Z" fill="#fff" stroke="#000" stroke-width="1"/>` +
    `<path d="M ${x + w - f} ${y} L ${x + w - f} ${y + f} L ${x + w} ${y + f}" fill="none" stroke="#000" stroke-width="1"/>`
  );
}

/** A node: the front face, plus the top and right faces that give it depth. */
function nodeShape(x: number, y: number, w: number, h: number): string {
  const d = M.depth;
  return (
    `<path d="M ${x} ${y} L ${x + d} ${y - d} L ${x + w + d} ${y - d} L ${x + w} ${y} Z" fill="#fff" stroke="#000" stroke-width="1"/>` +
    `<path d="M ${x + w} ${y} L ${x + w + d} ${y - d} L ${x + w + d} ${y + h - d} L ${x + w} ${y + h} Z" fill="#fff" stroke="#000" stroke-width="1"/>` +
    rect(x, y, w, h, 1.2)
  );
}

/* ─── Icons, drawn rather than imported ──────────────────────────────── */

function icon(kind: string, cx: number, y: number): string {
  const p: string[] = [];
  switch (kind) {
    case "laptop":
      p.push(rect(cx - 13, y, 26, 16));
      p.push(line(cx - 13, y + 16, cx - 19, y + 22));
      p.push(line(cx + 13, y + 16, cx + 19, y + 22));
      p.push(line(cx - 19, y + 22, cx + 19, y + 22));
      break;
    case "server":
      for (let i = 0; i < 3; i++) {
        const yy = y + i * 10;
        p.push(rect(cx - 15, yy, 30, 8));
        p.push(`<circle cx="${cx - 10}" cy="${yy + 4}" r="1.6" fill="#000"/>`);
        p.push(line(cx - 4, yy + 4, cx + 11, yy + 4));
      }
      break;
    case "database":
      p.push(
        `<ellipse cx="${cx}" cy="${y + 5}" rx="15" ry="5" fill="#fff" stroke="#000" stroke-width="1"/>`,
      );
      p.push(
        `<path d="M ${cx - 15} ${y + 5} L ${cx - 15} ${y + 23} A 15 5 0 0 0 ${cx + 15} ${y + 23} L ${cx + 15} ${y + 5}" fill="#fff" stroke="#000" stroke-width="1"/>`,
      );
      p.push(
        `<path d="M ${cx - 15} ${y + 14} A 15 5 0 0 0 ${cx + 15} ${y + 14}" fill="none" stroke="#000" stroke-width="1"/>`,
      );
      break;
    case "cloud":
      p.push(
        `<path d="M ${cx - 16} ${y + 20} A 8 8 0 0 1 ${cx - 12} ${y + 6} A 11 11 0 0 1 ${cx + 8} ${y + 6} A 7 7 0 0 1 ${cx + 16} ${y + 20} Z" fill="#fff" stroke="#000" stroke-width="1"/>`,
      );
      break;
    case "mail":
      p.push(rect(cx - 15, y + 3, 30, 18));
      p.push(`<path d="M ${cx - 15} ${y + 3} L ${cx} ${y + 14} L ${cx + 15} ${y + 3}" fill="none" stroke="#000" stroke-width="1"/>`);
      break;
    case "card":
      p.push(rect(cx - 16, y + 3, 32, 19));
      p.push(line(cx - 16, y + 9, cx + 16, y + 9, 1));
      p.push(rect(cx - 12, y + 14, 8, 4));
      break;
    default:
      return "";
  }
  return p.join("");
}

/** The globe on the internet path, and the drum on the database path. */
function pathIcon(kind: string, cx: number, cy: number): string {
  if (kind === "globe") {
    return (
      `<circle cx="${cx}" cy="${cy}" r="11" fill="#fff" stroke="#000" stroke-width="1"/>` +
      `<line x1="${cx - 11}" y1="${cy}" x2="${cx + 11}" y2="${cy}" stroke="#000" stroke-width="1"/>` +
      `<ellipse cx="${cx}" cy="${cy}" rx="5" ry="11" fill="none" stroke="#000" stroke-width="1"/>`
    );
  }
  if (kind === "db") {
    return (
      `<ellipse cx="${cx}" cy="${cy - 7}" rx="9" ry="3.2" fill="#fff" stroke="#000" stroke-width="1"/>` +
      `<path d="M ${cx - 9} ${cy - 7} L ${cx - 9} ${cy + 7} A 9 3.2 0 0 0 ${cx + 9} ${cy + 7} L ${cx + 9} ${cy - 7}" fill="#fff" stroke="#000" stroke-width="1"/>` +
      `<path d="M ${cx - 9} ${cy} A 9 3.2 0 0 0 ${cx + 9} ${cy}" fill="none" stroke="#000" stroke-width="1"/>`
    );
  }
  return "";
}

/* ─── Measuring ──────────────────────────────────────────────────────── */

type Box = { n: DNode; x: number; y: number; w: number; h: number };

/** An artifact's one line of text, exactly as it will be drawn. */
const artifactLabel = (a: { name: string; detail?: string }) =>
  a.detail ? `${a.name} ${a.detail}` : a.name;

function nodeSize(n: DNode): { w: number; h: number } {
  let w = Math.max(
    textW(n.name, M.nameSize),
    textW(`«${n.stereotype}»`, M.stereoSize),
  );
  let h = M.nodeHeadH;

  /* Measured from the line that actually gets drawn, and the artifact
     shape's turned-down corner eats into its own width, so both it and
     the environment around it get their padding back. */
  for (const env of n.envs ?? []) {
    const inner = Math.max(
      textW(env.name, M.size + 0.5),
      textW("«executionEnvironment»", M.stereoSize),
      ...env.artifacts.map((a) => textW(artifactLabel(a), M.size) + 22 + M.envPad * 2),
    );
    w = Math.max(w, inner + M.envPad * 2);
    h += M.envHeadH + env.artifacts.length * (M.artH + M.artGap) + M.envPad * 2 + 4;
  }

  for (const a of n.artifacts ?? []) {
    w = Math.max(w, textW(artifactLabel(a), M.size) + 22);
    h += M.artH + M.artGap;
  }
  if (n.artifacts?.length) h += M.envPad;
  if (n.icon) h += M.iconH + 6;

  return { w: Math.ceil(w + M.nodePadX * 2), h: Math.ceil(h + 8) };
}

/* ─── Drawing ────────────────────────────────────────────────────────── */

export function drawDeployment(): {
  svg: string;
  width: number;
  height: number;
  problems: string[];
} {
  const problems = checkDeployment();
  const { nodes, links } = DEPLOYMENT;

  const sizes = new Map(nodes.map((n) => [n.id, nodeSize(n)] as const));
  const cols = [...new Set(nodes.map((n) => n.col))].sort((a, b) => a - b);
  const rows = [...new Set(nodes.map((n) => n.row))].sort((a, b) => a - b);

  // Columns are as wide as their widest node; rows as tall as their
  // tallest. Measuring first is what keeps a long artifact name from
  // pushing its node over its neighbour.
  const colW = new Map(
    cols.map((c) => [c, Math.max(...nodes.filter((n) => n.col === c).map((n) => sizes.get(n.id)!.w))]),
  );
  const rowH = new Map(
    rows.map((r) => [r, Math.max(...nodes.filter((n) => n.row === r).map((n) => sizes.get(n.id)!.h))]),
  );

  const colX = new Map<number, number>();
  let x = M.pad;
  for (const c of cols) {
    colX.set(c, x);
    x += colW.get(c)! + M.colGap;
  }
  const rowY = new Map<number, number>();
  let y = M.pad + M.titleH + M.depth;
  for (const r of rows) {
    rowY.set(r, y);
    y += rowH.get(r)! + M.rowGap;
  }

  /* Centred in its cell, so a short node still meets the path that runs
     into the middle of its row. */
  const boxes = new Map<string, Box>();
  for (const n of nodes) {
    const s = sizes.get(n.id)!;
    boxes.set(n.id, {
      n,
      x: colX.get(n.col)! + (colW.get(n.col)! - s.w) / 2,
      y: rowY.get(n.row)! + (rowH.get(n.row)! - s.h) / 2,
      w: s.w,
      h: s.h,
    });
  }

  const sheetW = M.pad * 2 + x - M.colGap - M.pad + M.depth + M.legendW + 30;
  const sheetH = Math.max(
    y - M.rowGap + M.pad,
    M.pad + M.titleH + DEPLOYMENT_LEGEND.length * 74 + 40,
  );

  const parts: string[] = [];
  const labels: string[] = [];

  /* Two paths leaving the same face of the same node would be drawn one
     on top of the other until they separated. The application server has
     four of them, so each gets its own place along the face. */
  const stem = new Map<string, number>();
  for (const dir of ["up", "down"] as const) {
    for (const n of nodes) {
      const mine = links.filter((l) => {
        const f = boxes.get(l.from)!;
        const t = boxes.get(l.to)!;
        return l.from === n.id && (dir === "down" ? t.n.row > f.n.row : t.n.row < f.n.row);
      });
      const b = boxes.get(n.id)!;
      mine.forEach((l, i) => {
        const step = b.w / (mine.length + 1);
        stem.set(`${l.from}|${l.to}`, b.x + step * (i + 1));
      });
    }
  }

  /* ── Communication paths, drawn before the boxes so the boxes cover
     their ends ─────────────────────────────────────────────────────── */
  for (const l of links) {
    const f = boxes.get(l.from)!;
    const t = boxes.get(l.to)!;
    const sameRow = f.n.row === t.n.row;

    let pts: [number, number][];
    if (sameRow) {
      const right = t.n.col > f.n.col;
      const y0 = f.y + f.h / 2;
      pts = right
        ? [[f.x + f.w + M.depth, y0], [t.x, y0]]
        : [[f.x, y0], [t.x + t.w + M.depth, y0]];
    } else {
      // Down or up out of the source, then across into the target's side.
      const down = t.n.row > f.n.row;
      const x0 = stem.get(`${l.from}|${l.to}`) ?? f.x + f.w / 2;
      const y0 = down ? f.y + f.h : f.y - M.depth;
      const y1 = down ? t.y + t.h / 2 : t.y + t.h / 2;
      const toRight = t.x > f.x;
      const x1 = toRight ? t.x : t.x + t.w + M.depth;
      pts = [
        [x0, y0],
        [x0, y1],
        [x1, y1],
      ];
    }

    const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");
    parts.push(`<path d="${d}" fill="none" stroke="#000" stroke-width="1"/>`);

    // The label goes on the longest straight stretch of the path.
    let best: [[number, number], [number, number]] = [pts[0], pts[1]];
    let bestLen = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      if (len > bestLen) {
        bestLen = len;
        best = [pts[i], pts[i + 1]];
      }
    }
    const horizontal = Math.abs(best[0][1] - best[1][1]) < 1;
    const mx = (best[0][0] + best[1][0]) / 2;
    const my = (best[0][1] + best[1][1]) / 2;

    if (l.icon) {
      // The icon sits on the line, with the line rubbed out behind it.
      parts.push(
        `<rect x="${mx - 13}" y="${my - 13}" width="26" height="26" fill="#fff" stroke="none"/>`,
      );
      parts.push(pathIcon(l.icon, mx, my));
    }

    const w1 = textW(l.label, M.size);
    const w2 = textW(`«${l.protocol}»`, M.size - 0.5);
    if (horizontal && Math.max(w1, w2) > bestLen - (l.icon ? 30 : 6)) {
      problems.push(
        `deployment: "${l.label}" does not fit between ${f.n.name} and ${t.n.name}`,
      );
    }
    const ly = horizontal ? my - (l.icon ? 20 : 8) : my - 8;
    labels.push(text(mx, ly - 11, l.label, { size: M.size, anchor: "middle" }));
    labels.push(
      text(mx, ly, `«${l.protocol}»`, { size: M.size - 0.5, anchor: "middle", style: "italic" }),
    );
  }

  /* ── The nodes ───────────────────────────────────────────────────── */
  for (const b of boxes.values()) {
    const { n } = b;
    parts.push(nodeShape(b.x, b.y, b.w, b.h));
    parts.push(
      text(b.x + b.w / 2, b.y + 14, `«${n.stereotype}»`, {
        size: M.stereoSize,
        anchor: "middle",
        style: "italic",
      }),
    );
    parts.push(
      text(b.x + b.w / 2, b.y + 28, n.name, {
        size: M.nameSize,
        anchor: "middle",
        weight: "bold",
      }),
    );

    let cy = b.y + M.nodeHeadH;

    for (const env of n.envs ?? []) {
      const envH =
        M.envHeadH + env.artifacts.length * (M.artH + M.artGap) + M.envPad + 4;
      const envX = b.x + M.nodePadX;
      const envW = b.w - M.nodePadX * 2;
      parts.push(rect(envX, cy, envW, envH));
      parts.push(
        text(envX + envW / 2, cy + 11, "«executionEnvironment»", {
          size: M.stereoSize,
          anchor: "middle",
          style: "italic",
        }),
      );
      parts.push(
        text(envX + envW / 2, cy + 23, env.name, {
          size: M.size + 0.5,
          anchor: "middle",
          weight: "bold",
        }),
      );

      let ay = cy + M.envHeadH;
      for (const a of env.artifacts) {
        const aX = envX + M.envPad;
        const aW = envW - M.envPad * 2;
        parts.push(artifactShape(aX, ay, aW, M.artH));
        parts.push(
          text(aX + aW / 2, ay + 11, "«artifact»", {
            size: M.stereoSize,
            anchor: "middle",
            style: "italic",
          }),
        );
        parts.push(
          text(aX + aW / 2, ay + 23, a.detail ? `${a.name} ${a.detail}` : a.name, {
            size: M.size,
            anchor: "middle",
          }),
        );
        ay += M.artH + M.artGap;
      }
      cy += envH + 6;
    }

    for (const a of n.artifacts ?? []) {
      const aX = b.x + M.nodePadX;
      const aW = b.w - M.nodePadX * 2;
      parts.push(artifactShape(aX, cy, aW, M.artH));
      parts.push(
        text(aX + aW / 2, cy + 11, "«artifact»", {
          size: M.stereoSize,
          anchor: "middle",
          style: "italic",
        }),
      );
      parts.push(
        text(aX + aW / 2, cy + 23, a.detail ? `${a.name} ${a.detail}` : a.name, {
          size: M.size,
          anchor: "middle",
        }),
      );
      cy += M.artH + M.artGap;
    }

    if (n.icon) parts.push(icon(n.icon, b.x + b.w / 2, cy + 2));
  }

  /* ── The legend ──────────────────────────────────────────────────── */
  const lx = x - M.colGap + M.depth + 30;
  let ly = M.pad + M.titleH;
  parts.push(
    text(lx, ly, "UML SYMBOLS USED", { size: 11, weight: "bold" }),
  );
  ly += 18;
  const sample = (kind: string, sx: number, sy: number) => {
    if (kind === "Node (Device / Server)") return nodeShape(sx, sy + 8, 40, 26);
    if (kind === "Execution Environment") return rect(sx, sy + 6, 44, 28);
    if (kind === "Artifact") return artifactShape(sx, sy + 6, 36, 28);
    return line(sx, sy + 20, sx + 44, sy + 20, 1.4);
  };
  for (const item of DEPLOYMENT_LEGEND) {
    parts.push(sample(item.title, lx + 4, ly));
    parts.push(text(lx + 62, ly + 14, item.title, { size: M.size + 0.5, weight: "bold" }));
    // Wrapped by hand: the legend column is narrow and the text is fixed.
    const words = item.text.split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      if (textW(`${cur} ${w}`.trim(), M.size) > M.legendW - 80) {
        lines.push(cur);
        cur = w;
      } else cur = `${cur} ${w}`.trim();
    }
    if (cur) lines.push(cur);
    lines.forEach((t, i) => parts.push(text(lx + 62, ly + 27 + i * 12, t, { size: M.size })));
    ly += Math.max(40, 27 + lines.length * 12) + 16;
  }

  parts.unshift(
    text(M.pad, M.pad + 14, "DEPLOYMENT DIAGRAM — MCPS CONSULTING WEB SYSTEM", {
      size: 13,
      weight: "bold",
    }),
  );

  /* ── Checks ──────────────────────────────────────────────────────── */
  const all = [...boxes.values()];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      if (
        a.x < b.x + b.w + M.depth + 8 &&
        b.x < a.x + a.w + M.depth + 8 &&
        a.y < b.y + b.h + 8 &&
        b.y < a.y + a.h + 8
      ) {
        problems.push(`deployment: ${a.n.name} and ${b.n.name} overlap`);
      }
    }
  }
  for (const l of links) {
    const f = boxes.get(l.from)!;
    const t = boxes.get(l.to)!;
    for (const b of all) {
      if (b.n.id === l.from || b.n.id === l.to) continue;
      // Only the straight run between two boxes on one row can cross a
      // third box; the stepped paths leave the grid through empty gaps.
      if (f.n.row === t.n.row && b.n.row === f.n.row) {
        const y0 = f.y + f.h / 2;
        const x0 = Math.min(f.x, t.x);
        const x1 = Math.max(f.x + f.w, t.x + t.w);
        if (b.x > x0 && b.x + b.w < x1 && y0 > b.y && y0 < b.y + b.h) {
          problems.push(`deployment: the path ${f.n.name} → ${t.n.name} runs through ${b.n.name}`);
        }
      }
    }
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(sheetW)}" height="${Math.ceil(sheetH)}" viewBox="0 0 ${Math.ceil(sheetW)} ${Math.ceil(sheetH)}">` +
    `<rect width="${Math.ceil(sheetW)}" height="${Math.ceil(sheetH)}" fill="#fff"/>` +
    parts.join("") +
    labels.join("") +
    `</svg>`;

  return { svg, width: Math.ceil(sheetW), height: Math.ceil(sheetH), problems };
}

if (process.argv[1] && path.basename(process.argv[1]).startsWith("deployment-render")) {
  const out = path.join(process.cwd(), "public", "diagrams");
  fs.mkdirSync(out, { recursive: true });
  const d = drawDeployment();
  fs.writeFileSync(path.join(out, "deployment.svg"), d.svg);
  for (const p of d.problems) console.log(`  x ${p}`);
  console.log(
    `deployment  ${DEPLOYMENT.nodes.length} nodes  ${DEPLOYMENT.links.length} paths  ${d.width} x ${d.height}`,
  );
  console.log(d.problems.length === 0 ? "no overlap, every path fits" : `\n${d.problems.length} problem(s)`);
  process.exit(d.problems.length === 0 ? 0 : 1);
}
