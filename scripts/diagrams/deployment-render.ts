/**
 * Draw the deployment diagram, in the notation the subject teaches.
 *
 *   npx tsx scripts/diagrams/deployment-render.ts
 *
 * Black on white, Arial, like the rest of the chapter, so it pastes into
 * the paper as one document with everything else.
 *
 * Laid out the way the slides lay out their Sample Deployment
 * Architecture, and placed by hand rather than on a grid:
 *
 *   actors  →  Client Device  —globe—  Application Server  —drum—  Database Server    UML Symbols Used
 *                   │                  │        │        │
 *                   └──── Payment Gateway   Email Service   AI Service
 *
 * The spine is one row, every node centred on the same line, so the two
 * paths along it are straight. The outside services hang under the
 * application server, each on a straight drop, and the payment gateway
 * sits nearest the client device because the customer pays there too.
 *
 * Every box is measured from its own text before anything is placed, and
 * the checks at the bottom fail the build if two boxes overlap, if a path
 * runs through a box it does not connect, or if any label sits on a line,
 * a box or another label.
 */

import fs from "node:fs";
import path from "node:path";
import {
  DEPLOYMENT,
  DEPLOYMENT_LEGEND,
  checkDeployment,
  type DArtifact,
  type DNode,
  type DSpec,
} from "./deployment";

const FONT = "Arial, Helvetica, sans-serif";

/** A stereotype as the slides write it, in double angle brackets: <<device>>. */
const st = (name: string) => `<<${name}>>`;
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const M = {
  pad: 28,
  titleH: 34,
  /** The 3D offset: how far the top and side faces lean. */
  depth: 12,
  nodePadX: 12,
  nodeHeadH: 38,
  envPad: 9,
  envHeadH: 28,
  artGap: 6,
  compH: 24,
  compGapX: 8,
  compGapY: 6,
  /** The narrowest a component box may be. */
  compMinW: 160,
  /** A <<Deployment Specification>> box: its stereotype over its name. */
  specH: 32,
  iconH: 30,
  /** Between two spine nodes: room for the path's picture and its label. */
  gapPath: 124,
  /** The actors' column, and the gap from it to the client device. */
  actorW: 84,
  actorGap: 36,
  /** Spine bottom to the row of outside services: room for two label lines. */
  belowGap: 92,
  belowMinW: 200,
  belowH: 54,
  belowGapX: 34,
  legendGap: 46,
  legendW: 300,
  size: 10,
  nameSize: 11.5,
  stereoSize: 8.5,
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

const line = (x1: number, y1: number, x2: number, y2: number, sw = 1, dash = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;

/* ─── Shapes ─────────────────────────────────────────────────────────── */

/** The document shape: a rectangle with its top-right corner folded down. */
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

/** The component icon: a small box with two tabs on its left side. */
function componentIcon(x: number, y: number): string {
  return rect(x, y, 10, 13) + rect(x - 3, y + 2.5, 6, 3) + rect(x - 3, y + 7.5, 6, 3);
}

/** A component: a box, with the component icon in its top-right corner. */
function componentShape(x: number, y: number, w: number, h: number): string {
  return rect(x, y, w, h) + componentIcon(x + w - 15, y + (h - 13) / 2);
}

/** A stick figure, centred on (cx, cy) at the waist. */
function actorShape(cx: number, cy: number): string {
  return (
    `<circle cx="${cx}" cy="${cy - 21}" r="6.5" fill="#fff" stroke="#000" stroke-width="1"/>` +
    line(cx, cy - 14.5, cx, cy + 4) +
    line(cx - 11, cy - 8, cx + 11, cy - 8) +
    line(cx, cy + 4, cx - 8, cy + 17) +
    line(cx, cy + 4, cx + 8, cy + 17)
  );
}

/* ─── Pictures, only the ones the slides use ─────────────────────────── */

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
      p.push(`<ellipse cx="${cx}" cy="${y + 5}" rx="15" ry="5" fill="#fff" stroke="#000" stroke-width="1"/>`);
      p.push(
        `<path d="M ${cx - 15} ${y + 5} L ${cx - 15} ${y + 23} A 15 5 0 0 0 ${cx + 15} ${y + 23} L ${cx + 15} ${y + 5}" fill="#fff" stroke="#000" stroke-width="1"/>`,
      );
      p.push(`<path d="M ${cx - 15} ${y + 14} A 15 5 0 0 0 ${cx + 15} ${y + 14}" fill="none" stroke="#000" stroke-width="1"/>`);
      break;
  }
  return p.join("");
}

/** The globe on the internet path, and the drum on the database path. */
function pathIcon(kind: string, cx: number, cy: number): string {
  if (kind === "globe") {
    return (
      `<circle cx="${cx}" cy="${cy}" r="11" fill="#fff" stroke="#000" stroke-width="1"/>` +
      line(cx - 11, cy, cx + 11, cy) +
      `<ellipse cx="${cx}" cy="${cy}" rx="5" ry="11" fill="none" stroke="#000" stroke-width="1"/>`
    );
  }
  return (
    `<ellipse cx="${cx}" cy="${cy - 7}" rx="9" ry="3.2" fill="#fff" stroke="#000" stroke-width="1"/>` +
    `<path d="M ${cx - 9} ${cy - 7} L ${cx - 9} ${cy + 7} A 9 3.2 0 0 0 ${cx + 9} ${cy + 7} L ${cx + 9} ${cy - 7}" fill="#fff" stroke="#000" stroke-width="1"/>` +
    `<path d="M ${cx - 9} ${cy} A 9 3.2 0 0 0 ${cx + 9} ${cy}" fill="none" stroke="#000" stroke-width="1"/>`
  );
}

/* ─── Measuring ──────────────────────────────────────────────────────── */

type Box = { n: DNode; x: number; y: number; w: number; h: number };
type Rect = { x: number; y: number; w: number; h: number; what: string };
type Seg = { x1: number; y1: number; x2: number; y2: number; what: string; from: string; to: string };

/** An artifact is written as the slides write it: <<artifact>>, the name in
    bold, and the file under it — three lines, so the node stays narrow. */
const artH = (a: DArtifact) => (a.detail ? 44 : 32);
const artW = (a: DArtifact) => Math.max(boldW(a.name, M.size), textW(a.detail ?? "", 9.5)) + 30;
const boldW = (s: string, size: number) => textW(s, size) * 1.08;

function drawArtifact(a: DArtifact, x: number, y: number, w: number): string {
  return (
    artifactShape(x, y, w, artH(a)) +
    text(x + w / 2, y + 11, st("artifact"), { size: M.stereoSize, anchor: "middle", style: "italic" }) +
    text(x + w / 2, y + 24, a.name, { size: M.size, anchor: "middle", weight: "bold" }) +
    (a.detail ? text(x + w / 2, y + 37, a.detail, { size: 9.5, anchor: "middle" }) : "")
  );
}

function measure(n: DNode): { w: number; h: number } {
  if (n.place === "below") {
    return { w: Math.ceil(Math.max(M.belowMinW, textW(n.name, M.nameSize) + 34)), h: M.belowH };
  }
  let w = Math.max(boldW(n.name, M.nameSize), n.stereotype ? textW(st(n.stereotype), M.stereoSize) : 0);
  let h = M.nodeHeadH;
  for (const env of n.envs ?? []) {
    const comps = env.components ?? [];
    const specs = env.specs ?? [];
    const compW = Math.max(M.compMinW, ...comps.map((c) => textW(c.name, 9.5) + 30));
    const inner = Math.max(
      boldW(env.name, M.size + 0.5) + 10,
      textW(st("executionEnvironment"), M.stereoSize),
      ...env.artifacts.map(artW),
      comps.length ? compW * 2 + M.compGapX : 0,
      ...specs.map((q) => Math.max(textW(st("Deployment Specification"), M.stereoSize), boldW(q.name, M.size)) + 20),
    );
    w = Math.max(w, inner + M.envPad * 2);
    h += envHeight(comps.length, env.artifacts, specs) + 6;
  }
  for (const a of n.artifacts ?? []) {
    w = Math.max(w, artW(a));
    h += artH(a) + M.artGap;
  }
  if (n.icon) h += M.iconH + 8;
  return { w: Math.ceil(w + M.nodePadX * 2), h: Math.ceil(h + 6) };
}

function envHeight(components: number, artifacts: DArtifact[], specs: DSpec[] = []): number {
  const rows = Math.ceil(components / 2);
  return (
    M.envHeadH +
    artifacts.reduce((h, a) => h + artH(a) + M.artGap, 0) +
    rows * (M.compH + M.compGapY) +
    specs.length * (M.specH + M.compGapY) +
    (rows || specs.length ? 2 : 0) +
    M.envPad
  );
}

/* ─── Drawing ────────────────────────────────────────────────────────── */

export function drawDeployment(): {
  svg: string;
  width: number;
  height: number;
  problems: string[];
} {
  const problems = checkDeployment();
  const { nodes, links, actors } = DEPLOYMENT;
  const sizes = new Map(nodes.map((n) => [n.id, measure(n)] as const));

  /* ── Placing ─────────────────────────────────────────────────────── */
  const spine = nodes.filter((n) => n.place === "spine");
  const below = nodes.filter((n) => n.place === "below");
  const top = M.pad + M.titleH + M.depth + 8;
  const spineH = Math.max(...spine.map((n) => sizes.get(n.id)!.h));
  const axis = Math.round(top + spineH / 2);

  /* The slides draw the three spine nodes as one row of equal, tall
     boxes, with each node's picture at its foot. So every spine node
     takes the tallest one's height, and its contents stay at the top. */
  const boxes = new Map<string, Box>();
  let cx = M.pad + M.actorW + M.actorGap;
  for (const n of spine) {
    const s = sizes.get(n.id)!;
    boxes.set(n.id, { n, x: cx, y: top, w: s.w, h: spineH });
    cx += s.w + M.depth + M.gapPath;
  }
  const spineRight = cx - M.gapPath;

  // The outside services, centred under the application server.
  const app = boxes.get("app")!;
  const bw = below.map((n) => sizes.get(n.id)!.w);
  const total = bw.reduce((a, b) => a + b, 0) + M.belowGapX * (below.length - 1);
  let bx = Math.round(app.x + app.w / 2 - total / 2);
  const by = top + spineH + M.belowGap;
  below.forEach((n, i) => {
    boxes.set(n.id, { n, x: bx, y: by, w: bw[i], h: M.belowH });
    bx += bw[i] + M.belowGapX;
  });

  const legendX = spineRight + M.legendGap;
  const width = Math.ceil(legendX + M.legendW + M.pad);

  const parts: string[] = [];
  const labels: string[] = [];
  const texts: Rect[] = [];
  const segs: Seg[] = [];

  /** A label with a white patch behind it, recorded for the checks. */
  const label = (x: number, y: number, s: string, what: string, style = "normal") => {
    const w = textW(s, M.size);
    labels.push(`<rect x="${x - w / 2 - 3}" y="${y - 10}" width="${w + 6}" height="13" fill="#fff"/>`);
    labels.push(text(x, y, s, { size: M.size, anchor: "middle", style }));
    texts.push({ x: x - w / 2 - 3, y: y - 10, w: w + 6, h: 13, what });
  };

  /* ── Communication paths ─────────────────────────────────────────── */
  for (const l of links) {
    const f = boxes.get(l.from)!;
    const t = boxes.get(l.to)!;
    const what = `${f.n.name} → ${t.n.name}`;
    const protocol = l.label ? `(${l.protocol})` : l.protocol;

    if (f.n.place === "spine" && t.n.place === "spine") {
      // Along the spine: one straight line from the right face of one to
      // the left face of the next, picture in the middle, label under it.
      const x1 = f.x + f.w + M.depth;
      const x2 = t.x;
      parts.push(line(x1, axis, x2, axis));
      segs.push({ x1, y1: axis, x2, y2: axis, what, from: l.from, to: l.to });
      const mx = (x1 + x2) / 2;
      if (l.icon) {
        parts.push(`<rect x="${mx - 13}" y="${axis - 13}" width="26" height="26" fill="#fff"/>`);
        parts.push(pathIcon(l.icon, mx, axis));
      }
      const lines = l.label ? [l.label, protocol] : [protocol];
      lines.forEach((s, i) => label(mx, axis + 30 + i * 13, s, `${what} label`));
      const room = x2 - x1 - 8;
      for (const s of lines) {
        if (textW(s, M.size) > room) problems.push(`deployment: "${s}" does not fit between ${f.n.name} and ${t.n.name}`);
      }
      continue;
    }

    if (f.n.id === "app") {
      // Straight down from the application server into the top of an
      // outside service, where the two overlap — at the service's centre
      // if the server is above it, otherwise as near to it as they share.
      const lo = Math.max(f.x + 12, t.x + M.depth + 12);
      const hi = Math.min(f.x + f.w - 12, t.x + t.w - 12);
      if (lo > hi) {
        problems.push(`deployment: ${t.n.name} is not under the application server, so it has no straight path`);
        continue;
      }
      const px = Math.round(Math.min(hi, Math.max(lo, t.x + t.w / 2)));
      const y1 = f.y + f.h;
      const y2 = t.y - M.depth;
      parts.push(line(px, y1, px, y2));
      segs.push({ x1: px, y1, x2: px, y2, what, from: l.from, to: l.to });
      const lines = [l.label ?? "", protocol].filter(Boolean);
      const my = (y1 + y2) / 2;
      lines.forEach((s, i) => {
        const w = textW(s, M.size);
        const lx = px + 8 + w / 2;
        label(lx, my - 3 + i * 13, s, `${what} label`, i === lines.length - 1 && l.label ? "normal" : "normal");
      });
      continue;
    }

    // From the client device: down out of its bottom, then right into the
    // left face of the service.
    const px = Math.round(f.x + f.w / 2);
    const y1 = f.y + f.h;
    const ty = t.y + t.h / 2;
    parts.push(`<path d="M ${px} ${y1} L ${px} ${ty} L ${t.x} ${ty}" fill="none" stroke="#000" stroke-width="1"/>`);
    segs.push({ x1: px, y1, x2: px, y2: ty, what, from: l.from, to: l.to });
    segs.push({ x1: px, y1: ty, x2: t.x, y2: ty, what, from: l.from, to: l.to });
    const mx = (px + t.x) / 2;
    if (l.label) label(mx, ty - 6, l.label, `${what} label`);
    label(mx, ty + 16, protocol, `${what} protocol`);
    const room = t.x - px - 8;
    for (const s of [l.label ?? "", protocol]) {
      if (textW(s, M.size) > room) problems.push(`deployment: "${s}" does not fit beside the path to ${t.n.name}`);
    }
  }

  /* ── The nodes ───────────────────────────────────────────────────── */
  for (const b of boxes.values()) {
    const { n } = b;
    parts.push(nodeShape(b.x, b.y, b.w, b.h));

    if (n.place === "below") {
      // An outside service: a plain node with its name, as the slides
      // draw "Payment Portal (Paypal)".
      const [name, detail] = n.name.split(/ (?=\()/);
      parts.push(text(b.x + b.w / 2, b.y + (detail ? 23 : 31), name, { size: M.nameSize, anchor: "middle", weight: "bold" }));
      if (detail) parts.push(text(b.x + b.w / 2, b.y + 39, detail, { size: M.size, anchor: "middle" }));
      continue;
    }

    if (n.stereotype) {
      parts.push(text(b.x + b.w / 2, b.y + 15, st(n.stereotype), { size: M.stereoSize, anchor: "middle", style: "italic" }));
    }
    parts.push(text(b.x + b.w / 2, b.y + 30, n.name, { size: M.nameSize, anchor: "middle", weight: "bold" }));

    let cy = b.y + M.nodeHeadH;
    for (const env of n.envs ?? []) {
      const comps = env.components ?? [];
      const specs = env.specs ?? [];
      const envX = b.x + M.nodePadX;
      const envW = b.w - M.nodePadX * 2;
      const envH = envHeight(comps.length, env.artifacts, specs);
      parts.push(rect(envX, cy, envW, envH));
      parts.push(text(envX + envW / 2, cy + 11, st("executionEnvironment"), { size: M.stereoSize, anchor: "middle", style: "italic" }));
      parts.push(text(envX + envW / 2, cy + 23, env.name, { size: M.size + 0.5, anchor: "middle", weight: "bold" }));

      let ay = cy + M.envHeadH;
      const aX = envX + M.envPad;
      const aW = envW - M.envPad * 2;
      for (const a of env.artifacts) {
        parts.push(drawArtifact(a, aX, ay, aW));
        ay += artH(a) + M.artGap;
      }

      // The components, two to a row, filling the environment's width.
      const cw = (aW - M.compGapX) / 2;
      comps.forEach((c, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = aX + col * (cw + M.compGapX);
        const y = ay + row * (M.compH + M.compGapY);
        parts.push(componentShape(x, y, cw, M.compH));
        parts.push(text(x + (cw - 16) / 2, y + M.compH / 2 + 3.5, c.name, { size: 9.5, anchor: "middle" }));
        if (textW(c.name, 9.5) > cw - 24) problems.push(`deployment: component "${c.name}" is wider than its box`);
      });

      // The deployment specifications under the components, full width, as
      // the Credit Card example stacks Authentication under its components.
      let sy = ay + Math.ceil(comps.length / 2) * (M.compH + M.compGapY);
      for (const q of specs) {
        parts.push(rect(aX, sy, aW, M.specH));
        parts.push(text(aX + aW / 2, sy + 13, st("Deployment Specification"), { size: M.stereoSize, anchor: "middle", style: "italic" }));
        parts.push(text(aX + aW / 2, sy + 26, q.name, { size: M.size, anchor: "middle", weight: "bold" }));
        sy += M.specH + M.compGapY;
      }
      cy += envH + 6;
    }

    for (const a of n.artifacts ?? []) {
      parts.push(drawArtifact(a, b.x + M.nodePadX, cy, b.w - M.nodePadX * 2));
      cy += artH(a) + M.artGap;
    }

    if (n.icon) parts.push(icon(n.icon, b.x + b.w / 2, b.y + b.h - M.iconH - 8));
  }

  /* ── The actors, each with a dotted arrow to the device they use ──── */
  const byDevice = new Map<string, typeof actors>();
  for (const a of actors) byDevice.set(a.uses, [...(byDevice.get(a.uses) ?? []), a]);
  for (const [dev, group] of byDevice) {
    const d = boxes.get(dev)!;
    const ax = M.pad + M.actorW / 2;
    const step = Math.min(84, (d.h - 36) / Math.max(1, group.length - 1));
    const mid = d.y + d.h / 2;
    group.forEach((a, i) => {
      const cy = Math.round(mid + (i - (group.length - 1) / 2) * step);
      parts.push(actorShape(ax, cy));
      const nw = textW(a.name, 10.5);
      parts.push(text(ax, cy + 31, a.name, { size: 10.5, anchor: "middle", weight: "bold" }));
      texts.push({ x: ax - nw / 2, y: cy + 22, w: nw, h: 12, what: `actor ${a.name}` });
      const ay = cy - 6;
      if (ay < d.y + 6 || ay > d.y + d.h - 6) problems.push(`deployment: ${a.name}'s arrow misses ${d.n.name}`);
      parts.push(line(ax + 15, ay, d.x - 2, ay, 1, "4 3"));
      // An open arrowhead, as the slides draw it.
      parts.push(
        `<path d="M ${d.x - 9} ${ay - 4.5} L ${d.x - 1} ${ay} L ${d.x - 9} ${ay + 4.5}" fill="none" stroke="#000" stroke-width="1"/>`,
      );
      segs.push({ x1: ax + 15, y1: ay, x2: d.x - 2, y2: ay, what: `${a.name} → ${d.n.name}`, from: `actor:${a.id}`, to: dev });
    });
  }

  /* ── UML Symbols Used ────────────────────────────────────────────── */
  const legendY = M.pad + M.titleH + 2;
  const legend: string[] = [];
  let ly = legendY + 40;
  const sample = (kind: string, sx: number, sy: number): string => {
    switch (kind) {
      case "Node (Device/Server)":
        return nodeShape(sx + 2, sy + 12, 38, 26);
      case "Execution Environment":
        return rect(sx, sy + 6, 46, 30);
      case "Artifact":
        return artifactShape(sx + 5, sy + 4, 34, 34);
      case "Component":
        return componentShape(sx, sy + 8, 46, 26);
      case "Communication Path":
        return line(sx, sy + 20, sx + 46, sy + 20, 1.4);
      case "Deployment Specification":
        return (
          rect(sx, sy + 6, 46, 30) +
          text(sx + 23, sy + 18, "<<  >>", { size: 8, anchor: "middle", style: "italic" }) +
          line(sx + 11, sy + 27, sx + 35, sy + 27, 2)
        );
      default:
        return (
          actorShape(sx + 9, sy + 24) +
          line(sx + 22, sy + 18, sx + 44, sy + 18, 1, "4 3") +
          `<path d="M ${sx + 39} ${sy + 14} L ${sx + 46} ${sy + 18} L ${sx + 39} ${sy + 22}" fill="none" stroke="#000" stroke-width="1"/>`
        );
    }
  };
  for (const item of DEPLOYMENT_LEGEND) {
    legend.push(sample(item.title, legendX + 16, ly));
    legend.push(text(legendX + 80, ly + 13, item.title, { size: M.size + 0.5, weight: "bold" }));
    const words = item.text.split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      if (cur && textW(`${cur} ${w}`, M.size) > M.legendW - 96) {
        lines.push(cur);
        cur = w;
      } else cur = cur ? `${cur} ${w}` : w;
    }
    if (cur) lines.push(cur);
    lines.forEach((t, i) => legend.push(text(legendX + 80, ly + 27 + i * 12.5, t, { size: M.size })));
    ly += Math.max(46, 27 + lines.length * 12.5) + 12;
  }
  const legendH = ly - legendY + 2;
  parts.push(rect(legendX, legendY, M.legendW, legendH));
  parts.push(line(legendX, legendY + 28, legendX + M.legendW, legendY + 28));
  parts.push(text(legendX + 16, legendY + 19, "UML SYMBOLS USED", { size: 11.5, weight: "bold" }));
  parts.push(...legend);

  const height = Math.ceil(Math.max(by + M.belowH, legendY + legendH) + M.pad);

  parts.unshift(
    text(M.pad, M.pad + 14, "DEPLOYMENT DIAGRAM — MCPS CONSULTING WEB SYSTEM", { size: 13, weight: "bold" }),
  );

  /* ── Checks ──────────────────────────────────────────────────────── */
  const all = [...boxes.values()];
  /** A node's full footprint, top and side faces included. */
  const foot = (b: Box): Rect => ({ x: b.x, y: b.y - M.depth, w: b.w + M.depth, h: b.h + M.depth, what: b.n.name });
  const pad = (r: Rect, p: number): Rect => ({ ...r, x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p });
  const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const segRect = (s: Seg): Rect => ({
    x: Math.min(s.x1, s.x2) - 0.5,
    y: Math.min(s.y1, s.y2) - 0.5,
    w: Math.abs(s.x2 - s.x1) + 1,
    h: Math.abs(s.y2 - s.y1) + 1,
    what: s.what,
  });

  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      if (overlaps(pad(foot(all[i]), 8), foot(all[j]))) {
        problems.push(`deployment: ${all[i].n.name} and ${all[j].n.name} overlap`);
      }
    }
  }
  // A path may only touch the two things it connects.
  for (const s of segs) {
    for (const b of all) {
      if (b.n.id === s.from || b.n.id === s.to) continue;
      if (overlaps(segRect(s), foot(b))) problems.push(`deployment: the path ${s.what} runs through ${b.n.name}`);
    }
  }
  // No label on a box, on a line, or on another label.
  for (const t of texts) {
    for (const b of all) {
      if (overlaps(t, foot(b))) problems.push(`deployment: ${t.what} sits on ${b.n.name}`);
    }
    for (const s of segs) {
      if (overlaps(t, segRect(s))) problems.push(`deployment: ${t.what} sits on the path ${s.what}`);
    }
    if (t.x < 0 || t.x + t.w > width || t.y < 0 || t.y + t.h > height) problems.push(`deployment: ${t.what} is off the sheet`);
  }
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      if (overlaps(texts[i], texts[j])) problems.push(`deployment: ${texts[i].what} sits on ${texts[j].what}`);
    }
  }
  for (const b of all) {
    if (b.x + b.w + M.depth > legendX - 10 && b.y - M.depth < legendY + legendH) {
      problems.push(`deployment: ${b.n.name} runs into the legend`);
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

if (process.argv[1] && path.basename(process.argv[1]).startsWith("deployment-render")) {
  const out = path.join(process.cwd(), "public", "diagrams");
  fs.mkdirSync(out, { recursive: true });
  const d = drawDeployment();
  fs.writeFileSync(path.join(out, "deployment.svg"), d.svg);
  for (const p of d.problems) console.log(`  x ${p}`);
  console.log(
    `deployment  ${DEPLOYMENT.nodes.length} nodes  ${DEPLOYMENT.links.length} paths  ${DEPLOYMENT.actors.length} actors  ${d.width} x ${d.height}`,
  );
  console.log(d.problems.length === 0 ? "no overlap, every label clear" : `\n${d.problems.length} problem(s)`);
  process.exit(d.problems.length === 0 ? 0 : 1);
}
