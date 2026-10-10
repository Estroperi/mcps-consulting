/**
 * The use case diagram, as data — and the sheet drawn from it.
 *
 *   npx tsx scripts/diagrams/usecase.ts      → public/diagrams/usecase.svg
 *
 * Made new for the client's "major changes" list of 7 October 2026. It
 * draws what the system does after the reviews of 3, 4 and 7 October:
 * courses shared through a project's roster instead of sold, lessons
 * ticked done, the team roster and connected courses, Manage User Account
 * as customer and staff lists with deactivation and deleted accounts, and
 * Manage Profile for every role. The base use cases are the major
 * processes (major.ts), named as the paper names them.
 *
 * The client's list of 10 October 2026 added a course's session code and
 * its certificate to Enroll Course; the course code and the no-show report
 * to Mark Attendance; and made Manage User Account add accountants only and
 * block or unblock staff. The list of 11 October 2026 renamed that to
 * deactivate or activate, made the certificate an e-certificate that
 * downloads, and let a booking take three times and several topics.
 *
 * ── Notation (the lecture's) ─────────────────────────────────────────
 *
 * Stick-figure actors outside one system boundary; use cases as ovals
 * inside it; a plain line for an actor taking part; a dashed arrow
 * labelled <<include>> from a use case to a step it always performs, and
 * <<extend>> from an optional step back to the use case it extends.
 *
 * ── Layout ────────────────────────────────────────────────────────────
 *
 * The customer stands on the left, the admin and the accountant on the
 * right. Each actor's own use cases sit in the column nearest them, with
 * their included and extending steps in the column beside, so every
 * actor's lines fan out without crossing the other columns. The three use
 * cases all three actors share — Manage Profile, Log In, Manage Project
 * Progress — sit in the middle, in a band the side columns leave empty so
 * the lines reaching them pass through open space. Their own steps hang
 * above and below them.
 *
 * Every coordinate below is checked before the sheet is written: no line
 * through an oval, no oval on another, no label on an oval or a label,
 * nothing off the sheet. A failed check stops the build.
 */

import fs from "node:fs";
import path from "node:path";

type Pt = [number, number];

export type Actor = { id: string; name: string; x: number; y: number; side: "left" | "right" };
export type UseCase = { id: string; name: string; x: number; y: number; rx?: number; ry?: number };
export type Link = { actor: string; uc: string };
export type Rel = { kind: "include" | "extend"; from: string; to: string; label?: Pt };

const W = 1720;
const H = 1060;
const BOUNDARY = { x: 175, y: 18, w: 1370, h: 1025 };
const TITLE =
  "A Web-Based Consultancy Management System featuring AI-Assisted Client and Project Operations for MCPS Consulting";

/* Base use cases are wider than the steps they include or are extended by. */
const BASE = { rx: 98, ry: 27 };
const STEP = { rx: 80, ry: 23 };

const L = 330;
const L2 = 592;
const M = 860;
const R2 = 1130;
const R = 1395;

export const ACTORS: Actor[] = [
  { id: "customer", name: "CUSTOMER", x: 82, y: 538, side: "left" },
  { id: "admin", name: "ADMIN", x: 1640, y: 350, side: "right" },
  { id: "accountant", name: "ACCOUNTANT", x: 1640, y: 750, side: "right" },
];

const base = (id: string, name: string, x: number, y: number): UseCase => ({ id, name, x, y, ...BASE });
const step = (id: string, name: string, x: number, y: number): UseCase => ({ id, name, x, y, ...STEP });

export const USE_CASES: UseCase[] = [
  /* The customer's own, above the band */
  base("register", "Register", L, 92),
  base("vsc", "View Services Content", L, 192),
  base("ai", "Utilize AI Assistance and Send Inquiry", L, 292),
  base("event", "Register Event", L, 392),
  step("subscribe", "Subscribe to Updates", L2, 160),
  step("feedback", "Submit Feedback", L2, 230),

  /* The customer's own, below the band */
  base("enroll", "Enroll Course", L, 750),
  base("book", "Book an Appointment", L, 858),
  base("pay", "Send Payment", L, 962),
  // Since 10 October 2026 a course opens with the session's code, and a
  // finished one gives a certificate.
  { ...step("code", "Enter Session Code", L2 - 52, 632), ry: 21 },
  { ...step("lesson", "Mark Lesson Done", L2 - 52, 690), ry: 21 },
  { ...step("cert", "View and Download E-Certificate", L2, 748), ry: 21 },
  // Since 9 October 2026 a booking says what it is about, and a
  // rejected one can be booked again from its saved details.
  { ...step("avail", "Check Availability", L2, 806), ry: 21 },
  { ...step("slot", "Select Three Time Slots", L2, 855), ry: 21 },
  { ...step("topic", "Select Discussion Topics", L2, 904), ry: 21 },
  { ...step("rebook", "Book Again", L2, 953), ry: 21 },

  /* Shared by all three, in the middle band */
  base("profile", "Manage Profile", M, 490),
  base("login", "Log In", M, 550),
  base("project", "Manage Project Progress", M, 610),

  /* Manage Profile's steps, above it */
  step("company", "Add Company", M - 140, 425),
  step("password", "Change Password", M, 368),
  step("delete", "Delete Account", M + 140, 425),

  /* Manage Project Progress's steps, below it */
  step("contract", "Attach/View Contract and Documents", M - 150, 690),
  step("connect", "Connect Course", M - 90, 765),
  step("minutes", "Record Minutes of Meeting", M + 100, 765),
  step("roster", "Manage Team Roster", M + 210, 690),
  step("attend", "Mark Attendance", M, 840),
  // Since 10 October 2026: a held session issues its course code; one that
  // didn't push through is rescheduled and gets a no-show report.
  { ...step("resched", "Reschedule Session", M - 112, 935), ry: 21 },
  { ...step("coursecode", "Issue Course Code", M + 112, 935), ry: 21 },
  { ...step("noshow", "Write No-Show Report", M, 1003), ry: 21 },

  /* The admin's own, above the band */
  base("accounts", "Manage User Account", R, 112),
  base("content", "Manage Services Content", R, 190),
  base("appt", "Manage Appointment", R, 262),
  base("inquiry", "Manage Inquiry", R, 328),
  { ...step("add", "Add Accountant Account", R2, 74), ry: 21 },
  { ...step("editacc", "Edit Staff Account", R2, 123), ry: 21 },
  { ...step("deactivate", "Deactivate or Activate Staff Account", R2, 172), rx: 94, ry: 21 },
  { ...step("deleted", "View Deleted Accounts", R2, 221), ry: 21 },
  { ...step("grant", "Grant Course Access", R2, 270), ry: 21 },
  { ...step("decide", "Approve or Reject Appointment", R2, 319), ry: 21 },
  { ...step("block", "Block Schedule", R2, 368), ry: 21 },

  /* The accountant's own, below the band */
  base("invoice", "Manage Invoice and Payment", R, 862),
  base("report", "Generate Sales Report", R, 962),
  step("encode", "Encode or Update Invoice", R2, 810),
  step("plan", "Set Payment Plan", R2, 886),
  step("period", "Select Report Period", R2, 962),
];

export const LINKS: Link[] = [
  ...["register", "vsc", "ai", "event", "profile", "login", "project", "enroll", "book", "pay"].map(
    (uc) => ({ actor: "customer", uc }),
  ),
  ...["accounts", "content", "appt", "inquiry", "profile", "login", "project"].map((uc) => ({
    actor: "admin",
    uc,
  })),
  ...["profile", "login", "project", "invoice", "report"].map((uc) => ({ actor: "accountant", uc })),
];

/* include: from the use case to the step it always performs.
   extend:  from the optional step to the use case it extends. */
export const RELS: Rel[] = [
  { kind: "extend", from: "subscribe", to: "vsc" },
  { kind: "extend", from: "feedback", to: "vsc" },
  { kind: "extend", from: "code", to: "enroll", label: [418, 701] },
  { kind: "extend", from: "lesson", to: "enroll" },
  { kind: "extend", from: "cert", to: "enroll" },
  { kind: "include", from: "book", to: "avail" },
  { kind: "include", from: "book", to: "slot" },
  { kind: "include", from: "book", to: "topic" },
  { kind: "extend", from: "rebook", to: "book" },
  { kind: "extend", from: "company", to: "profile" },
  { kind: "extend", from: "password", to: "profile" },
  { kind: "extend", from: "delete", to: "profile" },
  { kind: "include", from: "project", to: "contract" },
  { kind: "include", from: "project", to: "attend", label: [860, 712] },
  { kind: "include", from: "project", to: "minutes" },
  { kind: "extend", from: "resched", to: "attend" },
  { kind: "extend", from: "coursecode", to: "attend" },
  { kind: "extend", from: "noshow", to: "attend" },
  { kind: "extend", from: "roster", to: "project" },
  { kind: "extend", from: "connect", to: "project", label: [790, 730] },
  { kind: "extend", from: "add", to: "accounts" },
  { kind: "extend", from: "editacc", to: "accounts" },
  { kind: "extend", from: "deactivate", to: "accounts" },
  { kind: "extend", from: "deleted", to: "accounts" },
  { kind: "extend", from: "grant", to: "content" },
  { kind: "include", from: "appt", to: "decide" },
  { kind: "extend", from: "block", to: "appt" },
  { kind: "include", from: "invoice", to: "encode" },
  { kind: "extend", from: "plan", to: "invoice" },
  { kind: "include", from: "report", to: "period" },
];

/* ─── Geometry ─────────────────────────────────────────────────────── */

const FONT = 11.5;
const CHAR = 6.15; // Arial at 11.5px, average
const LINE = 13.5;

function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(/\s+/)) {
    const next = line ? `${line} ${w}` : w;
    if (next.length * CHAR > max && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

const ucById = new Map(USE_CASES.map((u) => [u.id, u]));
const actorById = new Map(ACTORS.map((a) => [a.id, a]));
const rx = (u: UseCase) => u.rx ?? BASE.rx;
const ry = (u: UseCase) => u.ry ?? BASE.ry;

/** Where the line from p toward the oval's centre meets the oval. */
function onOval(u: UseCase, toward: Pt): Pt {
  const dx = toward[0] - u.x;
  const dy = toward[1] - u.y;
  const t = 1 / Math.sqrt((dx * dx) / (rx(u) * rx(u)) + (dy * dy) / (ry(u) * ry(u)));
  return [u.x + dx * t, u.y + dy * t];
}

/**
 * Where an actor's line meets an oval: the line is aimed at the near half
 * of the oval rather than its centre, so a fan of lines into one column
 * meets each oval on the side facing the actor instead of grazing the
 * bulge of the one next to it.
 */
function entry(u: UseCase, p: Pt): Pt {
  const aim: Pt = [u.x + (p[0] < u.x ? -1 : 1) * rx(u) * 0.8, u.y];
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const t = (lo + hi) / 2;
    const x = p[0] + (aim[0] - p[0]) * t;
    const y = p[1] + (aim[1] - p[1]) * t;
    if (((x - u.x) / rx(u)) ** 2 + ((y - u.y) / ry(u)) ** 2 < 1) hi = t;
    else lo = t;
  }
  return [p[0] + (aim[0] - p[0]) * hi, p[1] + (aim[1] - p[1]) * hi];
}

/** The point an actor's lines leave from: the hand on the system's side. */
function hand(a: Actor): Pt {
  return [a.x + (a.side === "left" ? 16 : -16), a.y - 6];
}

type Seg = { a: Pt; b: Pt; owner: string; ends: string[] };
type Box = { x: number; y: number; w: number; h: number; owner: string };

function segments(): Seg[] {
  const out: Seg[] = [];
  for (const l of LINKS) {
    const a = actorById.get(l.actor)!;
    const u = ucById.get(l.uc)!;
    const p = hand(a);
    out.push({ a: p, b: entry(u, p), owner: `${l.actor}–${l.uc}`, ends: [l.uc] });
  }
  for (const r of RELS) {
    const f = ucById.get(r.from)!;
    const t = ucById.get(r.to)!;
    out.push({ a: onOval(f, [t.x, t.y]), b: onOval(t, [f.x, f.y]), owner: `${r.from}→${r.to}`, ends: [r.from, r.to] });
  }
  return out;
}

function relLabel(r: Rel): { x: number; y: number; w: number; h: number; text: string } {
  const f = ucById.get(r.from)!;
  const t = ucById.get(r.to)!;
  const a = onOval(f, [t.x, t.y]);
  const b = onOval(t, [f.x, f.y]);
  const text = `<<${r.kind}>>`;
  const w = text.length * 6.1 + 6;
  const h = 13;
  const [cx, cy] = r.label ?? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return { x: cx - w / 2, y: cy - h / 2, w, h, text };
}

/** Points along a segment that fall inside an oval (shrunk by a margin). */
function hitsOval(s: Seg, u: UseCase, margin = 2): boolean {
  const n = 120;
  for (let i = 1; i < n; i++) {
    const x = s.a[0] + ((s.b[0] - s.a[0]) * i) / n;
    const y = s.a[1] + ((s.b[1] - s.a[1]) * i) / n;
    const v = ((x - u.x) / (rx(u) + margin)) ** 2 + ((y - u.y) / (ry(u) + margin)) ** 2;
    if (v < 1) return true;
  }
  return false;
}

function ovalsOverlap(a: UseCase, b: UseCase, gap = 6): boolean {
  // Sample one oval's outline against the other, grown by the gap.
  for (let i = 0; i < 72; i++) {
    const th = (i / 72) * Math.PI * 2;
    const x = a.x + rx(a) * Math.cos(th);
    const y = a.y + ry(a) * Math.sin(th);
    if (((x - b.x) / (rx(b) + gap)) ** 2 + ((y - b.y) / (ry(b) + gap)) ** 2 < 1) return true;
  }
  return false;
}

function boxHitsOval(b: Box, u: UseCase): boolean {
  for (let i = 0; i <= 6; i++)
    for (let j = 0; j <= 2; j++) {
      const x = b.x + (b.w * i) / 6;
      const y = b.y + (b.h * j) / 2;
      if (((x - u.x) / rx(u)) ** 2 + ((y - u.y) / ry(u)) ** 2 < 1) return true;
    }
  return false;
}

const boxesOverlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function segHitsBox(s: Seg, b: Box): boolean {
  const n = 80;
  for (let i = 0; i <= n; i++) {
    const x = s.a[0] + ((s.b[0] - s.a[0]) * i) / n;
    const y = s.a[1] + ((s.b[1] - s.a[1]) * i) / n;
    if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return true;
  }
  return false;
}

function cross(p: Seg, q: Seg): boolean {
  const d = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const near = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 4;
  if (near(p.a, q.a) || near(p.a, q.b) || near(p.b, q.a) || near(p.b, q.b)) return false;
  const d1 = d(q.a, q.b, p.a);
  const d2 = d(q.a, q.b, p.b);
  const d3 = d(p.a, p.b, q.a);
  const d4 = d(p.a, p.b, q.b);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

export function check(): { problems: string[]; crossings: string[] } {
  const problems: string[] = [];
  const crossings: string[] = [];
  const segs = segments();

  for (const u of USE_CASES) {
    if (
      u.x - rx(u) < BOUNDARY.x + 6 ||
      u.x + rx(u) > BOUNDARY.x + BOUNDARY.w - 6 ||
      u.y - ry(u) < BOUNDARY.y + 34 ||
      u.y + ry(u) > BOUNDARY.y + BOUNDARY.h - 6
    )
      problems.push(`${u.id} is not inside the system boundary`);
    const lines = wrap(u.name, rx(u) * 1.62);
    if (lines.length > 3) problems.push(`${u.id}: name wraps to ${lines.length} lines`);
    if (lines.length * LINE > ry(u) * 2 - 4) problems.push(`${u.id}: name is taller than its oval`);
  }
  for (const a of ACTORS) {
    if (a.x > BOUNDARY.x && a.x < BOUNDARY.x + BOUNDARY.w) problems.push(`${a.id} stands inside the boundary`);
  }

  for (let i = 0; i < USE_CASES.length; i++)
    for (let j = i + 1; j < USE_CASES.length; j++)
      if (ovalsOverlap(USE_CASES[i], USE_CASES[j]) || ovalsOverlap(USE_CASES[j], USE_CASES[i]))
        problems.push(`${USE_CASES[i].id} and ${USE_CASES[j].id} overlap`);

  for (const s of segs)
    for (const u of USE_CASES) {
      if (s.ends.includes(u.id)) continue;
      if (hitsOval(s, u)) problems.push(`line ${s.owner} runs through ${u.id}`);
    }

  // Lines along the boundary's title must stay below it.
  const title: Box = { x: BOUNDARY.x + 10, y: BOUNDARY.y + 4, w: BOUNDARY.w - 20, h: 30, owner: "title" };
  for (const s of segs) if (segHitsBox(s, title)) problems.push(`line ${s.owner} runs through the title`);

  const labels: Box[] = RELS.map((r) => ({ ...relLabel(r), owner: `${r.kind} ${r.from}→${r.to}` }));
  for (const b of labels) {
    for (const u of USE_CASES) if (boxHitsOval(b, u)) problems.push(`label "${b.owner}" sits on ${u.id}`);
    for (const s of segs) {
      if (b.owner.endsWith(s.owner)) continue;
      if (segHitsBox(s, b)) problems.push(`line ${s.owner} runs through label "${b.owner}"`);
    }
  }
  for (let i = 0; i < labels.length; i++)
    for (let j = i + 1; j < labels.length; j++)
      if (boxesOverlap(labels[i], labels[j])) problems.push(`labels "${labels[i].owner}" and "${labels[j].owner}" overlap`);

  for (let i = 0; i < segs.length; i++)
    for (let j = i + 1; j < segs.length; j++)
      if (cross(segs[i], segs[j])) crossings.push(`${segs[i].owner} × ${segs[j].owner}`);

  return { problems, crossings };
}

/* ─── Drawing ──────────────────────────────────────────────────────── */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const r1 = (n: number) => Math.round(n * 10) / 10;

function actorSvg(a: Actor): string {
  const { x, y } = a;
  return `<g stroke="#000" stroke-width="1.5" fill="none">
  <circle cx="${x}" cy="${y - 34}" r="10" fill="#fff"/>
  <line x1="${x}" y1="${y - 24}" x2="${x}" y2="${y + 8}"/>
  <line x1="${x - 18}" y1="${y - 10}" x2="${x + 18}" y2="${y - 10}"/>
  <line x1="${x}" y1="${y + 8}" x2="${x - 14}" y2="${y + 30}"/>
  <line x1="${x}" y1="${y + 8}" x2="${x + 14}" y2="${y + 30}"/>
</g>
<text x="${x}" y="${y + 48}" text-anchor="middle" font-weight="bold" font-size="12">${esc(a.name)}</text>`;
}

function ucSvg(u: UseCase): string {
  const lines = wrap(u.name, rx(u) * 1.62);
  const top = u.y - ((lines.length - 1) * LINE) / 2 + 4;
  return `<ellipse cx="${u.x}" cy="${u.y}" rx="${rx(u)}" ry="${ry(u)}" fill="#fff" stroke="#000" stroke-width="1.3"/>
<text x="${u.x}" text-anchor="middle" font-size="${FONT}">${lines
    .map((l, i) => `<tspan x="${u.x}" y="${r1(top + i * LINE)}">${esc(l)}</tspan>`)
    .join("")}</text>`;
}

function openHead(from: Pt, to: Pt, size = 9): string {
  const ang = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const a1 = ang + Math.PI - 0.42;
  const a2 = ang + Math.PI + 0.42;
  return `<polyline points="${r1(to[0] + size * Math.cos(a1))},${r1(to[1] + size * Math.sin(a1))} ${r1(to[0])},${r1(
    to[1],
  )} ${r1(to[0] + size * Math.cos(a2))},${r1(to[1] + size * Math.sin(a2))}" fill="none" stroke="#000" stroke-width="1.2"/>`;
}

export function render(): string {
  const parts: string[] = [];
  parts.push(`<rect width="${W}" height="${H}" fill="#fff"/>`);
  parts.push(
    `<rect x="${BOUNDARY.x}" y="${BOUNDARY.y}" width="${BOUNDARY.w}" height="${BOUNDARY.h}" fill="none" stroke="#000" stroke-width="1.4"/>`,
  );
  parts.push(
    `<text x="${BOUNDARY.x + BOUNDARY.w / 2}" y="${BOUNDARY.y + 22}" text-anchor="middle" font-size="13" font-weight="bold">${esc(TITLE)}</text>`,
  );

  // Lines first, so the ovals sit on top of their ends.
  for (const l of LINKS) {
    const a = actorById.get(l.actor)!;
    const u = ucById.get(l.uc)!;
    const p = hand(a);
    const q = entry(u, p);
    parts.push(`<line x1="${r1(p[0])}" y1="${r1(p[1])}" x2="${r1(q[0])}" y2="${r1(q[1])}" stroke="#000" stroke-width="1"/>`);
  }
  for (const r of RELS) {
    const f = ucById.get(r.from)!;
    const t = ucById.get(r.to)!;
    const a = onOval(f, [t.x, t.y]);
    const b = onOval(t, [f.x, f.y]);
    parts.push(
      `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" stroke="#000" stroke-width="1" stroke-dasharray="5 4"/>`,
    );
    parts.push(openHead(a, b));
  }
  for (const u of USE_CASES) parts.push(ucSvg(u));
  for (const r of RELS) {
    const lb = relLabel(r);
    parts.push(
      `<rect x="${r1(lb.x)}" y="${r1(lb.y)}" width="${r1(lb.w)}" height="${lb.h}" fill="#fff"/>` +
        `<text x="${r1(lb.x + lb.w / 2)}" y="${r1(lb.y + lb.h - 2.5)}" text-anchor="middle" font-size="10.5">${esc(lb.text)}</text>`,
    );
  }
  for (const a of ACTORS) parts.push(actorSvg(a));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial, Helvetica, sans-serif" fill="#000"><title>Use Case Diagram, MCPS Consulting</title>${parts.join("\n")}</svg>`;
}

/* ─── Build ────────────────────────────────────────────────────────── */

if (process.argv[1] && /usecase\.ts$/.test(process.argv[1])) {
  const { problems, crossings } = check();
  const out = path.join(process.cwd(), "public", "diagrams", "usecase.svg");
  fs.writeFileSync(out, render());
  console.log(`use cases ${USE_CASES.length} (${RELS.length} include/extend), associations ${LINKS.length}`);
  console.log(`crossings ${crossings.length}`);
  for (const c of crossings) console.log(`  ~ ${c}`);
  for (const p of problems) console.log(`  x ${p}`);
  console.log(problems.length ? `${problems.length} problem(s)` : "geometry OK");
  process.exit(problems.length ? 1 : 0);
}
