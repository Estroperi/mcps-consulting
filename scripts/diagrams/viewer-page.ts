/**
 * Build the one-screen viewers the team shares:
 *
 *   public/diagrams/usecase-viewer.html      the use case diagram
 *   public/diagrams/dfd-viewer.html          the data flow diagrams, levels
 *                                            0, 1 and 2
 *   public/diagrams/activity-viewer.html     the fifteen activity diagrams
 *   public/diagrams/sequence-viewer.html     the combined sequence sheets
 *   public/diagrams/deployment-viewer.html   the deployment diagram, laid
 *                                            out as the lecture slides are
 *   public/diagrams/erd-viewer.html          the ERD for XAMPP
 *   public/diagrams/erd-supabase-viewer.html the ERD of the live database
 *   public/diagrams/swimlane-viewer.html     the whole-system swimlane
 *
 *   npx tsx scripts/diagrams/viewer-page.ts   (run major-render.ts first)
 *
 * The brief for both is one sentence: every diagram seen whole, without
 * scrolling. The long pages the set used to live on drew each sheet at
 * full size inside a frame, so a tall one had to be scrolled, and it was
 * read — and screenshotted into the paper — in pieces. Here the page never
 * scrolls. Each diagram is scaled to the window by CSS alone (container
 * units). The zoom bar, the mouse wheel, a pinch or + and - zoom it for close reading (dragging or the scrollbars move it); that is the only
 * time anything scrolls, and only because it was asked for.
 *
 * The diagrams are spliced in from public/diagrams, so a viewer cannot
 * drift from the model the sheets were drawn from. They stay black on
 * white in Arial whatever the page's theme: they go into the paper.
 */

import fs from "node:fs";
import path from "node:path";
import { MAJORS, SEQUENCE_SHEETS } from "./major";
import { USE_CASES, RELS, LINKS, ACTORS } from "./usecase";
import { DEPLOYMENT } from "./deployment";
import { LEVEL2, figureId, figureFile } from "./level2";
import { PROCESSES } from "./model";
import { TABLES, RELATIONSHIPS } from "./erd";
import { trace, EXPLAIN, UNUSED_EXPLAIN } from "./erd-trace";
import { TEAM_ACTIVITY as SYSTEM_ACTIVITY, TEAM_LANES as LANES, teamCoverage as coverageTable } from "./system-team";

const dir = path.join(process.cwd(), "public", "diagrams");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A drawn sheet, with its own size read off it for the fit. */
function sheet(file: string): { svg: string; w: number; h: number } {
  const raw = fs
    .readFileSync(path.join(dir, file), "utf8")
    .replace(/^\s*<\?xml[^>]*\?>/, "")
    .replace(/^\s*<!DOCTYPE[^>]*>/i, "")
    .trim();
  /* The viewBox is the drawing's own size; width and height are only how
     big the tool that wrote it wanted it shown — phpMyAdmin says "2005px". */
  const vb = /<svg[^>]*\bviewBox="([^"]+)"/.exec(raw)?.[1].trim().split(/[\s,]+/).map(Number);
  const w = vb?.[2] ?? Number(/<svg[^>]*\bwidth="(\d+(?:\.\d+)?)(?:px)?"/.exec(raw)?.[1] ?? 0);
  const h = vb?.[3] ?? Number(/<svg[^>]*\bheight="(\d+(?:\.\d+)?)(?:px)?"/.exec(raw)?.[1] ?? 0);
  if (!w || !h) throw new Error(`${file} has no width and height`);
  // The drawing gives its own title to screen readers; the size is left
  // to the stylesheet, which fits it to the window.
  const svg = raw.replace(/<svg /, `<svg role="img" preserveAspectRatio="xMidYMid meet" `);
  return { svg, w, h };
}

/**
 * What each page says at the top, so anyone opening a link can tell they
 * have the newest one. The number is the artifact's own version — bump it
 * here, with the date, every time a page is republished, so the label and
 * the artifact's version history always agree.
 */
const VERSIONS: Record<string, { n: number; date: string; what: string }> = {
  sequence: { n: 16, date: "9 December 2026", what: "The sign-in and Manage Profile actor reads USER with (CUSTOMER, CONSULTANT, ACCOUNTANT) under it, as in the team's sample. Before that, 8 December: every user written out. Before that, the team's list of 15 October: Manage Services Content sets a course asynchronous or synchronous before posting; Manage Profile shows the customer's bookings, events, courses and project; Utilize AI Assistance and Send Inquiry and Manage Inquiry adds the inquiry list, the chat conversation, marking it read and the reply; Book an Appointment and Manage Appointment on one sheet. Before that: Consultant for Admin, Send Invoice Payment, block or unblock" },
  activity: { n: 9, date: "15 October 2026", what: "The team's list of 15 October: MP-15 Manage Appointment (new, with Block Schedule; MP-08 keeps the customer's side); MP-10 Set Course as Asynchronous or Synchronous; MP-14 on the team's drawing, with the customer's bookings, events, courses and project; MP-04 the inquiry list and Mark Inquiry as Read. Before that: Consultant for Admin, Send Invoice Payment, block or unblock" },
  dfd: { n: 11, date: "15 October 2026", what: "17.0 Manage Profile from the user's side, as MP-14 draws it: open, my profile and progress, bookings, events, courses, project and invoices, add company, password, delete (17.1–17.9). Before that: 14.0 is MP-15 Manage Appointment; CONSULTANT for ADMIN; 7.0 synchronous and asynchronous courses; 8.0 Send Invoice Payment; 10.10 Set Session Course and Issue Code; 11.2 Block or Unblock Customer Account" },
  usecase: { n: 6, date: "13 October 2026", what: "Redrawn from the team's diagram: CONSULTANT for ADMIN, every step hung off its primary use case, Register extends Log In, Send Invoice Payment, Block/Unblock and Deactivate/Activate Account; Manage Profile kept from the backlog" },
  deployment: { n: 8, date: "29 September 2026", what: "Servers named: Application Server (Vercel), Database Server (Supabase)" },
  level2: { n: 3, date: "28 September 2026", what: "1.0 as two figures, Register and Log In" },
  erd: { n: 4, date: "28 September 2026", what: "tbl_setting removed; 23 tables" },
  "supabase-erd": { n: 1, date: "28 September 2026", what: "Drawn from the live database" },
  "team-erd": { n: 17, date: "9 December 2026", what: "As in Supabase, 70% larger text: 29 px instead of 17, in wider boxes; to make room the gaps between tables widen and tables Supabase sets a few pixels apart share a column, so the arrangement follows Supabase's but some tables sit a little lower or further right. Before that, version 16: the text is 22 px instead of 17 (about 1.3 times), in boxes grown into the room between tables, which stay exactly where Supabase puts them; the title moved out of the picture, above it. The separate Supabase, for the paper tab is gone. Before that, version 15: New tab, Supabase, for the paper: the ERD with Supabase's type names (int4, varchar, enum, timestamp) and rounded tables, its text 28 px in the team's five clean columns, so it reads whole on a page without zooming in (about twice the text of As in Supabase, which stays as Supabase arranges it). Before that, version 14: Larger and readable whole: names, types and tables 1.7 times the size (24 px), lines in narrower lanes and the legend in the title row, so the text reads about 1.4 times larger with the whole sheet in view, on both tabs. New tab, Matches DFD & Sequence: each data store's tables and each process's DFD flows against its sequence diagram's database messages. Before that, version 13: the ERD before the update (28 tables) and the updated ERD (30 tables) on separate tabs, with what changed explained. Before that, version 12 brought it up to the system: tbl_courserating (a learner's stars, recommendation and comment) and tbl_paymentchannel (the GCash and Maya accounts the accountant manages) are new; tbl_enrollment has enroll_completedat for the e-certificate, tbl_event has event_pubmat, and pay_referencenumber holds up to 40 characters (GCash or Maya reference, Xendit ID or OR number). 30 tables, 44 relationships. Before that, 15 October: New tab, As in Supabase: the tables where the Schema Visualizer puts them, with every name and type large and the same size. Before that: larger drawing, no TEXT columns, statuses read enum" },
  swimlane: { n: 8, date: "8 December 2026", what: "Readable: bigger text, opens at reading size (Readable button or R; Fit shows the whole sheet). Generalized: 70 activities instead of 83, what the system does by itself moved into the System partition at the end, details and branches the system does not have taken out, line crossings down from 11 to 6; the team's partitions, flows, names and handoffs kept. New How to Read and What Changed tabs" },
};

type Slide = {
  id: string;
  /** What the tab says: "01", "Diagram". */
  tab: string;
  /** The tab's full name, for its tooltip and for screen readers. */
  name: string;
  /** Beside the tabs, while the slide is showing. */
  caption: string;
  detail?: string;
  body: { kind: "svg"; file: string } | { kind: "html"; html: string };
};

function page(o: {
  set: string;
  title: string;
  kicker: string;
  heading: string;
  key?: string;
  slides: Slide[];
  /** Extra controls in the bar, before the arrows. */
  bar?: string;
  /** Extra rules and script, for a page that does more than turn sheets. */
  css?: string;
  script?: string;
  /** The diagram's body type size, in its own units. Set for a sheet too
   *  big to read whole: the page then opens at the zoom where that type is
   *  READ_PX on screen, at the top left, and a Readable button comes back
   *  to it. Fit still shows the whole sheet. */
  readable?: number;
}): string {
  const slides = o.slides
    .map((s, i) => {
      if (s.body.kind === "svg") {
        const d = sheet(s.body.file);
        return `<section class="slide" role="tabpanel" id="${s.id}" data-kind="svg" aria-label="${esc(s.name)}"${i ? " hidden" : ""}>
  <div class="plate" style="--w:${d.w};--h:${d.h}">${d.svg}</div>
</section>`;
      }
      return `<section class="slide" role="tabpanel" id="${s.id}" data-kind="html" aria-label="${esc(s.name)}"${i ? " hidden" : ""}>
  <div class="card">${s.body.html}</div>
</section>`;
    })
    .join("\n");

  const tabs = o.slides
    .map(
      (s, i) =>
        `<button class="tab${/^d+$/.test(s.tab) ? "" : " word"}" type="button" role="tab" id="tab-${s.id}" aria-controls="${s.id}" aria-selected="${i === 0}" data-caption="${esc(s.caption)}" data-detail="${esc(s.detail ?? "")}" title="${esc(s.name)}" aria-label="${esc(s.name)}">${esc(s.tab)}</button>`,
    )
    .join("");

  return `<title>${esc(o.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans:wght@400;600&display=swap">
<style>
  :root {
    --stage:#e9e4e2; --bar:#faf8f7; --ink:#1f1819; --muted:#6c5f60; --line:#d8cfcd;
    --accent:#7a1f2e; --accent-ink:#ffffff; --tab:#f1ecea; --shadow:rgba(40,20,24,.16);
    --sans:"IBM Plex Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
    --mono:"IBM Plex Mono", ui-monospace, Consolas, "Courier New", monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      color-scheme: dark;
      --stage:#141011; --bar:#1d1718; --ink:#f3eceb; --muted:#ab9d9e; --line:#3a2f31;
      --accent:#dd8f9c; --accent-ink:#1c0f12; --tab:#271f21; --shadow:rgba(0,0,0,.5);
    }
  }
  :root[data-theme="dark"] {
    color-scheme: dark;
    --stage:#141011; --bar:#1d1718; --ink:#f3eceb; --muted:#ab9d9e; --line:#3a2f31;
    --accent:#dd8f9c; --accent-ink:#1c0f12; --tab:#271f21; --shadow:rgba(0,0,0,.5);
  }
  * { box-sizing:border-box; }
  [hidden] { display:none !important; }
  html, body { height:100%; }
  body {
    margin:0; background:var(--stage); color:var(--ink); font:14px/1.45 var(--sans);
    display:grid; grid-template-rows:auto minmax(0,1fr); overflow:hidden;
  }

  /* ── The bar: which diagram, and how to get to the others ── */
  .bar {
    background:var(--bar); border-bottom:1px solid var(--line);
    display:flex; flex-wrap:wrap; align-items:center; gap:8px 18px;
    padding:8px 16px;
  }
  .brand { display:flex; flex-direction:column; line-height:1.15; min-width:0; }
  .kicker { font-size:.66rem; letter-spacing:.14em; text-transform:uppercase; color:var(--accent); font-weight:600; }
  .brand h1 { margin:0; font-size:1rem; font-weight:600; letter-spacing:-.005em; white-space:nowrap; }
  .ver {
    margin-top:4px; width:max-content; max-width:100%;
    font:600 .68rem/1 var(--sans); color:var(--accent); font-variant-numeric:tabular-nums;
    border:1px solid var(--accent); border-radius:999px; padding:3px 8px; white-space:nowrap;
  }
  .tabs { display:flex; gap:4px; overflow-x:auto; scrollbar-width:none; max-width:100%; }
  .tabs::-webkit-scrollbar { display:none; }
  .tab {
    font:500 .8rem/1 var(--mono); color:var(--ink); background:var(--tab);
    border:1px solid var(--line); border-radius:6px; padding:7px 9px; cursor:pointer;
    white-space:nowrap; flex:0 0 auto;
  }
  .tab.word { font:600 .8rem/1 var(--sans); padding:7px 11px; }
  .tab:hover { border-color:var(--accent); }
  .tab[aria-selected="true"] { background:var(--accent); border-color:var(--accent); color:var(--accent-ink); }
  .tab:focus-visible, .nav button:focus-visible, .plate:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
  .now { flex:1 1 220px; min-width:0; display:flex; flex-direction:column; line-height:1.2; }
  .now b { font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .now span { font-size:.78rem; color:var(--muted); font-variant-numeric:tabular-nums; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .nav { display:flex; gap:4px; align-items:center; }
  .nav button {
    font:600 .8rem/1 var(--sans); color:var(--ink); background:transparent;
    border:1px solid var(--line); border-radius:6px; padding:7px 10px; cursor:pointer;
  }
  .nav button:hover { border-color:var(--accent); }
  .nav button[aria-pressed="true"] { background:var(--ink); color:var(--bar); border-color:var(--ink); }
  .key { font-size:.74rem; color:var(--muted); white-space:nowrap; }
  .key b { font-family:var(--mono); font-weight:500; color:var(--ink); }
  @media (max-width: 1180px) { .key { display:none; } }
  @media (max-width: 640px) { .now span { display:none; } .tabs { order:5; flex-basis:100%; } }

  /* ── The stage: the whole diagram, fitted, never scrolled ── */
  main { position:relative; min-height:0; }
  .slide { position:absolute; inset:0; padding:8px; display:flex; align-items:center; justify-content:center; container-type:size; }
  .plate {
    /* As wide as fits the width and as tall as fits the height — the
       script sets --fit to exactly that (11 October 2026: every diagram
       full screen, nothing to scroll); the container units are the same
       sum for a browser that runs no script. */
    width:var(--fit, min(100cqw, 100cqh * var(--w) / var(--h), var(--w) * 3px));
    aspect-ratio:var(--w) / var(--h);
    background:#fff; border:1px solid #cfc7c5; border-radius:3px;
    box-shadow:0 1px 2px var(--shadow), 0 8px 28px -12px var(--shadow);
    cursor:grab; flex:0 0 auto; margin:auto;
  }
  .plate svg { display:block; width:100%; height:100%; }
  /* A diagram can be zoomed (8 December 2026): the slide scrolls both
     ways, and the plate keeps its place in the middle until it is bigger
     than the screen (margin:auto, not centring, so no part is cut off). */
  .slide[data-kind="svg"] { overflow:auto; align-items:flex-start; justify-content:flex-start; overscroll-behavior:contain; }
  .slide.drag, .slide.drag .plate { cursor:grabbing; user-select:none; }
  .zoombar { display:flex; gap:4px; align-items:center; }
  .zoombar button {
    font:600 .9rem/1 var(--sans); color:var(--ink); background:transparent; min-width:34px; min-height:32px;
    border:1px solid var(--line); border-radius:6px; padding:6px 9px; cursor:pointer;
  }
  .zoombar button:hover { border-color:var(--accent); }
  .zoombar button:focus-visible, .zoombar input:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
  .zoombar button:disabled, .zoombar input:disabled { opacity:.4; cursor:default; }
  .zoombar input[type=range] { width:clamp(90px, 12vw, 180px); accent-color:var(--accent); cursor:pointer; }
  .zoombar output { font:600 .82rem/1 var(--sans); min-width:4.2em; text-align:right; font-variant-numeric:tabular-nums; }
  .zoomhint { font-size:.72rem; color:var(--muted); white-space:nowrap; }
  @media (max-width: 1100px) { .zoomhint { display:none; } }
  /* Scrollbars big enough to see and grab, not the thin overlay ones. */
  .slide[data-kind="svg"]::-webkit-scrollbar { width:14px; height:14px; }
  .slide[data-kind="svg"]::-webkit-scrollbar-track { background:var(--stage); }
  .slide[data-kind="svg"]::-webkit-scrollbar-thumb { background:#9b8d8e; border-radius:8px; border:3px solid var(--stage); }
  .slide[data-kind="svg"]::-webkit-scrollbar-thumb:hover { background:var(--accent); }
  .slide[data-kind="svg"]::-webkit-scrollbar-corner { background:var(--stage); }

  /* ── Full screen: the bar steps aside, the diagram takes the screen ── */
  body.full { grid-template-rows:minmax(0,1fr); }
  body.full .bar { display:none; }
  body.full .slide { padding:4px; }
  .mini {
    display:none; position:fixed; right:12px; bottom:12px; z-index:20; gap:4px; align-items:center;
    background:var(--bar); border:1px solid var(--line); border-radius:8px; padding:4px;
    box-shadow:0 6px 20px -8px var(--shadow); opacity:.55; transition:opacity .15s;
  }
  .mini:hover, .mini:focus-within { opacity:1; }
  .mini span { font:600 .78rem/1 var(--sans); padding:0 6px; white-space:nowrap; max-width:40vw; overflow:hidden; text-overflow:ellipsis; }
  .mini button {
    font:600 .8rem/1 var(--sans); color:var(--ink); background:transparent;
    border:1px solid var(--line); border-radius:6px; padding:7px 10px; cursor:pointer;
  }
  body.full .mini { display:flex; }

  /* ── Text slides, written the way the lecture writes them ── */
  /* A card longer than the screen scrolls from its top (8 December 2026:
     the swimlane's walkthrough is longer than one screen); a short one
     still sits in the middle, which is what margin:auto does in a flex box. */
  .slide[data-kind="html"] { overflow:auto; align-items:flex-start; overscroll-behavior:contain; }
  .card {
    background:var(--bar); border:1px solid var(--line); border-radius:6px;
    width:min(100%, 1040px); margin:auto;
    padding:clamp(18px, 3.2cqh, 40px) clamp(18px, 4cqw, 52px);
    font-size:clamp(14px, 2.3cqh, 19px); box-shadow:0 8px 28px -14px var(--shadow);
  }
  .card h2 { margin:0 0 .2em; font-size:1.55em; line-height:1.15; letter-spacing:-.012em; text-wrap:balance; }
  .card .sub { margin:0 0 1em; color:var(--muted); font-size:.86em; }
  .card ol, .card ul { margin:0; padding-left:1.4em; display:grid; gap:.5em; }
  .card li { padding-left:.2em; max-width:74ch; }
  .card li::marker { color:var(--accent); font-weight:600; font-family:var(--mono); }
  .card dl { margin:0; display:grid; grid-template-columns:auto 1fr; gap:.55em 1.2em; }
  .card dt { font-weight:600; white-space:nowrap; }
  .card dd { margin:0; color:var(--ink); max-width:72ch; }
  .card .mono { font-family:var(--mono); font-size:.86em; color:var(--muted); }
  .cols { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:.45em 2em; }
  @media (max-width: 640px) { .card dl { grid-template-columns:1fr; } .card dt { white-space:normal; } .cols { grid-template-columns:1fr; } }
  @media (prefers-reduced-motion: no-preference) { .slide:not([hidden]) { animation:in .18s ease-out; } }
  @keyframes in { from { opacity:.4; } to { opacity:1; } }
${o.css ?? ""}
</style>

<header class="bar">
  <div class="brand"><span class="kicker">${esc(o.kicker)}</span><h1>${esc(o.heading)}</h1>${
    VERSIONS[o.set]
      ? `<span class="ver" title="${esc(`Latest change: ${VERSIONS[o.set].what}`)}">Version ${VERSIONS[o.set].n} · Updated ${esc(VERSIONS[o.set].date)}</span>`
      : ""
  }</div>
  <nav class="tabs" role="tablist" aria-label="${esc(o.heading)}">${tabs}</nav>
  <div class="now" aria-live="polite"><b id="cap"></b><span id="det"></span></div>
  ${o.key ? `<div class="key">${o.key}</div>` : ""}
  ${o.bar ?? ""}
  <div class="zoombar" role="group" aria-label="Zoom">
    <button type="button" id="zout" aria-label="Zoom out" title="Zoom out (-)">&minus;</button>
    <input type="range" id="zrange" min="0" max="1000" step="1" value="0" aria-label="Zoom level">
    <button type="button" id="zin" aria-label="Zoom in" title="Zoom in (+)">+</button>
    <output id="zpct" aria-live="polite">100%</output>
    <button type="button" id="zfit" title="Whole diagram on screen (0)">Fit</button>
    ${o.readable ? '<button type="button" id="zread" title="Text at reading size (R)">Readable</button>' : ""}
    <button type="button" id="z100" title="Actual size (1)">100%</button>
    <span class="zoomhint">Scroll to zoom &middot; drag to move</span>
  </div>
  <div class="nav">
    <button type="button" id="prev" aria-label="Previous">&larr;</button>
    <button type="button" id="next" aria-label="Next">&rarr;</button>
    <button type="button" id="full" aria-pressed="false" title="Full screen (F)">Full screen</button>
  </div>
</header>
<main>
${slides}
</main>
<div class="mini" role="toolbar" aria-label="Full screen controls">
  <span id="minicap"></span>
  <button type="button" id="mprev" aria-label="Previous">&larr;</button>
  <button type="button" id="mnext" aria-label="Next">&rarr;</button>
  <button type="button" id="mout" aria-label="Zoom out">&minus;</button>
  <button type="button" id="min" aria-label="Zoom in">+</button>
  <button type="button" id="mfit">Fit</button>
  <button type="button" id="mexit">Exit full screen</button>
</div>

<script>
(() => {
  const slides = [...document.querySelectorAll(".slide")];
  const tabs = [...document.querySelectorAll(".tab")];
  const cap = document.getElementById("cap");
  const det = document.getElementById("det");
  const zrange = document.getElementById("zrange");
  const zpct = document.getElementById("zpct");
  const zctl = [...document.querySelectorAll(".zoombar button, .zoombar input, #mout, #min, #mfit")];
  const ZMAX = 4;
  /* A sheet too big to read whole opens with its type at reading size
     (Wesly, 8 December 2026: "make the scale so it is readable"). */
  const READ_PX = 13;
  const zRead = ${o.readable ? "READ_PX / " + o.readable : "0"};
  /* z is the drawn size over the diagram's own size; fitted means "follow
     the screen" until the reader zooms. */
  let z = 1, fitZ = 1, fitted = true;
  const store = "mcps-viewer-${o.set}";
  let cur = 0;

  const fullBtn = document.getElementById("full");
  const minicap = document.getElementById("minicap");

  /* Every diagram as big as the screen allows, whole, with nothing to
     scroll (client, 11 October 2026): its width is worked out from the
     space the slide has, so it holds whatever the browser does with
     container units. */
  function fit() {
    const s = slides[cur];
    if (!s) return;
    const plate = s.querySelector(".plate");
    const cs = getComputedStyle(s);
    const W = s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const H = s.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (plate) {
      const w = parseFloat(plate.style.getPropertyValue("--w"));
      const h = parseFloat(plate.style.getPropertyValue("--h"));
      if (!(W > 0 && H > 0 && w > 0 && h > 0)) return;
      fitZ = Math.min(W / w, H / h, 3);
      if (fitted) setZ(fitZ);
      else setZ(z);
      return;
    }
    // A text slide: the type shrinks until the whole card fits.
    const card = s.querySelector(".card");
    if (!card) return;
    card.style.fontSize = "";
    let size = parseFloat(getComputedStyle(card).fontSize);
    while (card.scrollHeight > card.clientHeight + 1 && size > 10) {
      size -= 0.5;
      card.style.fontSize = size + "px";
    }
  }

  const zmin = () => Math.min(fitZ, 1);
  /* The slider runs on a log scale, so each step looks the same size
     whether the diagram is small or large. */
  const toRange = (v) => Math.round((1000 * Math.log(v / zmin())) / Math.log(ZMAX / zmin()));
  const fromRange = (r) => zmin() * Math.pow(ZMAX / zmin(), r / 1000);

  /* Draw the diagram at nz, keeping the point (ax, ay) of the slide —
     the pointer, or the middle — over the same spot of the diagram. */
  function setZ(nz, ax, ay) {
    const s = slides[cur];
    const plate = s && s.querySelector(".plate");
    if (!plate) return;
    nz = Math.max(zmin(), Math.min(ZMAX, nz));
    const sr = s.getBoundingClientRect();
    if (ax == null) { ax = s.clientWidth / 2; ay = s.clientHeight / 2; }
    const r = plate.getBoundingClientRect();
    const fx = r.width ? (sr.left + ax - r.left) / r.width : 0.5;
    const fy = r.height ? (sr.top + ay - r.top) / r.height : 0.5;
    z = nz;
    plate.style.setProperty("--fit", (parseFloat(plate.style.getPropertyValue("--w")) * z).toFixed(1) + "px");
    const r2 = plate.getBoundingClientRect();
    s.scrollLeft += r2.left + fx * r2.width - (sr.left + ax);
    s.scrollTop += r2.top + fy * r2.height - (sr.top + ay);
    zpct.textContent = Math.round(z * 100) + "%";
    zrange.value = String(toRange(z));
    zrange.setAttribute("aria-valuetext", Math.round(z * 100) + " percent");
  }
  function zoomBy(k, ax, ay) { fitted = false; setZ(z * k, ax, ay); }
  function zoomFit() { fitted = true; fit(); slides[cur].scrollTo(0, 0); }
  function zoomActual() { fitted = false; setZ(1); }
  function zoomRead() {
    if (!zRead) return zoomFit();
    fitted = true; fit();
    if (zRead > fitZ * 1.05) { fitted = false; setZ(zRead); slides[cur].scrollTo(0, 0); }
  }
  function setZoomable(on) { zctl.forEach((c) => { c.disabled = !on; }); }

  /* Full screen: the bar steps aside and the diagram takes the whole
     screen; the browser's own full screen too, where the page is allowed
     it. Esc or "Exit full screen" brings the bar back. */
  function setFull(on) {
    document.body.classList.toggle("full", on);
    fullBtn.setAttribute("aria-pressed", String(on));
    const el = document.documentElement;
    try {
      if (on && !document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {});
      if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    } catch (e) {}
    requestAnimationFrame(fit);
  }
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && document.body.classList.contains("full")) setFull(false);
    else requestAnimationFrame(fit);
  });

  function show(i, focus) {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => { s.hidden = k !== cur; });
    tabs.forEach((t, k) => { t.setAttribute("aria-selected", String(k === cur)); t.tabIndex = k === cur ? 0 : -1; });
    cap.textContent = tabs[cur].dataset.caption;
    det.textContent = tabs[cur].dataset.detail;
    minicap.textContent = tabs[cur].dataset.caption;
    fitted = true;
    setZoomable(!!slides[cur].querySelector(".plate"));
    requestAnimationFrame(slides[cur].querySelector(".plate") && zRead ? zoomRead : fit);
    tabs[cur].scrollIntoView({ block: "nearest", inline: "nearest" });
    if (focus) tabs[cur].focus();
    try { history.replaceState(null, "", "#" + slides[cur].id); } catch (e) {}
    try { localStorage.setItem(store, slides[cur].id); } catch (e) {}
  }

  tabs.forEach((t, k) => t.addEventListener("click", () => show(k)));
  document.getElementById("prev").addEventListener("click", () => show(cur - 1));
  document.getElementById("next").addEventListener("click", () => show(cur + 1));
  document.getElementById("zin").addEventListener("click", () => zoomBy(1.25));
  document.getElementById("zout").addEventListener("click", () => zoomBy(1 / 1.25));
  document.getElementById("min").addEventListener("click", () => zoomBy(1.25));
  document.getElementById("mout").addEventListener("click", () => zoomBy(1 / 1.25));
  document.getElementById("zfit").addEventListener("click", zoomFit);
  document.getElementById("mfit").addEventListener("click", zoomFit);
  document.getElementById("z100").addEventListener("click", zoomActual);
  document.getElementById("zread")?.addEventListener("click", zoomRead);
  zrange.addEventListener("input", () => { fitted = false; setZ(fromRange(+zrange.value)); });
  fullBtn.addEventListener("click", () => setFull(!document.body.classList.contains("full")));
  document.getElementById("mprev").addEventListener("click", () => show(cur - 1));
  document.getElementById("mnext").addEventListener("click", () => show(cur + 1));
  document.getElementById("mexit").addEventListener("click", () => setFull(false));
  window.addEventListener("resize", () => requestAnimationFrame(fit));
  // The bar's height moves once its fonts load or it wraps: refit then too.
  try { new ResizeObserver(() => requestAnimationFrame(fit)).observe(document.querySelector("main")); } catch (e) {}
  /* The mouse: the wheel zooms where the pointer is, dragging moves the
     diagram, a double click zooms in there. Two fingers pinch. The
     scrollbars move it too. */
  slides.forEach((s) => {
    const plate = s.querySelector(".plate");
    if (!plate) return;
    plate.tabIndex = 0;
    plate.setAttribute("aria-label", "Diagram: scroll or pinch to zoom, drag to move");
    s.addEventListener("wheel", (e) => {
      e.preventDefault();
      const r = s.getBoundingClientRect();
      const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomBy(Math.exp(-d * 0.0015), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    s.addEventListener("dblclick", (e) => {
      const r = s.getBoundingClientRect();
      zoomBy(e.shiftKey ? 1 / 1.6 : 1.6, e.clientX - r.left, e.clientY - r.top);
    });
    const pts = new Map();
    let last = null, pinch = 0;
    s.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || !plate.contains(e.target)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { s.setPointerCapture(e.pointerId); } catch (err) {}
      last = { x: e.clientX, y: e.clientY };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
      s.classList.add("drag");
    });
    s.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const r = s.getBoundingClientRect();
        if (pinch) zoomBy(d / pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        pinch = d;
      } else if (last) {
        s.scrollLeft -= e.clientX - last.x;
        s.scrollTop -= e.clientY - last.y;
        last = { x: e.clientX, y: e.clientY };
      }
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = 0;
      if (!pts.size) { last = null; s.classList.remove("drag"); }
      else last = [...pts.values()][0];
    };
    s.addEventListener("pointerup", up);
    s.addEventListener("pointercancel", up);
  });
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // Zoomed in, the arrows pan the diagram; otherwise they turn the page.
    const zoomed = !fitted && z > fitZ * 1.01;
    if (zoomed && e.key.startsWith("Arrow")) return;
    const zoomable = !!slides[cur].querySelector(".plate");
    if (zoomable && (e.key === "+" || e.key === "=")) { e.preventDefault(); zoomBy(1.25); return; }
    if (zoomable && (e.key === "-" || e.key === "_")) { e.preventDefault(); zoomBy(1 / 1.25); return; }
    if (zoomable && e.key === "0") { zoomFit(); return; }
    if (zoomable && e.key === "1") { zoomActual(); return; }
    if (zoomable && zRead && (e.key === "r" || e.key === "R")) { zoomRead(); return; }
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); show(cur + 1, document.activeElement?.classList.contains("tab")); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); show(cur - 1, document.activeElement?.classList.contains("tab")); }
    else if (e.key === "z" || e.key === "Z") { if (fitted) zoomBy(2); else zoomFit(); }
    else if (e.key === "f" || e.key === "F") setFull(!document.body.classList.contains("full"));
    else if (e.key === "Escape") {
      if (!fitted) zoomFit();
      else setFull(false);
    }
  });

  const wanted = (location.hash || "").slice(1);
  let start = slides.findIndex((s) => s.id === wanted);
  if (start < 0) {
    try { start = slides.findIndex((s) => s.id === localStorage.getItem(store)); } catch (e) {}
  }
  show(start < 0 ? 0 : start);
})();
</script>
${o.script ? `<script>${o.script}</script>` : ""}
`;
}

/* ─── The sequence diagrams ──────────────────────────────────────────── */

const seq = page({
  set: "sequence",
  title: "MCPS Sequence Diagrams",
  kicker: "MCPS Consulting · Chapter 5",
  heading: "Sequence Diagrams",
  key: "<b>alt</b> one way or the other &middot; <b>opt</b> only if &middot; <b>loop</b> repeats",
  slides: SEQUENCE_SHEETS.map((s) => {
    const actors = s.sequence.lifelines.filter((l) => l.actor).length;
    const parts = s.sequence.lifelines.length - actors;
    const frags = (s.sequence.fragments ?? []).length;
    return {
      id: s.key,
      // "01+02", and which option a sheet belongs to (team, 13 October 2026).
      tab:
        s.num.replace(/MP-/g, "").replace(/ \+ /g, "+") +
        (s.option ? ` · ${s.option.replace("with ", "w/ ").replace("Option", "Opt")}` : ""),
      name: `${s.num} ${s.name}`,
      caption: `${s.num} · ${s.name}`,
      detail: [
        `${s.sequence.messages.length} messages`,
        `${actors} ${actors === 1 ? "actor" : "actors"}, ${parts} ${parts === 1 ? "object" : "objects"}`,
        frags ? `${frags} ${frags === 1 ? "fragment" : "fragments"}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      body: { kind: "svg" as const, file: `sequence-${s.key}.svg` },
    };
  }),
});

/* ─── The activity diagrams ──────────────────────────────────────────── */

const act = page({
  set: "activity",
  title: "MCPS Activity Diagrams",
  kicker: "MCPS Consulting · Chapter 4",
  heading: "Activity Diagrams",
  key: "<b>&#9670;</b> decision or merge &middot; <b>&#9644;</b> fork or join &middot; [guard] the condition on a branch",
  slides: MAJORS.map((m) => {
    const actions = m.activity.nodes.filter((n) => n.kind === "action").length;
    const decisions = m.activity.nodes.filter((n) => n.kind === "decision").length;
    return {
      id: m.num.toLowerCase(),
      tab: m.num.replace("MP-", ""),
      name: `${m.num} ${m.name}`,
      caption: `${m.num} · ${m.name}`,
      detail: [
        `${actions} actions`,
        decisions ? `${decisions} ${decisions === 1 ? "decision" : "decisions"}` : "",
        `level 1: ${m.covers.join(", ")}`,
      ]
        .filter(Boolean)
        .join(" · "),
      body: { kind: "svg" as const, file: `activity-${m.num.toLowerCase()}.svg` },
    };
  }),
});

/* ─── The use case diagram ───────────────────────────────────────────── */

/* A primary use case is one an actor takes part in — Register too, though it extends Log In. */
const baseCases = USE_CASES.filter((u) => LINKS.some((l) => l.uc === u.id));
const uc = page({
  set: "usecase",
  title: "MCPS Use Case Diagram",
  kicker: "MCPS Consulting · Chapter 4",
  heading: "Use Case Diagram",
  key: "<b>&lt;&lt;include&gt;&gt;</b> always part of it &middot; <b>&lt;&lt;extend&gt;&gt;</b> only sometimes",
  slides: [
    {
      id: "diagram",
      tab: "Diagram",
      name: "Use Case Diagram",
      caption: "MCPS Consulting Web System",
      detail: `${ACTORS.length} actors · ${baseCases.length} use cases · ${RELS.length} include and extend`,
      body: { kind: "svg", file: "usecase.svg" },
    },
    {
      id: "changes",
      tab: "What Changed",
      name: "What changed on 13 October 2026",
      caption: "What changed",
      detail: "Redrawn from the team's updated diagram",
      body: {
        kind: "html",
        html: `<h2>What changed</h2>
<p class="sub">Redrawn from the team's updated use case diagram of 13 October 2026. Every use case an actor's line reaches is a primary use case, and each has a full description in the paper.</p>
<dl>
<dt>CONSULTANT</dt><dd>The actor that read ADMIN. The system's screens say Consultant too.</dd>
<dt>Register</dt><dd>Extends Log In, as the team drew it: a visitor with no account registers from the Log In page.</dd>
<dt>Manage Project Progress</dt><dd>Includes Attach/View Contract and Documents, Mark Attendance, and Record Minutes/No-Show Report; extended by Connect Course, Reschedule Session, Issue Course Code and Manage Employee List — the employees who may open the project's courses.</dd>
<dt>Enroll Course</dt><dd>Extended by Enter Session Code (a synchronous course opens with the code the consultant gives out that day, which is also the attendance; an asynchronous one is open any time) and Download E-Certificate.</dd>
<dt>Send Invoice Payment</dt><dd>It was Send Payment. Now the invoice alone: the customer opens an issued invoice and may pay it online, by GCash or Maya.</dd>
<dt>Manage User Account</dt><dd>Extended by Add/Edit Account, Block/Unblock Account (a customer) and Deactivate/Activate Account (a staff member).</dd>
<dt>Book an Appointment</dt><dd>Includes Select Three Time Slots and Select Discussion Topics; extended by Book Again.</dd>
<dt>Manage Profile</dt><dd>Not on the team's drawing, but in their product backlog and in the system for all three actors, so it is kept, with Edit Profile Details and Delete Account extending it. Add it to the team's drawing, or drop it from the backlog — the two should match.</dd>
</dl>`,
      },
    },
    {
      id: "list",
      tab: "Actors",
      name: "Each actor's use cases",
      caption: "Each actor's use cases",
      detail: "Read off the diagram",
      body: {
        kind: "html",
        html: `<h2>Each actor's use cases</h2>
<p class="sub">The lines on the diagram, actor by actor.</p>
<dl>${ACTORS.map(
          (a) =>
            `<dt>${esc(a.name)}</dt><dd>${LINKS.filter((l) => l.actor === a.id)
              .map((l) => esc(USE_CASES.find((u) => u.id === l.uc)?.name ?? l.uc))
              .join(", ")}</dd>`,
        ).join("")}</dl>`,
      },
    },
  ] satisfies Slide[],
});

/* ─── The deployment diagram, as the slides present one ─────────────── */

const app = DEPLOYMENT.nodes.find((n) => n.id === "app")!;
const components = (app.envs ?? []).flatMap((e) => e.components ?? []);
const specs = (app.envs ?? []).flatMap((e) => e.specs ?? []);
const mpName = (num?: string) => MAJORS.find((m) => m.num === num)?.name;

const dep = page({
  set: "deployment",
  title: "MCPS Deployment Diagram",
  kicker: "MCPS Consulting · Chapter 5",
  heading: "Deployment Diagram",
  slides: [
    {
      id: "diagram",
      tab: "Diagram",
      name: "Deployment Diagram",
      caption: "MCPS Consulting Web System",
      detail: `${DEPLOYMENT.nodes.length} nodes · ${DEPLOYMENT.links.length} communication paths`,
      body: { kind: "svg", file: "deployment.svg" },
    },
    {
      id: "how",
      tab: "How It Works",
      name: "How the System Works",
      caption: "How the System Works",
      detail: `${DEPLOYMENT.steps.length} steps, in the order the diagram reads`,
      body: {
        kind: "html",
        html: `<h2>How the System Works</h2>
<p class="sub">MCPS Consulting Web System, following the diagram from the device to the database and back.</p>
<ol>${DEPLOYMENT.steps.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>`,
      },
    },
    {
      id: "parts",
      tab: "Each Part",
      name: "What Each Part Does",
      caption: "What Each Part Does",
      detail: "Every node on the diagram, and the network between them",
      body: {
        kind: "html",
        html: `<h2>Example: MCPS Consulting Web System</h2>
<p class="sub">Every node on the diagram, and what it does.</p>
<dl>${DEPLOYMENT.roles.map((r) => `<dt>${esc(r.part)}</dt><dd>${esc(r.does)}</dd>`).join("")}</dl>`,
      },
    },
    {
      id: "components",
      tab: "Components",
      name: "Application Server Components",
      caption: "Components on the Application Server",
      detail: `${components.length} components, one for each major process, and ${specs.length} deployment specification`,
      body: {
        kind: "html",
        html: `<h2>Components on the Application Server</h2>
<p class="sub">Each component carries out one major process, named as the paper names it, so it has an activity diagram and a sequence diagram of the same number.</p>
<ul class="cols">${components
          .map(
            (c) =>
              `<li><b>${esc(c.name)}</b><br><span class="mono">${esc(c.mp ?? "")} ${esc(c.process ?? mpName(c.mp) ?? "")}</span></li>`,
          )
          .join("")}</ul>
${specs
          .map(
            (q) =>
              `<p><b>&lt;&lt;Deployment Specification&gt;&gt; ${esc(q.name)}</b><br>${esc(q.does)}</p>`,
          )
          .join("")}`,
      },
    },
  ] satisfies Slide[],
});

/* ─── Level 2 ─────────────────────────────────────────────────────── */

/* Level 0 and level 1 first, then every level-1 process, the one left
   undecomposed included: a number missing from the row reads as a diagram
   missing from the set, so 4.0 says why it has no sheet instead of leaving
   a gap. */
const lvl1Flows = PROCESSES.reduce((n, p) => n + p.left.length + p.right.length, 0);
const lvl2 = page({
  set: "dfd",
  title: "MCPS Data Flow Diagrams",
  kicker: "MCPS Consulting · Chapter 4",
  heading: "Data Flow Diagrams",
  slides: [
    {
      id: "level0",
      tab: "L0",
      name: "Level 0 — Context Diagram",
      caption: "Level 0 · Context Diagram",
      detail: "The whole system as one process, and everything that crosses its boundary",
      body: { kind: "svg", file: "dfd-level0.svg" },
    },
    {
      id: "level1",
      tab: "L1",
      name: "Level 1",
      caption: "Level 1",
      detail: `${PROCESSES.length} processes · ${lvl1Flows} data flows · 8 data stores`,
      body: { kind: "svg", file: "dfd-level1.svg" },
    },
    ...LEVEL2.map((d): Slide => {
    const name = PROCESSES.find((p) => p.num === d.parent)?.name ?? "";
    const flows = d.subs.reduce(
      (n, x) => n + (x.left ?? []).length + (x.right ?? []).length + (x.down ?? []).length,
      0,
    );
    const id = "p" + figureId(d).replace(/[^a-z0-9]+/gi, "-");
    // A process drawn as more than one figure says which in its tab.
    const tab = d.key ? `${d.parent} ${d.title.replace(/ Process$/, "")}` : d.parent;
    if (!d.subs.length) {
      return {
        id,
        tab,
        name: `${d.parent} ${d.title}`,
        caption: `${d.parent} · ${d.title}`,
        detail: "No level 2 — the reason is on the page",
        body: {
          kind: "html",
          html: `<h2>${esc(d.parent)} ${esc(name)} has no level 2</h2>
<p class="sub">${esc(d.title)}</p>
<p>${esc(d.primitive ?? "")}</p>`,
        },
      };
    }
    return {
      id,
      tab,
      name: `${d.parent} ${d.title}`,
      caption: `Level 2 · ${d.parent} ${d.title}`,
      detail: `${d.subs.length} sub-processes · ${flows} data flows`,
      body: { kind: "svg", file: figureFile(d) },
    };
  }),
  ],
});

fs.writeFileSync(path.join(dir, "dfd-viewer.html"), lvl2);

/* ─── The ERD, as XAMPP draws it ──────────────────────────────────── */

/* The files a teammate needs to open the ERD in their own XAMPP are
   published beside this page (MCPS_ERD_XAMPP.zip and the two pictures)
   and handed over through the downloads capability on a click. A view
   that cannot save files still shows the whole ERD, and says where the
   zip comes from instead. */
/* The zip cannot be published beside the page (archives are not served
   there), so its bytes ride inside the page and are handed over from
   memory. The same zip is in public/diagrams, so the live site serves it
   too — that link is the way in for a view that cannot save files. */
const ZIP = "MCPS_ERD_XAMPP.zip";
const ZIP_URL = `https://mcps-consulting.vercel.app/diagrams/${ZIP}`;
const zipPath = path.join(dir, ZIP);
if (!fs.existsSync(zipPath)) throw new Error(`${zipPath} is missing — package the ERD first`);
const zipB64 = fs.readFileSync(zipPath).toString("base64");

const DOWNLOADS: { file: string; label: string }[] = [
  { file: "MCPS_ERD_XAMPP.zip", label: "Everything for XAMPP (.zip)" },
  { file: "MCPS_ERD_phpMyAdmin.png", label: "Picture (.png)" },
  { file: "MCPS_ERD_phpMyAdmin.pdf", label: "PDF" },
];
const dlButtons = (cls: string) =>
  DOWNLOADS.map(
    (d) => `<button type="button" class="${cls}" data-download="${esc(d.file)}" hidden>${esc(d.label)}</button>`,
  ).join("");

const erd = page({
  set: "erd",
  title: "MCPS ERD for XAMPP",
  kicker: "MCPS Consulting · Chapter 4",
  heading: "ERD for XAMPP",
  bar: `<div class="dl">${dlButtons("get")}</div>`,
  css: `
  .dl { display:flex; gap:4px; flex-wrap:wrap; }
  .get { font:600 .8rem/1 var(--sans); color:var(--accent-ink); background:var(--accent); border:1px solid var(--accent); border-radius:6px; padding:7px 10px; cursor:pointer; white-space:nowrap; }
  .get:hover { filter:brightness(1.08); }
  .get:disabled { opacity:.6; cursor:progress; }
  .get:focus-visible { outline:2px solid var(--ink); outline-offset:2px; }
  .card .get { font-size:.85em; padding:.6em .9em; }
  .card .dl { margin:.2em 0 1.1em; }
  .card code { font-family:var(--mono); font-size:.86em; background:var(--tab); border:1px solid var(--line); border-radius:4px; padding:.05em .35em; }
  #dlstatus { font-size:.8rem; color:var(--muted); min-height:1em; }
  @media (max-width: 900px) { .bar .dl { display:none; } }`,
  slides: [
    {
      id: "erd",
      tab: "ERD",
      name: "ERD as phpMyAdmin draws it",
      caption: "mcps_consulting · phpMyAdmin Designer",
      detail: `${TABLES.length} tables · ${TABLES.reduce((n, t) => n + t.columns.length, 0)} columns · ${RELATIONSHIPS.length} foreign keys, checked against XAMPP`,
      body: { kind: "svg", file: "erd-phpmyadmin.svg" },
    },
    {
      id: "import",
      tab: "Open in XAMPP",
      name: "Open it in XAMPP on another laptop",
      caption: "Open it in XAMPP on another laptop",
      detail: "Two imports in phpMyAdmin",
      body: {
        kind: "html",
        html: `<h2>Open it in XAMPP on another laptop</h2>
<p class="sub">Download the zip, unzip it, then import its two SQL files in order.</p>
<div class="dl">${dlButtons("get")}</div>
<p id="dlstatus" aria-live="polite"></p>
<p>No download button? Get the same zip from the site:<br><a href="${ZIP_URL}" target="_blank" rel="noopener"><code>${ZIP_URL}</code></a></p>
<ol>
  <li>Open the XAMPP Control Panel and click <b>Start</b> beside Apache and MySQL.</li>
  <li>In a browser, go to <code>http://localhost/phpmyadmin</code>.</li>
  <li>Click <b>Import</b>, choose <code>1_MCPS_XAMPP_SCHEMA.sql</code>, and click <b>Import</b>. This creates the <code>mcps_consulting</code> database; an old copy of it is replaced, other databases are not touched.</li>
  <li>Click <b>Import</b> again, choose <code>2_MCPS_XAMPP_DESIGNER.sql</code>, and click <b>Import</b>.</li>
  <li>Click <code>mcps_consulting</code> on the left, then <b>Designer</b> (it may be under More). The tables open arranged like the ERD tab.</li>
</ol>
<p class="sub" style="margin-top:1em">If Designer piles the tables in one corner, import the second file again and reload. The tables and keys are right either way, and the picture and the PDF are the same ERD.</p>`,
      },
    },
  ],
  script: `
(async () => {
  const buttons = [...document.querySelectorAll("[data-download]")];
  const zipBytes = () => {
    const bin = atob(document.getElementById("zip-b64").textContent.trim());
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return new Blob([out]);
  };
  const status = document.getElementById("dlstatus");
  let dl = null;
  try { dl = window.claude && window.claude.use ? await window.claude.use("downloads") : null; } catch (e) { dl = null; }
  if (!dl) return;
  buttons.forEach((b) => {
    b.hidden = false;
    b.addEventListener("click", async () => {
      const file = b.dataset.download;
      buttons.forEach((x) => { x.disabled = true; });
      if (status) status.textContent = "Preparing " + file + "…";
      try {
        let data;
        if (file === "${ZIP}") data = zipBytes();
        else {
          const res = await fetch(file);
          if (!res.ok) throw { code: "unavailable" };
          data = await res.blob();
        }
        await dl.save({ filename: file, data });
        if (status) status.textContent = "Saved " + file + ".";
      } catch (e) {
        const code = e && e.code;
        if (status) status.textContent =
          code === "declined" ? "Not saved." :
          code === "rate_limited" ? "A save is already open. Try again in a moment." :
          "This view could not save " + file + ". Get it from Wesly instead.";
      } finally {
        buttons.forEach((x) => { x.disabled = false; });
      }
    });
  });
})();`,
});
fs.writeFileSync(
  path.join(dir, "erd-viewer.html"),
  erd + `\n<script type="text/plain" id="zip-b64">${zipB64}</script>\n`,
);
/* ─── The ERD of the live database, as Supabase holds it ─────────── */

/* Drawn by erd-supabase.ts from the snapshot supabase-snapshot.ts reads,
   so the counts here are the drawing's own. */
type SbSnapshot = { takenAt: string; tables: { name: string; columns: { fk?: { table: string } }[] }[]; views: string[] };
const sb: SbSnapshot = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "scripts", "diagrams", "supabase-schema.json"), "utf8"),
);
const sbFks = sb.tables.flatMap((t) => t.columns.filter((c) => c.fk));
const sbAuth = sbFks.filter((c) => c.fk!.table === "auth.users").length;
const sbRead = new Date(sb.takenAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Manila" });

const sbErd = page({
  set: "supabase-erd",
  title: "MCPS Supabase ERD",
  kicker: "MCPS Consulting · Live database",
  heading: "ERD for Supabase",
  slides: [
    {
      id: "erd",
      tab: "ERD",
      name: "ERD of the live Supabase database",
      caption: "The database the website runs on",
      detail: `${sb.tables.length + 1} tables · ${sbFks.length} relationships · read ${sbRead}`,
      body: { kind: "svg", file: "erd-supabase.svg" },
    },
    {
      id: "about",
      tab: "About",
      name: "What this sheet shows",
      caption: "What this sheet shows",
      detail: "Where it comes from, and the three kinds of table on it",
      body: {
        kind: "html",
        html: `<h2>What this sheet shows</h2>
<p class="sub">Every table, column, type and foreign key in the Supabase project the live website uses, read on ${esc(sbRead)}.</p>
<dl>
<dt>Six columns</dt><dd>The heading over each column says what its tables are for. ${sb.tables.length} of the tables are in the public schema, and the last is auth.users.</dd>
<dt>auth.users (heavy border)</dt><dd>Supabase's own sign-in table: it holds each account's email and password. ${sbAuth} columns in other tables point at it, profiles.id among them — a profile shares its account's id.</dd>
<dt>Old tables (dashed)</dt><dd>leads, projects, contracts, documents and course_materials are still in the database, but the system no longer reads or writes them.</dd>
<dt>Not drawn</dt><dd>${sb.views.length ? `${esc(sb.views.join(", "))}, a view: it totals the payments by month and stores nothing of its own.` : "Nothing."}</dd>
<dt>The ERD in the paper</dt><dd>The ERD for XAMPP (MySQL) is a separate sheet with its own viewer. This one is what is running now.</dd>
</dl>`,
      },
    },
  ],
});

/* ─── The team's ERD, drawn from its schema in Supabase ───────────── */

/* erd-team.ts draws it from team-erd-schema.json, which is the design the
   team presents and what migration 022 built in Supabase. */
const team: {
  schema: string;
  tables: { name: string; columns: { name: string; paper?: string; values?: string[]; fk?: unknown }[] }[];
} = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "scripts", "diagrams", "team-erd-schema.json"), "utf8"),
);
const teamFks = team.tables.reduce((n, t) => n + t.columns.filter((c) => c.fk).length, 0);

/* The ERD against the paper's DFD and the sequence diagrams (erd-trace.ts). */
const tr = trace();
if (tr.problems.length) throw new Error("erd-trace: " + tr.problems.join("; "));
const matching = tr.procs.filter((p) => !p.seqOnly.length && !p.dfdOnly.length).length;
const tname = (t: string) => `<code>${esc(t)}</code>`;
const matchHtml = `<h2>The ERD against the DFD and the sequence diagrams</h2>
<p class="sub">Checked on 9 December 2026 from the three drawings' own sources: the ERD's ${tr.tableCount} tables, the paper's level-1 DFD (its 8 data stores, numbered as drawn) and every message the sequence diagrams send to : Database. ${matching} of ${tr.procs.length} processes match exactly; the rest are listed at the end with what to say and what to add.</p>

<h3>How they connect</h3>
<dl>
<dt>DFD → ERD</dt><dd>Each data store in the DFD is a group of ERD tables. Every one of the ${tr.tableCount} tables is in exactly one store.</dd>
<dt>Sequence → ERD</dt><dd>Each message to : Database reads or writes some of those tables. A read is a flow from the store to the process; a write is a flow from the process to the store.</dd>
<dt>Example</dt><dd>Register: the DFD's 1.0 reads “Registered Emails” from User Records and writes “New Account”; MP-01 sends readStoredUserRecords(email) and createCustomerAccount(). All three are ${tname("tbl_user")}.</dd>
</dl>

<h3>1. The data stores and their tables</h3>
<table class="trace">
<thead><tr><th>Data store (DFD)</th><th>Tables (ERD)</th></tr></thead>
<tbody>${tr.stores.map((st) => `<tr><td><b>${esc(st.shown)}</b> ${esc(st.name)}</td><td>${st.tables.map(tname).join(", ")}</td></tr>`).join("")}</tbody>
</table>

<h3>2. Each process, three ways</h3>
<table class="trace">
<thead><tr><th>Process</th><th>DFD flows to data stores</th><th>Sequence messages to : Database → tables</th><th>Result</th></tr></thead>
<tbody>${tr.procs
  .map((p) => {
    const ok = !p.seqOnly.length && !p.dfdOnly.length;
    return `<tr><td><b>${esc(p.num)}</b> ${esc(p.name)}<br><span class="mono">${esc(p.mp)}</span></td>
<td>${p.dfd.map((f) => `${f.dir === "in" ? "reads" : "writes"} “${esc(f.label)}” (${esc(f.store)})`).join("<br>")}</td>
<td>${p.messages.map((m) => `${esc(m.text)} → ${[...new Set([...m.r, ...m.w])].map(tname).join(", ")}`).join("<br>")}</td>
<td class="${ok ? "ok" : "diff"}">${ok ? "✓ Matches" : [...p.seqOnly.map((x) => `Sequence only: ${esc(x)}`), ...p.dfdOnly.map((x) => `DFD only: ${esc(x)}`)].join("<br>")}</td></tr>`;
  })
  .join("")}</tbody>
</table>

<h3>3. What differs, what to say, what to add</h3>
<dl>${tr.procs
  .filter((p) => p.seqOnly.length || p.dfdOnly.length)
  .map((p) => `<dt>${esc(p.num)} ${esc(p.name)}</dt><dd>${esc(EXPLAIN[p.num].why)}<br><b>Add:</b> ${esc(EXPLAIN[p.num].add)}</dd>`)
  .join("")}${tr.unused.map((t) => `<dt>${esc(t)}</dt><dd>${esc(UNUSED_EXPLAIN[t].why)}<br><b>Add:</b> ${esc(UNUSED_EXPLAIN[t].add)}</dd>`).join("")}</dl>
<p class="sub" style="margin-top:1.2em">None of these is a missing table: every difference is a flow or a message one drawing shows and the other leaves out. The ERD itself already has everything the DFD and the sequence diagrams use.</p>`;

const teamErd = page({
  set: "team-erd",
  css: `
  #match .card { width:min(100%, 1480px); }
  .card h3 { margin:1.4em 0 .5em; font-size:1.08em; }
  .card code { font-family:var(--mono); font-size:.86em; }
  table.trace { width:100%; border-collapse:collapse; font-size:.86em; line-height:1.4; }
  table.trace th, table.trace td { text-align:left; vertical-align:top; padding:.45em .6em; border:1px solid var(--line); }
  table.trace th { background:var(--stage); font-weight:600; }
  table.trace td.ok { color:#15803d; font-weight:600; white-space:nowrap; }
  table.trace td.diff { color:#c2410c; }
  @media (max-width: 900px) { table.trace { font-size:.78em; } }`,
  title: "MCPS Team ERD",
  kicker: "MCPS Consulting · Chapter 4",
  heading: "ERD (mcps_consulting)",
  slides: [
    {
      id: "erd-before",
      tab: "ERD before (28 tables)",
      name: "The ERD before the update of 9 December 2026",
      caption: "The team's ERD as it was on 15 October 2026",
      detail: "28 tables · 41 relationships · no line crosses a table or another line's path",
      body: { kind: "svg", file: "erd-team-v11.svg" },
    },
    {
      id: "erd",
      tab: "Updated ERD (30 tables)",
      name: "The updated ERD of the mcps_consulting schema",
      caption: "The team's ERD brought up to the system, 9 December 2026",
      detail: `${team.tables.length} tables · ${teamFks} relationships · no line crosses a table or another line's path`,
      body: { kind: "svg", file: "erd-team.svg" },
    },
    {
      id: "supabase",
      tab: "As in Supabase",
      name: "Entity Relationship Diagram: mcps_consulting (Supabase)",
      caption: "Entity Relationship Diagram: mcps_consulting (Supabase)",
      detail: "Arranged as the Schema Visualizer arranges it, with more room · Supabase's type names (int4, varchar, enum) · 29 px text",
      body: { kind: "svg", file: "erd-team-supabase.svg" },
    },
    {
      id: "match",
      tab: "Matches DFD & Sequence",
      name: "How the ERD matches the DFD and the sequence diagrams",
      caption: "The ERD against the DFD and the sequence diagrams",
      detail: `${matching} of ${tr.procs.length} processes match exactly; each difference with what to say and what to add`,
      body: { kind: "html", html: matchHtml },
    },
    {
      id: "about",
      tab: "About",
      name: "About this drawing",
      caption: "About this drawing",
      detail: "Where it comes from, and why it is drawn rather than screenshotted",
      body: {
        kind: "html",
        html: `<h2>About this drawing</h2>
<p class="sub">The same ${team.tables.length} tables, columns and ${teamFks} relationships as the ${esc(team.schema)} schema in Supabase, which Database → Schema Visualizer also shows.</p>
<dl>
<dt>Why not a screenshot of Supabase?</dt><dd>Supabase draws every line itself: it bends each one halfway between its two tables, joins all the lines to one key into a single line, and draws tbl_meeting's link to itself behind the table. So its view always has lines on lines. This drawing gives every line its own lane, and it is only published when none crosses a table or another line's path.</dd>
<dt>Reading it</dt><dd>PK is a primary key and FK a foreign key. The crow's foot is on the table that holds the foreign key (many); the bar is on the table it points at (one).</dd>
<dt>Data types</dt><dd>Written as the team's design declares them — INT(15), VARCHAR(60), DECIMAL(10,2) for money, DATETIME, TINYINT(1), ENUM — with each ENUM's values on the ENUM Values tab. Supabase's own Schema Visualizer names the same types its PostgreSQL way: int4 for INT, varchar without its length, numeric for DECIMAL, and every ENUM simply as enum. Database → Enumerated Types lists each one with its values; its comment names the column it belongs to.</dd>
<dt>For the paper</dt><dd>The updated ERD is Downloads\\MCPS_ERD_Team_HD.png the ERD before is Downloads\\MCPS_ERD_Team_HD_before.png and the Supabase version is Downloads\\MCPS_ERD_Supabase_HD.png, each about 8,000 pixels wide, so they stay sharp on a landscape page; or screenshot this page.</dd>
<dt>Text size</dt><dd>Since 9 December 2026 the names and types are 24 px on a sheet about 3,200 px wide, 1.7 times the old size, with the lines in narrower lanes and the legend in the title row. With the whole sheet in view the text reads about 1.4 times larger than before; on a landscape page it is about 4.8 pt.</dd>
</dl>`,
      },
    },
    {
      id: "enums",
      tab: "ENUM Values",
      name: "The values each ENUM allows",
      caption: "ENUM values",
      detail: "Every status, role, method and type the design fixes to a list, as the system uses them",
      body: {
        kind: "html",
        html: `<h2>ENUM values</h2>
<p class="sub">Every column the design fixes to a list of values. The statuses are the ones the system uses (checked 15 October 2026).</p>
<dl>${team.tables
          .flatMap((t) => t.columns.filter((c) => c.values).map((c) => ({ t: t.name, c })))
          .map(({ t, c }) => `<dt>${esc(t)}.${esc(c.name)}</dt><dd>ENUM(${(c.values ?? []).map((v) => `'${esc(v)}'`).join(", ")})</dd>`)
          .join("")}</dl>`,
      },
    },
    {
      id: "changes",
      tab: "What Changed",
      name: "What changed",
      caption: "What changed",
      detail: "9 December 2026 first, then the October changes",
      body: {
        kind: "html",
        html: `<h2>What changed on 9 December 2026</h2>
<p class="sub">From the ERD before (28 tables, 41 relationships) to the updated ERD (30 tables, 44 relationships). Each change is something the system already stores; the ERD was behind it. Nothing was removed, so every table and line from before is still there.</p>
<dl>
<dt>tbl_courserating (new table)</dt><dd>A learner's rating of a course they finished: rate_score (1 to 5 stars), rate_recommend (yes, maybe or no), rate_comment and rate_createdat. It links to tbl_user (who rated) and tbl_course (which course), two new relationships. One learner rates a course once; rating again replaces the old rating, so user_id and course_id together are unique. The Consultant reads these on the course page.</dd>
<dt>tbl_paymentchannel (new table)</dt><dd>The GCash and Maya accounts customers can pay to, which the Accountant manages on the Payment methods page: chan_kind (GCash or Maya), chan_label, chan_accountname, chan_accountnumber, chan_qrimage and chan_isenabled (shown to customers or not). It links to tbl_user, the Accountant who set it up, one new relationship.</dd>
<dt>tbl_enrollment.enroll_completedat (new column)</dt><dd>When the learner finished the course: set when the last lesson is marked done, cleared if a lesson is unmarked. The e-certificate prints it as the completion date and time.</dd>
<dt>tbl_event.event_pubmat (new column)</dt><dd>The pubmat image the Consultant uploads when posting an event, shown on the event's page.</dd>
<dt>tbl_payment.pay_referencenumber (longer)</dt><dd>VARCHAR(16) to VARCHAR(40). The same column holds a GCash or Maya reference, a Xendit payment ID (24 characters) for online payments, or the official receipt number the system gives a cash or bank payment (OR-2026-0001).</dd>
<dt>Where the new tables sit</dt><dd>tbl_courserating is at the foot of the course column, under tbl_sectionoption, near tbl_course. tbl_paymentchannel is at the foot of the billing column, under tbl_payment. The other 28 tables stay where they were, so the drawing reads the same as before.</dd>
<dt>In Supabase</dt><dd>Run Downloads\\MCPS_ERD_UPDATE_2026-12-09.sql in the SQL editor, then Downloads\\MCPS_ERD_LAYOUT.sql for the arrangement. It only rebuilds the separate mcps_consulting schema; the website's own tables are not touched.</dd>
</dl>
<h2>What changed in October 2026</h2>
<p class="sub">Against the 24-table design, for the client's reviews of 3, 4 and 7 October 2026. Migration 028 rebuilds the schema in Supabase to match.</p>
<dl>
<dt>tbl_user</dt><dd>user_country and user_company, which registration asks for; user_status can be deleted as well as deactivated, with user_deactivatedat and user_deletedat, and since 13 October blocked (a customer the consultant blocked). user_role reads consultant where it read admin.</dd>
<dt>tbl_projectparticipant (new)</dt><dd>The project's team roster: each employee's name and email, and their account once they sign up (user_id).</dd>
<dt>tbl_projectcourse (new)</dt><dd>The courses connected to a project. Everyone on its roster can take them.</dd>
<dt>tbl_lessonprogress (new)</dt><dd>Each lesson a learner has marked done, against their enrollment. enroll_progress in tbl_enrollment is the percentage the consultant reads in the roster.</dd>
<dt>tbl_course</dt><dd>No course_price and no course_type (free or premium): courses are not sold. course_delivery (13 October): async, open any time, or sync, opened with a held session's code.</dd>
<dt>tbl_enrollment</dt><dd>enroll_progress in place of enroll_accessgranted: access comes through the project.</dd>
<dt>tbl_payment</dt><dd>No enroll_id: payments settle invoices only. pay_paymentmethod is an ENUM of GCash, Maya, Bank Transfer and Cash, the ways the system records a payment.</dd>
<dt>tbl_inquiry</dt><dd>inq_conversation (15 October): the Clairéa chat an escalated inquiry carries. inq_reason lists the contact form's reasons, Media or Press included, and inq_status is unread or read, as the consultant marks it.</dd>
<dt>tbl_project</dt><dd>proj_status is draft, active or archived, as projects are in the system.</dd>
<dt>No TEXT columns</dt><dd>Long text is VARCHAR too (15 October): mee_minutes, sect_body and inq_conversation VARCHAR(10000) like nl_body, mee_summary VARCHAR(5000), app_description VARCHAR(1000).</dd>
</dl>`,
      },
    },
  ],
});

fs.writeFileSync(path.join(dir, "sequence-viewer.html"), seq);
fs.writeFileSync(path.join(dir, "activity-viewer.html"), act);
fs.writeFileSync(path.join(dir, "usecase-viewer.html"), uc);
fs.writeFileSync(path.join(dir, "deployment-viewer.html"), dep);
fs.writeFileSync(path.join(dir, "erd-supabase-viewer.html"), sbErd);
fs.writeFileSync(path.join(dir, "erd-team-viewer.html"), teamErd);

/* ─── The whole-system swimlane ──────────────────────────────────────── */

const laneName = (id: string) => LANES.find((l) => l.id === id)?.name ?? id;
const swimActions = SYSTEM_ACTIVITY.nodes.filter((n) => n.kind === "action");
const swimObjects = SYSTEM_ACTIVITY.nodes.filter((n) => n.kind === "object");
const swim = page({
  set: "swimlane",
  /* 70 activities: whole on a laptop the type is 3px, so it opens at
     reading size and Fit shows the whole sheet. Keep in step with the
     team sheet's size in system-render.ts. */
  readable: 17,
  title: "MCPS Swimlane Diagram",
  kicker: "MCPS Consulting · Chapter 4",
  heading: "Swimlane Diagram",
  key: "<b>&#9644;</b> fork or join &middot; <b>&#9645;</b> what is handed across &middot; [guard] the condition on a branch",
  slides: [
    {
      id: "diagram",
      tab: "Diagram",
      name: "Swimlane Diagram",
      caption: "MCPS Consulting Web System",
      detail: `${LANES.length} partitions · ${swimActions.length} activities · ${swimObjects.length} handed across`,
      body: { kind: "svg", file: "activity-system.svg" },
    },
    {
      id: "read",
      tab: "How to Read",
      name: "How to read the swimlane",
      caption: "How to read it",
      detail: "Each partition in plain words",
      body: {
        kind: "html",
        html: `<h2>How to read it</h2>
<p class="sub">Each partition is one role. Read a partition from its black dot down. A line that crosses into another partition is a handoff: the next step is done by someone else. The System partition holds only what the web system does by itself, with nobody clicking.</p>
<dl>
<dt>Customer</dt><dd>Opens the web system. A new customer registers, the System sends the account confirmation, and the customer confirms the email address before logging in. After Log In there are three branches at once.
<br><b>Browse Services Content</b> opens five more:
<br>· <b>Submit Feedback</b>.
<br>· <b>Enroll Course</b>. An asynchronous course opens at once. A synchronous one opens with the session code the Consultant issued, and the System records the attendance. When all lessons are done, the System generates the e-certificate.
<br>· <b>Book an Appointment</b>. The Consultant's decision comes back, with the meeting link if approved, and the customer reads it on View Appointment Status.
<br>· <b>Manage Profile</b>. Update the password or delete the account.
<br>· <b>Register Event</b>. The Consultant emails the meeting link.
<br><b>Utilize AI Assistance and Send Inquiry</b>: Clairéa answers from the published content. If it cannot, the customer sends an inquiry and the Consultant replies by email.
<br><b>View Project Document</b>: the project's progress and the invoice arrive here. The customer pays, and the System records the payment and generates the receipt.</dd>
<dt>Consultant</dt><dd>Logs in, then has five branches.
<br><b>Manage Inquiry</b>: view and reply by email.
<br><b>Manage Services Content</b>: publish, or edit and delete. For an event, view the registrants and email them the meeting link.
<br><b>Manage Appointment</b>: block a date, or review a request and reject or approve it.
<br><b>Manage Project Progress</b>: add the project, attach the contract (it goes to the Accountant), add the client's employees to the roster, connect the courses, and set the meeting plan and schedule. Each session then has three parallel parts. Attendance: a held session gets a course code for the customer, a missed one is rescheduled. Minutes or no-show report. Shared documents. Then Update Project Progress, which the customer sees.
<br><b>Manage User Account</b>: block or unblock a customer, or add, edit or deactivate a staff account.</dd>
<dt>Accountant</dt><dd>Logs in, then has two branches.
<br><b>Generate Sales Report</b>: select the period, the System compiles the sales, export the report.
<br><b>Manage Invoice and Payment</b>: once the project document is shared, encode the invoice, set a payment plan if it is paid by installments, and issue the invoice to the customer. When the System records the customer's payment, view it in the payment list.</dd>
<dt>System</dt><dd>Send Account Confirmation, Compile Sales, Record Session Attendance, Generate E-Certificate, Record Customer Payment, Generate Receipt.</dd>
<dt>Symbols</dt><dd>Black dot = start. Rounded box = activity. Diamond = decision or merge, with [the condition] on each branch. Thick bar = the branches after it run at the same time (fork) or all finish (join). Square box = something handed across, such as : Meeting Link [issued]. Circle with an X = that branch ends.</dd>
</dl>`,
      },
    },
    {
      id: "added",
      tab: "What Changed",
      name: "What changed from the team's swimlane",
      caption: "What changed",
      detail: "Generalized 8 December 2026",
      body: {
        kind: "html",
        html: `<h2>What changed</h2>
<p class="sub">The team's swimlane of 15 October 2026, generalized on 8 December 2026: fewer boxes, the system's own steps in a System partition at the end, and the lines put in order. The partitions, the flows between people, and the team's names and terms are kept. Every name is still a DFD process, an activity diagram step or the team's own wording, and every level-1 process still has a box (see Processes).</p>
<dl>
<dt>Moved to System</dt><dd>Each of these is done by the web system, not by the person whose partition it was in. The activity diagrams already show them as System steps.
<br>· <b>Record Session Attendance</b> (was Customer). Typing the right code records the attendance (MP-06).
<br>· <b>Compile Sales</b> (was Accountant). The system adds up the sales for the period (MP-13 calls it Compile Data).
<br>· <b>Generate Receipt</b> (was Accountant). The system makes the receipt (MP-07, MP-12).
<br>· <b>Record Customer Payment</b> replaces : Customer Payment [recorded]. The system records the payment, from Xendit or from the reference number (MP-07).
<br>· <b>Send Account Confirmation</b> and <b>Generate E-Certificate</b>, as in version 5.</dd>
<dt>Taken out</dt><dd>Details that sit inside a step that stays, and branches the system does not have:
<br>· Select Discussion Topics: part of Request Booking.
<br>· Start Course: part of Take Lesson.
<br>· Download E-Certificate: done from View E-Certificate.
<br>· Mark Inquiry as Read: opening an inquiry marks it read.
<br>· View Bookings for Selected Date, Pick Preferred Time and Select Rejection Reason: all part of Reject or Approve Appointment.
<br>· Send Meeting Link by Email on an appointment, with its : Meeting Link: the system does not email it. The link goes with the approval, and the customer sees it on View Appointment Status. Send Meeting Link by Email stays for events, where the Consultant does email it.
<br>· Read Contract Details: the system reads the contract when it is attached.
<br>· Set Synchronous Course for Session: part of Issue Course Code.
<br>· Summarize Minutes with Recommendations: needs the live AI, which is switched off.
<br>· Set Course as Asynchronous or Synchronous: chosen while making the course, inside Manage Services Content.
<br>· Save to User Records: the system saves it.
<br>· Show No Records for Period: the period list only offers years that have sales.</dd>
<dt>Changed</dt><dd>Issue Invoice now ends the Accountant's invoice branch. View Payment List follows Record Customer Payment in the System, which is where the payment arrives from. Manage Services Content branches straight to Publish Content or Edit or Delete Content again, as the team drew it.</dd>
<dt>Lines</dt><dd>Steps were moved to other rows so each handoff runs when the partitions it passes are quiet. 6 lines cross, down from 11. The ones left are the project's progress and the issued invoice, which reach View Project Document while a course is still running, and Register Event passing the inquiry column.</dd>
${(() => {
          const items = LANES.map((l) => {
            const xs = SYSTEM_ACTIVITY.nodes
              .filter((n) => n.lane === l.id && n.added && (n.kind === "action" || n.kind === "object"))
              .map((n) => (n.kind === "object" ? `: ${n.text} [${n.state}]` : n.text ?? ""));
            return xs.length ? `${esc(l.name)}: ${xs.map(esc).join(" · ")}` : "";
          }).filter(Boolean);
          return `<dt>Added since 15 October</dt><dd>${items.join("<br>")}</dd>`;
        })()}
<dt>Kept as the team wrote it</dt><dd>Request Booking, Send Inquiry, View Invoice, Publish Content, Edit or Delete Content, Reject or Approve Appointment, Record Session Minutes/No-Show Report, Add, Edit and Deactivate User Account, Compile Sales and Export Sales Report are the team's names. The activity diagrams name some of these steps differently.</dd>
</dl>`,
      },
    },
    {
      id: "processes",
      tab: "Processes",
      name: "Where each process is on the swimlane",
      caption: "Where each process is",
      detail: "Every level-1 process has a box",
      body: {
        kind: "html",
        html: `<h2>Where each process is</h2>
<p class="sub">Every level-1 process of the DFD, and the box that stands for it on the swimlane, with its partition.</p>
<dl>${coverageTable()
          .map((r) => `<dt>${esc(r.num)} ${esc(r.name)}</dt><dd>${esc(r.boxes.join(", ") || "—")}</dd>`)
          .join("")}</dl>`,
      },
    },
    {
      id: "handoffs",
      tab: "Handoffs",
      name: "What crosses between partitions",
      caption: "What crosses between partitions",
      detail: "The arrows between lanes",
      body: {
        kind: "html",
        html: `<h2>What crosses between partitions</h2>
<p class="sub">Each arrow from one lane into another, read off the diagram.</p>
<ul>${SYSTEM_ACTIVITY.edges
          .filter((ed) => {
            const f = SYSTEM_ACTIVITY.nodes.find((n) => n.id === ed.from);
            const t = SYSTEM_ACTIVITY.nodes.find((n) => n.id === ed.to);
            return f && t && f.lane !== t.lane;
          })
          .map((ed) => {
            const f = SYSTEM_ACTIVITY.nodes.find((n) => n.id === ed.from)!;
            const t = SYSTEM_ACTIVITY.nodes.find((n) => n.id === ed.to)!;
            const label = (n: typeof f) => (n.kind === "object" ? `: ${n.text}` : n.text ?? "");
            return `<li>${esc(laneName(f.lane))} · ${esc(label(f))} → ${esc(laneName(t.lane))} · ${esc(label(t))}</li>`;
          })
          .join("")}</ul>`,
      },
    },
  ] satisfies Slide[],
});
fs.writeFileSync(path.join(dir, "swimlane-viewer.html"), swim);
console.log(
  `sequence-viewer.html      ${Math.round(seq.length / 1024)} KB   ${SEQUENCE_SHEETS.length} sheets\n` +
    `deployment-viewer.html    ${Math.round(dep.length / 1024)} KB   diagram + 3 slides\n` +
    `erd-supabase-viewer.html  ${Math.round(sbErd.length / 1024)} KB   ${sb.tables.length + 1} tables`,
);
