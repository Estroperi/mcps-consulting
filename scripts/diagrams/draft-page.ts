/**
 * Build the review page for the team's own swimlane draft.
 *
 *   npx tsx scripts/diagrams/draft-page.ts
 *
 * Run draft-render.ts first — the SVG is spliced in from public/diagrams
 * rather than pasted, so the page cannot drift from the model.
 *
 * The team asked two things: what is missing or wrong in their draft,
 * and a cleaned-up version in the same format with lines that do not run
 * together. The page answers in that order of use — the corrected sheet
 * first, because that is what goes in the paper, then every finding with
 * what the draft had and what replaced it.
 */

import fs from "node:fs";
import path from "node:path";
import { DRAFT, REVIEW, KEPT, type Finding } from "./draft";
import { OFF_DFD } from "./draft-render";

const dir = path.join(process.cwd(), "public", "diagrams");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const svg = fs
  .readFileSync(path.join(dir, "activity-draft.svg"), "utf8")
  .replace(/^<\?xml[^>]*\?>/, "");
const svgW = Number(/<svg[^>]*\bwidth="(\d+(?:\.\d+)?)"/.exec(svg)?.[1] ?? 0);
/* At its own size and scrolling sideways. Squeezed into the column the
   type would come out at a third of its size. */
const sheet = svg.replace(/<svg /, `<svg style="width:${Math.round(svgW)}px;height:auto;max-width:none;display:block" `);

const { nodes, edges, lanes } = DRAFT;
const byId = new Map(nodes.map((n) => [n.id, n]));
const laneName = (id: string) => lanes.find((l) => l.id === id)!.name;
const label = (id: string) => {
  const n = byId.get(id)!;
  return n.kind === "object" ? `: ${n.text} [${n.state}]` : n.text ?? id;
};

const handoffs = edges
  .map((e) => ({ f: byId.get(e.from)!, t: byId.get(e.to)! }))
  .filter((x) => x.f.lane !== x.t.lane);

const GROUPS: { kind: Finding["kind"]; title: string; lede: string }[] = [
  {
    kind: "missing",
    title: "Missing",
    lede: "Steps and connections the level-2 sheets have and the draft does not. These are the ones a panel will find first, because each leaves something happening for no reason.",
  },
  {
    kind: "wrong",
    title: "Connected wrongly",
    lede: "Things that are on the draft but joined to the wrong place, in the wrong order, or in two lanes at once.",
  },
  {
    kind: "notation",
    title: "UML notation",
    lede: "The symbols themselves. Small to fix and easy to be asked about.",
  },
  {
    kind: "name",
    title: "Names",
    lede: "Boxes whose wording drifted from the data flow diagrams. A panel checks a swimlane against the DFD by reading the names across.",
  },
];

const count = (k: Finding["kind"]) => REVIEW.filter((r) => r.kind === k).length;

const html = `<title>Swimlane Draft Review</title>
<style>
  :root {
    --paper:#faf8f6; --card:#ffffff; --ink:#1c1614; --ink-soft:#4d4440;
    --ink-faint:#7d716c; --rule:#e6dfda; --accent:#6d1f2c; --accent-soft:#f4eaeb;
    --ok:#2f5e45; --ok-soft:#e8f1ec;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --paper:#15110f; --card:#1d1816; --ink:#f1ebe6; --ink-soft:#c5b9b2;
      --ink-faint:#8f837d; --rule:#342b27; --accent:#e2a0ab; --accent-soft:#2c1c1f;
      --ok:#8fc9a8; --ok-soft:#18251e;
    }
  }
  :root[data-theme="dark"] {
    --paper:#15110f; --card:#1d1816; --ink:#f1ebe6; --ink-soft:#c5b9b2;
    --ink-faint:#8f837d; --rule:#342b27; --accent:#e2a0ab; --accent-soft:#2c1c1f;
    --ok:#8fc9a8; --ok-soft:#18251e;
  }
  * { box-sizing:border-box; }
  body {
    margin:0; background:var(--paper); color:var(--ink);
    font:15px/1.62 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    padding-inline:20px; padding-block:0;
  }
  .wrap { max-width:1080px; margin:0 auto; }
  header { padding-block:52px 30px; border-bottom:2px solid var(--ink); }
  .kicker { font-size:.7rem; letter-spacing:.16em; text-transform:uppercase; color:var(--accent); font-weight:700; }
  h1 { font-size:clamp(1.7rem,4.2vw,2.4rem); line-height:1.14; margin:.3em 0 .3em; letter-spacing:-.018em; text-wrap:balance; }
  header p { color:var(--ink-soft); margin:0; max-width:64ch; }
  .tally { display:flex; flex-wrap:wrap; gap:8px; margin-top:18px; }
  .tally span { font-size:.8rem; border:1px solid var(--rule); background:var(--card); border-radius:999px; padding:4px 12px; color:var(--ink-soft); font-variant-numeric:tabular-nums; }
  .tally b { color:var(--ink); }
  section { padding-block:38px; border-bottom:1px solid var(--rule); }
  h2 { font-size:1.3rem; margin:0 0 .35em; letter-spacing:-.01em; text-wrap:balance; }
  h3 { font-size:.76rem; letter-spacing:.12em; text-transform:uppercase; color:var(--ink-faint); margin:28px 0 8px; }
  .lede { color:var(--ink-soft); margin:0 0 16px; max-width:68ch; }
  .plate { background:#fff; border:1px solid var(--rule); border-radius:8px; padding:10px; overflow-x:auto; }
  .hint { font-size:.78rem; color:var(--ink-faint); margin:8px 0 0; }
  .kept { list-style:none; margin:0; padding:0; display:grid; gap:6px; }
  .kept li { position:relative; padding-left:24px; color:var(--ink-soft); max-width:70ch; }
  .kept li::before { content:"✓"; position:absolute; left:0; top:0; color:var(--ok); font-weight:700; }
  .plain { list-style:none; margin:0; padding:0; display:flex; flex-wrap:wrap; gap:8px; }
  .plain li { border:1px solid var(--rule); background:var(--card); border-radius:6px; padding:4px 10px; color:var(--ink-soft); }
  .scroller { overflow-x:auto; border:1px solid var(--rule); border-radius:8px; background:var(--card); }
  table { border-collapse:collapse; width:100%; font-size:.84rem; }
  table.wide { min-width:680px; }
  th { text-align:left; font-size:.66rem; letter-spacing:.1em; text-transform:uppercase; color:var(--ink-faint); padding:10px 13px; border-bottom:1px solid var(--rule); font-weight:700; }
  td { padding:10px 13px; border-bottom:1px solid var(--rule); vertical-align:top; }
  tr:last-child td { border-bottom:0; }
  td.where { font-weight:600; width:22%; }
  td.was { color:var(--ink-faint); width:33%; }
  td.now { color:var(--ink-soft); }
  .mono { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:.78rem; }
  .key { display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:10px; }
  .key div { display:flex; gap:12px; align-items:flex-start; background:var(--card); border:1px solid var(--rule); border-radius:8px; padding:12px; }
  .key svg { flex:none; }
  .key b { display:block; font-size:.86rem; }
  .key span { font-size:.8rem; color:var(--ink-faint); }
  .note { background:var(--accent-soft); border-left:3px solid var(--accent); padding:12px 15px; margin:16px 0 0; font-size:.9rem; color:var(--ink-soft); border-radius:0 6px 6px 0; max-width:74ch; }
  footer { padding-block:30px 56px; color:var(--ink-faint); font-size:.8rem; }
</style>

<div class="wrap">
  <header>
    <div class="kicker">MCPS Consulting &middot; Chapter 3 &middot; your draft, checked</div>
    <h1>Swimlane draft review</h1>
    <p>
      Your team's simplified swimlane, checked against the level-2 data flow
      sheets and redrawn in the same format. Every line has its own path: the
      build fails if a line crosses a box, runs along another line, or sits on
      a lane border.
    </p>
    <div class="tally">
      <span><b>${count("missing")}</b> missing</span>
      <span><b>${count("wrong")}</b> connected wrongly</span>
      <span><b>${count("notation")}</b> notation</span>
      <span><b>${count("name")}</b> names</span>
      <span><b>${KEPT.length}</b> kept as drawn</span>
    </div>
  </header>

  <section>
    <h2>The corrected swimlane</h2>
    <p class="lede">
      Same three partitions, same structure: sign in and fork per lane, the
      services page opening onto courses, feedback, booking and events, a short
      spine per process with its decisions inline, and every branch ending on
      its own.
    </p>
    <div class="plate">${sheet}</div>
    <p class="hint">Scroll sideways inside the frame. It is drawn at full size so the text stays readable.</p>
  </section>

  <section>
    <h2>What was already right</h2>
    <p class="lede">Kept exactly as your draft had it.</p>
    <ul class="kept">
      ${KEPT.map((k) => `<li>${esc(k)}</li>`).join("")}
    </ul>
  </section>

  ${GROUPS.map(
    (g) => `
  <section>
    <h2>${esc(g.title)} <span style="color:var(--ink-faint);font-weight:400">(${count(g.kind)})</span></h2>
    <p class="lede">${esc(g.lede)}</p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Where</th><th>In the draft</th><th>Now</th></tr></thead>
        <tbody>
          ${REVIEW.filter((r) => r.kind === g.kind)
            .map(
              (r) => `
          <tr>
            <td class="where">${esc(r.where)}</td>
            <td class="was">${esc(r.draft)}</td>
            <td class="now">${esc(r.fix)}</td>
          </tr>`,
            )
            .join("")}
        </tbody>
      </table>
    </div>
  </section>`,
  ).join("")}

  <section>
    <h2>The symbols</h2>
    <p class="lede">
      Two of these changed from the draft. The shapes still sit where your
      draft put them; only the symbol is different.
    </p>
    <div class="key">
      <div>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="9" fill="#fff" stroke="#000" stroke-width="1.4"/><path d="M 9 9 L 21 21 M 21 9 L 9 21" stroke="#000" stroke-width="1.4"/></svg>
        <p style="margin:0"><b>Flow final</b><span>Ends this branch only. Used at the foot of every branch now.</span></p>
      </div>
      <div>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="10" fill="#fff" stroke="#000" stroke-width="1.4"/><circle cx="15" cy="15" r="6" fill="#000"/></svg>
        <p style="margin:0"><b>Activity final</b><span>Ends everything in the activity. Why it was replaced.</span></p>
      </div>
      <div>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M 15 4 L 26 15 L 15 26 L 4 15 Z" fill="#fff" stroke="#000" stroke-width="1.4"/></svg>
        <p style="margin:0"><b>Decision / merge</b><span>Hollow. Opens a choice, and closes it again.</span></p>
      </div>
      <div>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="2" y="12" width="26" height="6" fill="#000"/></svg>
        <p style="margin:0"><b>Fork</b><span>Everything below it can happen independently.</span></p>
      </div>
      <div>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="3" y="8" width="24" height="14" fill="#fff" stroke="#000" stroke-width="1.4"/></svg>
        <p style="margin:0"><b>Object node</b><span>Something handed over from another lane, with its state.</span></p>
      </div>
      <div>
        <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="3" y="7" width="24" height="16" rx="6" fill="#fff" stroke="#000" stroke-width="1.4"/></svg>
        <p style="margin:0"><b>Action</b><span>A step someone in that lane does.</span></p>
      </div>
    </div>
    <p class="note">
      <b>Why the finals changed.</b> In UML an activity final stops the whole
      activity the moment any branch reaches it. With one at the foot of every
      branch, the draft said a customer who finishes submitting feedback also
      stops their booking and their enrolment. A flow final ends only the
      branch it sits on — which is what the draft meant.
    </p>
  </section>

  <section>
    <h2>Where the work crosses lanes</h2>
    <p class="lede">
      ${handoffs.length} handoffs, read straight off the diagram. Each one runs
      down the page: the step that sends always sits above the step that
      receives.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>From</th><th>Lane</th><th>To</th><th>Lane</th></tr></thead>
        <tbody>
          ${handoffs
            .map(
              (h) => `
          <tr>
            <td>${esc(label(h.f.id))}</td>
            <td class="mono">${esc(laneName(h.f.lane))}</td>
            <td style="font-weight:600">${esc(label(h.t.id))}</td>
            <td class="mono">${esc(laneName(h.t.lane))}</td>
          </tr>`,
            )
            .join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>Names that are not on a DFD sheet</h2>
    <p class="lede">
      Fine on a summary swimlane, and consistent with the activity diagrams —
      but none of these appears word for word on a level-2 sheet, so know
      they are there before the panel reads across.
    </p>
    <ul class="plain">
      ${OFF_DFD.map((n) => `<li class="mono">${esc(n)}</li>`).join("")}
    </ul>
  </section>

  <footer>
    Generated from <span class="mono">scripts/diagrams/draft.ts</span>. The
    diagram is ${nodes.length} nodes and ${edges.length} lines, and the build
    fails if a line crosses a box, runs along another line, sits on a lane
    border, or carries a handoff back up the page.
  </footer>
</div>`;

const out = path.join(dir, "swimlane-draft-review.html");
fs.writeFileSync(out, html);
console.log(`${out}  ${Math.round(html.length / 1024)} KB  ${REVIEW.length} findings, ${handoffs.length} handoffs`);
