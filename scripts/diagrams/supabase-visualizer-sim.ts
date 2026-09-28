/**
 * How Supabase's Schema Visualizer will draw the team's ERD, given where
 * the tables sit — so a layout can be judged before anyone pastes it.
 *
 * Every rule here is read from Supabase's own code:
 *   - a table is 160 wide; its name and each column are rows 22 high
 *     (SchemaTableNode.tsx: TABLE_NODE_WIDTH / 2, h-[22px])
 *   - a link runs from the right side of the foreign key's row to the left
 *     side of the row it points at (Schemas.utils.ts: sourceHandle and
 *     targetHandle are the two columns' ids)
 *   - it is drawn by @xyflow's getSmoothStepPath with the defaults
 *     (DefaultEdge.tsx): 20px straight out of each side, then, if there is
 *     room, one vertical bend halfway between the two sides; if the target
 *     is behind the source, a horizontal run halfway between the two rows
 *   - lines are drawn under the tables, so a line through a table is hidden
 *     behind it
 *
 * What it counts, for a layout:
 *   behind       a stretch of line under a table it does not start or end at,
 *                or across the table it does
 *   onTop        two links along the same stretch — except links into the
 *                same key, which the Visualizer always joins before they
 *                arrive (as phpMyAdmin does), so they are counted as joins
 *   crossings    two links crossing at a right angle
 *   overlapping  two tables on top of each other, or closer than `margin`
 */

export type SimTable = { name: string; columns: { name: string; fk?: { table: string; column: string } }[] };
export type Pos = Record<string, { x: number; y: number }>;

export const NODE_W = 160;
export const ROW = 22;
const OFFSET = 20;

export type Seg = { x1: number; y1: number; x2: number; y2: number; edge: number };
export type SimEdge = { id: number; from: string; column: string; to: string; toColumn: string; pts: [number, number][] };

export function tableHeight(t: SimTable): number {
  return ROW * (t.columns.length + 1) + 2;
}

export function edgesOf(tables: SimTable[], pos: Pos): SimEdge[] {
  const byName = new Map(tables.map((t) => [t.name, t]));
  const rowY = (t: string, c: string) => pos[t].y + 1 + ROW * (byName.get(t)!.columns.findIndex((x) => x.name === c) + 1) + ROW / 2;
  const out: SimEdge[] = [];
  let id = 0;
  for (const t of tables) {
    for (const c of t.columns) {
      if (!c.fk) continue;
      const sx = pos[t.name].x + NODE_W;
      const sy = rowY(t.name, c.name);
      const tx = pos[c.fk.table].x;
      const ty = rowY(c.fk.table, c.fk.column);
      const sgx = sx + OFFSET;
      const tgx = tx - OFFSET;
      let pts: [number, number][];
      if (sgx < tgx) {
        const cx = sgx + (tgx - sgx) * 0.5;
        pts = [[sx, sy], [cx, sy], [cx, ty], [tx, ty]];
      } else {
        const cy = (sy + ty) / 2;
        pts = [[sx, sy], [sgx, sy], [sgx, cy], [tgx, cy], [tgx, ty], [tx, ty]];
      }
      out.push({ id: id++, from: t.name, column: c.name, to: c.fk.table, toColumn: c.fk.column, pts });
    }
  }
  return out;
}

export type Score = {
  behind: string[];
  onTop: string[];
  joins: number;
  crossings: number;
  overlapping: string[];
  width: number;
  height: number;
};

/**
 * margin: how close two tables may come. sep: how far apart two parallel
 * lines must be to read as two. clear: how far a line must stay from a table
 * it neither leaves nor enters.
 */
export function score(tables: SimTable[], pos: Pos, margin = 20, sep = 8, clear = 6): Score {
  const edges = edgesOf(tables, pos);
  const rect = (name: string) => {
    const t = tables.find((x) => x.name === name)!;
    return { name, x: pos[name].x, y: pos[name].y, w: NODE_W, h: tableHeight(t) };
  };
  const rects = tables.map((t) => rect(t.name));
  const s: Score = { behind: [], onTop: [], joins: 0, crossings: 0, overlapping: [], width: 0, height: 0 };

  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i];
      const b = rects[j];
      if (a.x < b.x + b.w + margin && b.x < a.x + a.w + margin && a.y < b.y + b.h + margin && b.y < a.y + a.h + margin) {
        s.overlapping.push(`${a.name} / ${b.name}`);
      }
    }
  }

  const segs: (Seg & { horizontal: boolean })[] = [];
  for (const e of edges) {
    for (let k = 1; k < e.pts.length; k++) {
      const [x1, y1] = e.pts[k - 1];
      const [x2, y2] = e.pts[k];
      if (x1 === x2 && y1 === y2) continue;
      segs.push({ x1, y1, x2, y2, edge: e.id, horizontal: y1 === y2 });
    }
  }
  const label = (id: number) => `${edges[id].from}.${edges[id].column} → ${edges[id].to}`;

  // A line under a table. Its own two tables only count when the line runs
  // across them, not where it leaves or arrives at their side.
  for (const g of segs) {
    const e = edges[g.edge];
    const x0 = Math.min(g.x1, g.x2);
    const x1 = Math.max(g.x1, g.x2);
    const y0 = Math.min(g.y1, g.y2);
    const y1 = Math.max(g.y1, g.y2);
    for (const r of rects) {
      const own = r.name === e.from || r.name === e.to;
      const pad = own ? -1 : clear;
      if (x1 > r.x - pad && x0 < r.x + r.w + pad && y1 > r.y - pad && y0 < r.y + r.h + pad) {
        s.behind.push(`${label(g.edge)} behind ${r.name}`);
      }
    }
  }

  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const p = segs[i];
      const q = segs[j];
      if (p.edge === q.edge) continue;
      if (p.horizontal === q.horizontal) {
        const across = p.horizontal ? Math.abs(p.y1 - q.y1) : Math.abs(p.x1 - q.x1);
        if (across >= sep) continue;
        const [a0, a1] = p.horizontal ? [Math.min(p.x1, p.x2), Math.max(p.x1, p.x2)] : [Math.min(p.y1, p.y2), Math.max(p.y1, p.y2)];
        const [b0, b1] = q.horizontal ? [Math.min(q.x1, q.x2), Math.max(q.x1, q.x2)] : [Math.min(q.y1, q.y2), Math.max(q.y1, q.y2)];
        if (Math.min(a1, b1) - Math.max(a0, b0) <= 2) continue;
        const ep = edges[p.edge];
        const eq = edges[q.edge];
        const sameKey = ep.to === eq.to && ep.toColumn === eq.toColumn;
        if (sameKey) s.joins++;
        else s.onTop.push(`${label(p.edge)} on ${label(q.edge)}`);
      } else {
        const h = p.horizontal ? p : q;
        const v = p.horizontal ? q : p;
        const hx0 = Math.min(h.x1, h.x2);
        const hx1 = Math.max(h.x1, h.x2);
        const vy0 = Math.min(v.y1, v.y2);
        const vy1 = Math.max(v.y1, v.y2);
        if (v.x1 > hx0 + 1 && v.x1 < hx1 - 1 && h.y1 > vy0 + 1 && h.y1 < vy1 - 1) s.crossings++;
      }
    }
  }

  s.width = Math.max(...rects.map((r) => r.x + r.w)) - Math.min(...rects.map((r) => r.x));
  s.height = Math.max(...rects.map((r) => r.y + r.h)) - Math.min(...rects.map((r) => r.y));
  return s;
}
