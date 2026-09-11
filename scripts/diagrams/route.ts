/**
 * Orthogonal routing, the way the paper's diagrams actually draw it.
 *
 * The first version of these sheets gave each entity a single vertical
 * trunk and hung every one of its flows off that trunk as a stub. It
 * passed every geometry check and it was unreadable: twenty flows share
 * one line, so you cannot follow "Attendance Record" from the admin to
 * the process it feeds — at the first junction it becomes
 * indistinguishable from the nineteen others.
 *
 * So: one path per flow, start to finish, and the label sits in a break
 * in its own line rather than floating above it. Two lines may cross —
 * that is unavoidable and the hand-drawn sheets cross too — but no two
 * lines ever run along each other, which is the thing that destroys
 * tracing.
 */

export type Pt = [number, number];

/**
 * An orthogonal polyline with rounded corners.
 *
 * Rounded because a square corner at a crossing is ambiguous: it reads
 * as a junction, which is the exact confusion this whole file exists to
 * remove. The radius is clamped to half the shorter leg so a tight
 * dogleg bends rather than overshooting into a loop.
 */
export function roundedPath(pts: Pt[], r = 6): string {
  if (pts.length < 2) return "";
  let d = `M ${round(pts[0][0])} ${round(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[i + 1];
    const d1 = Math.hypot(cx - px, cy - py) || 1;
    const d2 = Math.hypot(nx - cx, ny - cy) || 1;
    const rr = Math.min(r, d1 / 2, d2 / 2);
    const ax = cx - ((cx - px) / d1) * rr;
    const ay = cy - ((cy - py) / d1) * rr;
    const bx = cx + ((nx - cx) / d2) * rr;
    const by = cy + ((ny - cy) / d2) * rr;
    d += ` L ${round(ax)} ${round(ay)} Q ${round(cx)} ${round(cy)} ${round(bx)} ${round(by)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${round(last[0])} ${round(last[1])}`;
  return d;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** Filled triangle at `to`, pointing away from `from`. */
export function arrowHead(from: Pt, to: Pt, size = 6): string {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Perpendicular, for the two back corners.
  const px = -uy;
  const py = ux;
  const bx = to[0] - ux * size;
  const by = to[1] - uy * size;
  const half = 3;
  return (
    `<path d="M ${round(to[0])} ${round(to[1])} ` +
    `L ${round(bx + px * half)} ${round(by + py * half)} ` +
    `L ${round(bx - px * half)} ${round(by - py * half)} Z" fill="#000"/>`
  );
}

/**
 * The route between a box edge and a process edge.
 *
 * Three shapes, and which one you get is decided by the two y values
 * rather than by a flag: level with each other means a straight line and
 * no channel is spent, otherwise the path steps through the flow's own
 * vertical channel.
 */
export function elbow(from: Pt, to: Pt, channel: number | null): Pt[] {
  if (Math.abs(from[1] - to[1]) < 0.5) return [from, [to[0], from[1]]];
  if (channel === null) return [from, [to[0], from[1]], to];
  return [from, [channel, from[1]], [channel, to[1]], to];
}
