/**
 * The sheet engine: entities on the left, boxes down the middle, data
 * stores on the right, and one traceable line per flow.
 *
 * Shared by every level, because a reader moving from the context
 * diagram to a level-2 sheet should not have to learn a second visual
 * language on the way.
 *
 * ── Why one line per flow ───────────────────────────────────────────
 *
 * The first version of these diagrams drew a single vertical trunk per
 * entity and hung each of its flows off that trunk as a stub. Every
 * geometry check passed and nobody could read the result: at the first
 * junction a flow stops being its own line, so "Attendance Record"
 * cannot be followed from the admin to the box it feeds.
 *
 * So every flow gets a path of its own, start to finish, through its own
 * vertical channel. Two lines may cross — unavoidable, and the hand-drawn
 * sheets cross too — but no two lines ever run along each other, which is
 * the thing that destroys tracing.
 *
 * Labels sit above their line and end flush against the process box, so
 * they form one column the eye can run down and each one is nearest the
 * box it describes. Proportions are taken from the sheets in the paper
 * rather than picked for comfort: these have to sit in the same chapter
 * as the diagrams they replace.
 */

import { ENTITIES, STORES, type Flow } from "./model";
import { roundedPath, arrowHead, elbow, type Pt } from "./route";

/** One box in the middle column, with everything that touches it. */
export type SheetNode = {
  num: string;
  name: string;
  left?: Flow[];
  right?: Flow[];
  /** Flows to other boxes on the same sheet. */
  down?: Array<{ to: string; label: string }>;
};

export type Sheet = { subs: SheetNode[] };

export type SheetOpts = {
  /** Tighter attachment spacing, for sheets with very many flows. */
  attachGap?: number;
};
/* ─── Metrics ────────────────────────────────────────────────────────── */

/**
 * Sized against the sheets in the paper rather than picked for comfort.
 *
 * The first pass at this was roughly twice as wide and twice as tall as
 * the hand-drawn level 1, which put every diagram in the chapter at a
 * different scale from the one it was replacing. These are the
 * originals' proportions: flows about thirteen pixels apart, a label
 * column that ends where the process box begins, and boxes only as large
 * as the words inside them.
 */
export const M = {
  font: "Arial, Helvetica, sans-serif",
  labelSize: 9,
  boxSize: 9.5,
  numSize: 8.5,

  pad: 20,

  /** Vertical gap between two attachment points on the same box edge. */
  attachGap: 13,
  /** Gap between the deepest box and the next one down. */
  bandGap: 32,

  entityW: 108,
  entityMinH: 32,
  entityGap: 24,

  /** Space either side of the channel gutter. */
  gutterPad: 12,
  channelStep: 8,

  procW: 206,
  procNumH: 13,

  storeW: 158,
  storeMinH: 28,
  storeTab: 20,
  storeGap: 22,

  /**
   * Attachment spacing on an entity or store box.
   *
   * Tighter than the process side, because the entity a flow belongs to
   * is already unambiguous from the line: what the gap has to do here is
   * keep two arrowheads apart, not keep two labels apart. At level-1
   * spacing the customer box came out 290px tall against the 20px box on
   * the sheet it is replacing.
   */
  boxAttachGap: 7,

  /** Clear space between a label and the box it points at. */
  labelPad: 8,

  corner: 5,
  arrow: 5,
};

const textW = (s: string, size = M.labelSize) => s.length * size * 0.58;

/* ─── SVG primitives ─────────────────────────────────────────────────── */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function rect(x: number, y: number, w: number, h: number, rx = 0) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="#fff" stroke="#000" stroke-width="1"/>`;
}

export function text(
  x: number,
  y: number,
  s: string,
  opts: { size?: number; anchor?: string; weight?: string } = {},
) {
  const { size = M.labelSize, anchor = "start", weight = "normal" } = opts;
  return `<text x="${x}" y="${y}" font-family="${M.font}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="#000">${esc(s)}</text>`;
}

export function wrap(s: string, width: number, size: number): string[] {
  const per = size * 0.58;
  const max = Math.max(6, Math.floor(width / per));
  const out: string[] = [];
  let line = "";
  for (const word of s.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

export function centred(
  cx: number,
  cy: number,
  s: string,
  width: number,
  size: number,
  weight = "normal",
) {
  const lines = wrap(s, width, size);
  const lead = size + 2.5;
  const top = cy - ((lines.length - 1) * lead) / 2;
  return lines
    .map((l, i) =>
      text(cx, top + i * lead + size / 3, l, { size, anchor: "middle", weight }),
    )
    .join("");
}

/**
 * A flow label, sitting above its own line and ending at the box it
 * points at.
 *
 * Not in a break in the line, which was the first attempt: a white plate
 * under the text also erases whatever else passes beneath it, and on a
 * dense sheet that is somebody else's flow. Above the line costs nothing
 * and cuts nothing.
 *
 * Anchored at the process box rather than centred in the gutter, so the
 * labels form a single flush column the eye can run down, and each one
 * is nearest the box it describes.
 */
export function flowLabel(x: number, y: number, s: string, side: "left" | "right") {
  return text(x, y - 3, s, { anchor: side === "left" ? "end" : "start" });
}

export function drawPath(pts: Pt[], arrowAtEnd = true) {
  const head = arrowAtEnd
    ? arrowHead(pts[pts.length - 2], pts[pts.length - 1], M.arrow)
    : "";
  return `<path d="${roundedPath(pts, M.corner)}" fill="none" stroke="#000" stroke-width="1"/>${head}`;
}

/** Place boxes of differing heights in a column without overlap. */
function spreadVar(
  ideals: number[],
  sizes: number[],
  gap: number,
  min: number,
  max: number,
): number[] {
  if (ideals.length === 0) return [];
  const pos = [...ideals];
  for (let i = 1; i < pos.length; i++) {
    pos[i] = Math.max(pos[i], pos[i - 1] + sizes[i - 1] / 2 + gap + sizes[i] / 2);
  }
  for (let i = pos.length - 2; i >= 0; i--) {
    pos[i] = Math.min(pos[i], pos[i + 1] - sizes[i] / 2 - gap - sizes[i + 1] / 2);
  }
  const lo = min + sizes[0] / 2;
  const hi = max - sizes[sizes.length - 1] / 2;
  const shift =
    Math.max(0, lo - pos[0]) - Math.max(0, pos[pos.length - 1] - hi);
  return pos.map((p) => p + shift);
}

/** Height a column of boxes needs end to end. */
function columnHeight(sizes: number[], gap: number) {
  if (sizes.length === 0) return 0;
  return sizes.reduce((a, b) => a + b, 0) + gap * (sizes.length - 1);
}

/* ─── Layout ─────────────────────────────────────────────────────────── */

type Wire = Flow & {
  /** y where this flow meets the process box. */
  py: number;
  /** y where it meets the entity or store box. */
  ay: number;
  /** Its own vertical channel, or null when the run is already level. */
  channel: number | null;
};

type Band = {
  sub: SheetNode;
  top: number;
  bottom: number;
  left: Wire[];
  right: Wire[];
};

type Side = {
  /** Box ids in the order they are stacked. */
  ids: string[];
  /** Centre y of each box. */
  cy: number[];
  /** Height of each box. */
  h: number[];
  /** Channel x for the nth allocated channel on this side. */
  x: number[];
};

type Geo = {
  bands: Band[];
  left: Side;
  right: Side;
  routes: Array<{ from: number; to: number; label: string; x: number }>;
  procX: number;
  procR: number;
  entityX: number;
  storeX: number;
  width: number;
  height: number;
};

/** Attachment points down a box edge, centred on the box. */
export function slots(centre: number, n: number, gap = M.attachGap): number[] {
  const span = (n - 1) * gap;
  return Array.from({ length: n }, (_, i) => centre - span / 2 + i * gap);
}

function geometry(d: Sheet, o: SheetOpts = {}): Geo {
  const attachGap = o.attachGap ?? M.attachGap;
  const idx = new Map(d.subs.map((s, i) => [s.num, i]));

  /* 1. Bands. A box is tall enough for its own attachments and its own
        wrapped name — never a fixed height that the contents outgrow. */
  let y = M.pad;
  const bands: Band[] = [];
  for (const sub of d.subs) {
    const nL = (sub.left ?? []).length;
    const nR = (sub.right ?? []).length;
    const nameLines = wrap(sub.name, M.procW - 16, M.boxSize).length;
    const forText = M.procNumH + nameLines * (M.boxSize + 2.5) + 20;
    const forFlows = Math.max(nL, nR) * attachGap + 26;
    const h = Math.max(56, forText, forFlows);
    const ly = slots(y + h / 2, nL, attachGap);
    const ry = slots(y + h / 2, nR, attachGap);
    bands.push({
      sub,
      top: y,
      bottom: y + h,
      left: (sub.left ?? []).map((f, i) => ({ ...f, py: ly[i], ay: 0, channel: null })),
      right: (sub.right ?? []).map((f, i) => ({ ...f, py: ry[i], ay: 0, channel: null })),
    });
    y += h + M.bandGap;
  }
  const bandsBottom = y - M.bandGap;

  /* 2. Which boxes each side needs, in master-list order so a reader
        moving between sheets finds them in the same place. */
  const collect = (side: "left" | "right", order: string[], byPosition: boolean) => {
    const byId = new Map<string, Wire[]>();
    for (const b of bands) {
      for (const w of b[side]) {
        if (!byId.has(w.with)) byId.set(w.with, []);
        byId.get(w.with)!.push(w);
      }
    }
    // Sorted by where they meet the process, so the fan into the box
    // keeps its order and the lines do not braid.
    for (const ws of byId.values()) ws.sort((a, b) => a.py - b.py);

    // Entities stack by where their work is, not by the order the master
    // list happens to declare them. Declared order put the accountant
    // below the customer on sheet 9.0 when its only flow comes off the
    // second box from the top, which bought a line the full height of
    // the page for nothing. Ties break on the master list, so the
    // ordering is still deterministic.
    //
    // Data stores keep their declared order regardless. Their names are
    // numbers, and a column that runs D2, D1, D4 is a column a reader
    // has to search rather than scan — which costs more than the few
    // pixels of line it saves.
    const rank = (id: string) => {
      const ws = byId.get(id)!;
      return ws.reduce((a, w) => a + w.py, 0) / ws.length;
    };
    const ids = order.filter((id) => byId.has(id));
    if (byPosition) {
      ids.sort((a, b) => rank(a) - rank(b) || order.indexOf(a) - order.indexOf(b));
    }
    return { ids, byId };
  };

  const L = collect("left", ENTITIES.map((e) => e.id), true);
  const R = collect("right", STORES.map((s) => s.id), false);

  const sizeOf = (n: number, min: number) =>
    Math.max(min, (n - 1) * M.boxAttachGap + 18);

  const lH = L.ids.map((id) => sizeOf(L.byId.get(id)!.length, M.entityMinH));
  const rH = R.ids.map((id) => sizeOf(R.byId.get(id)!.length, M.storeMinH));

  const height = Math.max(
    bandsBottom + M.pad,
    columnHeight(lH, M.entityGap) + M.pad * 2,
    columnHeight(rH, M.storeGap) + M.pad * 2,
  );

  const mean = (ws: Wire[]) => ws.reduce((a, w) => a + w.py, 0) / ws.length;
  const lCy = spreadVar(
    L.ids.map((id) => mean(L.byId.get(id)!)),
    lH,
    M.entityGap,
    M.pad,
    height - M.pad,
  );
  const rCy = spreadVar(
    R.ids.map((id) => mean(R.byId.get(id)!)),
    rH,
    M.storeGap,
    M.pad,
    height - M.pad,
  );

  /* 3. Attachment points, then channels for the flows that need one. */
  let lChannels = 0;
  L.ids.forEach((id, i) => {
    const ws = L.byId.get(id)!;
    const ys = slots(lCy[i], ws.length, M.boxAttachGap);
    ws.forEach((w, k) => {
      w.ay = ys[k];
      w.channel = Math.abs(w.ay - w.py) < 0.5 ? null : lChannels++;
    });
  });

  let rChannels = 0;
  R.ids.forEach((id, i) => {
    const ws = R.byId.get(id)!;
    const ys = slots(rCy[i], ws.length, M.boxAttachGap);
    ws.forEach((w, k) => {
      w.ay = ys[k];
      w.channel = Math.abs(w.ay - w.py) < 0.5 ? null : rChannels++;
    });
  });

  /* 4. Internal flows that skip a box need a channel too. They share the
        left gutter, past the entity channels. */
  const routes: Geo["routes"] = [];
  d.subs.forEach((s, i) => {
    for (const link of s.down ?? []) {
      const j = idx.get(link.to);
      if (j === undefined || j === i + 1) continue;
      routes.push({ from: i, to: j, label: link.label, x: lChannels++ });
    }
  });

  /* 5. Horizontal geometry. Every label lands in one of the two bands,
        so they read as two columns of text rather than as scatter. */
  const widestL = Math.max(
    0,
    ...bands.flatMap((b) => b.left.map((w) => textW(w.label))),
  );
  const widestR = Math.max(
    0,
    ...bands.flatMap((b) => b.right.map((w) => textW(w.label))),
  );

  const entityX = M.pad;
  const lGutter = entityX + M.entityW + M.gutterPad;
  const lGutterW = lChannels > 0 ? (lChannels - 1) * M.channelStep : 0;
  const procX = lGutter + lGutterW + M.gutterPad + widestL + M.labelPad * 2;
  const procR = procX + M.procW;
  const rGutter = procR + M.labelPad * 2 + widestR + M.gutterPad;
  const rGutterW = rChannels > 0 ? (rChannels - 1) * M.channelStep : 0;
  const storeX = rGutter + rGutterW + M.gutterPad;
  // The context diagram has no stores at all, and a page that reserves
  // room for a column it never draws looks like a rendering accident.
  const width = R.ids.length === 0 ? procR + M.pad : storeX + M.storeW + M.pad;

  // Left channels run left to right in allocation order; right channels
  // mirror, so the store nearest the process owns the inner channel.
  const lx = Array.from({ length: lChannels }, (_, i) => lGutter + i * M.channelStep);
  const rx = Array.from({ length: rChannels }, (_, i) => storeX - M.gutterPad - i * M.channelStep);

  return {
    bands,
    left: { ids: L.ids, cy: lCy, h: lH, x: lx },
    right: { ids: R.ids, cy: rCy, h: rH, x: rx },
    routes: routes.map((r) => ({ ...r, x: lx[r.x] })),
    procX,
    procR,
    entityX,
    storeX,
    width,
    height,
  };
}

/* ─── Draw ───────────────────────────────────────────────────────────── */

export function renderSheet(
  d: Sheet,
  o: SheetOpts = {},
): { svg: string; width: number; height: number } {
  const g = geometry(d, o);
  const idx = new Map(d.subs.map((s, i) => [s.num, i]));
  const parts: string[] = [];
  const labels: string[] = [];

  const entityR = g.entityX + M.entityW;

  // Entities.
  g.left.ids.forEach((id, i) => {
    const name = ENTITIES.find((e) => e.id === id)!.name;
    const h = g.left.h[i];
    const top = g.left.cy[i] - h / 2;
    parts.push(rect(g.entityX, top, M.entityW, h));
    parts.push(centred(g.entityX + M.entityW / 2, g.left.cy[i], name, M.entityW - 12, M.boxSize, "bold"));
  });

  // Data stores — the open-ended Gane and Sarson box with the id in a tab.
  g.right.ids.forEach((id, i) => {
    const name = STORES.find((s) => s.id === id)!.name;
    const h = g.right.h[i];
    const top = g.right.cy[i] - h / 2;
    parts.push(rect(g.storeX, top, M.storeW, h));
    parts.push(`<line x1="${g.storeX + M.storeTab}" y1="${top}" x2="${g.storeX + M.storeTab}" y2="${top + h}" stroke="#000" stroke-width="1"/>`);
    parts.push(text(g.storeX + M.storeTab / 2, g.right.cy[i] + 3.5, id, { size: M.boxSize, anchor: "middle", weight: "bold" }));
    parts.push(centred(
      g.storeX + M.storeTab + (M.storeW - M.storeTab) / 2,
      g.right.cy[i],
      name,
      M.storeW - M.storeTab - 12,
      M.boxSize,
    ));
  });

  // Sub-processes.
  for (const b of g.bands) {
    const h = b.bottom - b.top;
    parts.push(rect(g.procX, b.top, M.procW, h, 8));
    parts.push(`<line x1="${g.procX}" y1="${b.top + M.procNumH}" x2="${g.procR}" y2="${b.top + M.procNumH}" stroke="#000" stroke-width="1"/>`);
    parts.push(text(g.procX + M.procW / 2, b.top + M.procNumH - 4, b.sub.num, { size: M.numSize, anchor: "middle" }));
    parts.push(centred(
      g.procX + M.procW / 2,
      b.top + M.procNumH + (h - M.procNumH) / 2,
      b.sub.name,
      M.procW - 16,
      M.boxSize,
      "bold",
    ));
  }

  /* Flows. Each one is a single path from box edge to box edge, with its
     label above the line and flush against the process box — so the
     labels read as one column and each sits beside the box it names. */
  for (const b of g.bands) {
    for (const w of b.left) {
      const box: Pt = [entityR, w.ay];
      const proc: Pt = [g.procX, w.py];
      const ch = w.channel === null ? null : g.left.x[w.channel];
      const pts = w.dir === "in" ? elbow(box, proc, ch) : elbow(proc, box, ch);
      parts.push(drawPath(pts));
      labels.push(flowLabel(g.procX - M.labelPad, w.py, w.label, "left"));
    }
    for (const w of b.right) {
      const box: Pt = [g.storeX, w.ay];
      const proc: Pt = [g.procR, w.py];
      const ch = w.channel === null ? null : g.right.x[w.channel];
      const pts = w.dir === "in" ? elbow(box, proc, ch) : elbow(proc, box, ch);
      parts.push(drawPath(pts));
      labels.push(flowLabel(g.procR + M.labelPad, w.py, w.label, "right"));
    }
  }

  // Neighbour links: straight down the middle of the column.
  const cx = g.procX + M.procW / 2;
  d.subs.forEach((s, i) => {
    for (const link of s.down ?? []) {
      const j = idx.get(link.to);
      if (j !== i + 1) continue;
      const a: Pt = [cx, g.bands[i].bottom];
      const z: Pt = [cx, g.bands[j].top];
      parts.push(drawPath([a, z]));
      labels.push(text(cx + 6, (a[1] + z[1]) / 2 + 3, link.label));
    }
  });

  // Everything else goes round through the gutter. Its label rides above
  // the horizontal run rather than in a break, because that run crosses
  // other channels and a white plate there would cut them.
  for (const r of g.routes) {
    const src = g.bands[r.from];
    const dst = g.bands[r.to];
    const tap = cx - 70;
    const yOut = src.bottom + 18;
    const yIn = dst.top - 20;
    const pts: Pt[] = [
      [tap, src.bottom],
      [tap, yOut],
      [r.x, yOut],
      [r.x, yIn],
      [tap, yIn],
      [tap, dst.top],
    ];
    parts.push(drawPath(pts));
    /* Written to the left of the tap, over the run out to the gutter.
       To the right it ran into the neighbour link's label, which sits
       just right of the column's centre line whenever the same box also
       feeds the box below it. */
    labels.push(text(tap - 6, yOut - 5, r.label, { anchor: "end" }));
  }

  // Labels last, so their white plates break the lines rather than
  // being painted over by a line drawn afterwards.
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${g.width}" height="${g.height}" ` +
    `viewBox="0 0 ${g.width} ${g.height}">` +
    `<rect width="${g.width}" height="${g.height}" fill="#fff"/>` +
    parts.join("") +
    labels.join("") +
    `</svg>`;

  return { svg, width: g.width, height: g.height };
}


/** Nothing may be drawn outside the canvas. */
/**
 * The geometry checks, which exist because a diagram that renders is not
 * the same as a diagram that is readable.
 *
 * Every one of these was written after looking at a render and finding
 * something the code was perfectly happy with: a box drawn on top of
 * another box, a label running off the page, two labels on the same
 * line. None of them would have been caught by anything that only asks
 * whether the SVG is well formed.
 */
export function checkSheet(d: Sheet, name: string, o: SheetOpts = {}): string[] {
  const out: string[] = [];
  const g = geometry(d, o);
  const gap = o.attachGap ?? M.attachGap;

  for (let i = 1; i < g.bands.length; i++) {
    if (g.bands[i].top < g.bands[i - 1].bottom) {
      out.push(`${name}: box ${g.bands[i].sub.num} overlaps ${g.bands[i - 1].sub.num}`);
    }
  }

  const column = (what: string, ids: string[], cy: number[], h: number[]) => {
    for (let i = 1; i < ids.length; i++) {
      const clear = cy[i] - h[i] / 2 - (cy[i - 1] + h[i - 1] / 2);
      if (clear < 4) out.push(`${name}: ${what} "${ids[i]}" overlaps "${ids[i - 1]}"`);
    }
  };
  column("entity", g.left.ids, g.left.cy, g.left.h);
  column("store", g.right.ids, g.right.cy, g.right.h);

  // An attachment off the edge of the box it claims is a line that ends
  // in mid-air next to something, which reads as connected and is not.
  const onBox = (cy: number, h: number, y: number) =>
    y >= cy - h / 2 - 0.5 && y <= cy + h / 2 + 0.5;
  for (const b of g.bands) {
    for (const w of b.left) {
      const i = g.left.ids.indexOf(w.with);
      if (!onBox(g.left.cy[i], g.left.h[i], w.ay)) {
        out.push(`${name}: ${b.sub.num} "${w.label}" attaches off the ${w.with} box`);
      }
      if (w.py < b.top + 6 || w.py > b.bottom - 6) {
        out.push(`${name}: ${b.sub.num} "${w.label}" attaches off its process box`);
      }
    }
    for (const w of b.right) {
      const i = g.right.ids.indexOf(w.with);
      if (!onBox(g.right.cy[i], g.right.h[i], w.ay)) {
        out.push(`${name}: ${b.sub.num} "${w.label}" attaches off the ${w.with} box`);
      }
    }
  }

  // Labels sit above their line, so two lines closer together than the
  // type is tall means one label is printed over another.
  const stacked = (pick: (b: Band) => Wire[], side: string) => {
    const ys: Array<{ y: number; s: string }> = [];
    for (const b of g.bands) for (const w of pick(b)) ys.push({ y: w.py, s: w.label });
    ys.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ys.length; i++) {
      if (ys[i].y - ys[i - 1].y < M.labelSize + 1) {
        out.push(
          `${name}: ${side} labels "${ys[i - 1].s}" and "${ys[i].s}" are ` +
            `${(ys[i].y - ys[i - 1].y).toFixed(0)}px apart, type is ${M.labelSize}px`,
        );
      }
    }
  };
  stacked((b) => b.left, "left");
  stacked((b) => b.right, "right");

  // A label must not run back over the channel gutter it sits beside.
  const lastL = g.left.x[g.left.x.length - 1];
  for (const b of g.bands) {
    for (const w of b.left) {
      if (lastL === undefined) continue;
      if (g.procX - M.labelPad - textW(w.label) < lastL + 4) {
        out.push(`${name}: ${b.sub.num} label "${w.label}" runs into the gutter`);
      }
    }
  }

  /* The labels on flows between the boxes — straight down, or round
     through the gutter — must not print over each other or over an
     entity flow's label. The straight-down label and a gutter route's
     label from the same box used to share a line. */
  type R = { x: number; y: number; w: number; h: number; s: string; flow?: boolean };
  const boxes: R[] = [];
  const idx = new Map(d.subs.map((s, i) => [s.num, i]));
  const cx = g.procX + M.procW / 2;
  const tall = M.labelSize + 2;
  d.subs.forEach((s, i) => {
    for (const link of s.down ?? []) {
      if (idx.get(link.to) !== i + 1) continue;
      const mid = (g.bands[i].bottom + g.bands[i + 1].top) / 2 + 3;
      boxes.push({ x: cx + 6, y: mid - M.labelSize, w: textW(link.label), h: tall, s: link.label });
    }
  });
  for (const r of g.routes) {
    const yOut = g.bands[r.from].bottom + 18;
    const w = textW(r.label);
    boxes.push({ x: cx - 70 - 6 - w, y: yOut - 5 - M.labelSize, w, h: tall, s: r.label });
  }
  for (const b of g.bands) {
    for (const w of b.left) {
      const lw = textW(w.label);
      boxes.push({ x: g.procX - M.labelPad - lw, y: w.py - 3 - M.labelSize, w: lw, h: tall, s: w.label, flow: true });
    }
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      // Two entity-flow labels are the stacked check above.
      if (a.flow && b.flow) continue;
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
        out.push(`${name}: labels "${a.s}" and "${b.s}" print over each other`);
      }
    }
  }

  void gap;
  return out;
}

export function checkBounds(svg: string, w: number, h: number, name: string): string[] {
  const out: string[] = [];
  const bad = (what: string, v: number, axis: "x" | "y") =>
    out.push(`${name}: ${what} at ${axis}=${v.toFixed(0)} is outside 0..${axis === "x" ? w : h}`);

  for (const m of svg.matchAll(/<rect x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)) {
    const [x, y, rw, rh] = m.slice(1).map(Number);
    if (x < 0) bad("a box", x, "x");
    if (x + rw > w) bad("a box right edge", x + rw, "x");
    if (y < 0) bad("a box", y, "y");
    if (y + rh > h) bad("a box bottom edge", y + rh, "y");
  }
  for (const m of svg.matchAll(
    /<text x="(-?[\d.]+)" y="(-?[\d.]+)" font-family="[^"]*" font-size="([\d.]+)"[^>]*text-anchor="(\w+)"[^>]*>([^<]*)</g,
  )) {
    const x = Number(m[1]);
    const size = Number(m[3]);
    const len = m[5].length * size * 0.58;
    const anchor = m[4];
    const left = anchor === "end" ? x - len : anchor === "middle" ? x - len / 2 : x;
    if (left < 0) bad(`text "${m[5].slice(0, 24)}"`, left, "x");
    if (left + len > w) bad(`text "${m[5].slice(0, 24)}"`, left + len, "x");
  }
  return out;
}

