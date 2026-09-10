/**
 * Build the shareable review page for the revised DFDs.
 *
 *   npx tsx scripts/diagrams/artifact.ts
 *
 * The SVGs are spliced in from public/diagrams rather than pasted, so the
 * page cannot drift from the model the way a copied diagram would. Run
 * render.ts first.
 */

import fs from "node:fs";
import path from "node:path";
import { PROCESSES, ENTITIES, STORES } from "./model";
import { EVENT_TABLE, BACKLOG, USE_CASES } from "./narrative";

const dir = path.join(process.cwd(), "public", "diagrams");
const read = (f: string) => fs.readFileSync(path.join(dir, f), "utf8");

/** Strip the XML header and pin the SVG to its container's width. */
function inline(svg: string): string {
  return svg
    .replace(/<svg([^>]*)width="(\d+)"([^>]*)height="(\d+)"/, (_m, a, w, b, h) =>
      `<svg${a}${b} style="width:${w}px;height:${h}px;max-width:none"`,
    );
}

const level0 = inline(read("dfd-level0.svg"));
const level1 = inline(read("dfd-level1.svg"));

/* ─── The panel's revisions, and what each one became ────────────────── */

const REVISIONS = [
  {
    asked: "Remove Email Service and Visitor. Customer and Visitor should be one entity — so the entities are Customer, Admin, Accountant.",
    did: "Visitor is folded into Customer: a visitor is a customer who hasn't signed in, and the flows were already the same ones. Email Service is gone from Level 1 entirely — it is a mechanism the system uses, not a party it exchanges data with.",
    note: "Email reappears at Level 2, as notification dispatch inside the processes that send.",
  },
  {
    asked: "Combine Utilize AI Assistance and Send Inquiry.",
    did: "Merged into 4.0. Asking the assistant and escalating to a formal inquiry are one path: the chatbot answers where it can, and where it can't the same thread becomes an inquiry carrying its own transcript.",
    note: "An inquiry can still be sent without touching the assistant — the merge is of the process, not of the customer's options.",
  },
  {
    asked: "Combine View Project Lead and Manage Project Lead, keeping the name Manage Project Lead.",
    did: "Merged into 9.0. The customer's view was never a separate transformation — it is the same project records, read by someone with less authority over them.",
    note: null,
  },
  {
    asked: "Combine Verify Payment and Manage Invoice, named Manage Invoice and Payment.",
    did: "Merged into 14.0. An invoice and the payment that settles it are one ledger, and the accountant works them together.",
    note: null,
  },
  {
    asked: "Add Generate Sales Report for the accountant — and no more read-only “View” processes at the top level.",
    did: "Added as 15.0, reading the payment and invoice stores. It is kept as its own process rather than tucked under Manage Services Content: a report is a transformation of the ledger, not a window onto it, which is the same test that removed View Project Lead.",
    note: "Content is also the wrong home for a financial report — the accountant owns it, and the admin owns content.",
  },
];

const MERGES = [
  { from: ["4.0 Utilize AI Assistance", "9.0 Send Inquiry"], to: "4.0 Utilize AI Assistance and Send Inquiry" },
  { from: ["10.0 View Project Lead", "15.0 Manage Project Lead"], to: "9.0 Manage Project Lead" },
  { from: ["16.0 Verify Payment", "17.0 Manage Invoice"], to: "14.0 Manage Invoice and Payment" },
];

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const flowCount = PROCESSES.reduce(
  (n, p) => n + p.left.length + p.right.length,
  0,
);

const html = `<title>MCPS Data Flow Diagrams</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">

<style>
  /* Light palette first and complete, so the un-stamped default resolves. */
  :root {
    --paper:      #ffffff;
    --ground:     #f6f2ea;
    --surface:    #fffdf9;
    --ink:        #241a12;
    --ink-soft:   #5c4d3c;
    --ink-faint:  #8a7862;
    --rule:       #e2d8c6;
    --rule-soft:  #efe8da;
    --maroon:     #7c1d2e;
    --maroon-lit: #a8324a;
    --gold:       #8a6416;
    --shadow:     0 1px 2px rgba(60,44,26,.05), 0 10px 30px -18px rgba(60,44,26,.28);

    --display: "Newsreader", Georgia, "Times New Roman", serif;
    --body: "IBM Plex Sans", ui-sans-serif, system-ui, sans-serif;
    --mono: "IBM Plex Mono", ui-monospace, "Cascadia Code", monospace;
  }

  /* Media query outside the selector, not nested inside it: CSS nesting
     is well supported now but this file has one job and no reason to
     depend on it. Guarded so an explicit light choice beats a dark OS. */
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --ground:    #14100b;
      --surface:   #1c1710;
      --ink:       #f0e7d7;
      --ink-soft:  #c0ae92;
      --ink-faint: #8e7d64;
      --rule:      #3a2f20;
      --rule-soft: #2a2217;
      --maroon:    #e29aab;
      --maroon-lit:#f0b6c4;
      --gold:      #d7ae5f;
      --shadow:    0 1px 2px rgba(0,0,0,.5), 0 10px 34px -18px rgba(0,0,0,.85);
    }
  }
  :root[data-theme="dark"] {
    --ground:    #14100b;
    --surface:   #1c1710;
    --ink:       #f0e7d7;
    --ink-soft:  #c0ae92;
    --ink-faint: #8e7d64;
    --rule:      #3a2f20;
    --rule-soft: #2a2217;
    --maroon:    #e29aab;
    --maroon-lit:#f0b6c4;
    --gold:      #d7ae5f;
    --shadow:    0 1px 2px rgba(0,0,0,.5), 0 10px 34px -18px rgba(0,0,0,.85);
  }

  * { box-sizing: border-box; }

  body {
    margin: 0;
    background: var(--ground);
    color: var(--ink);
    font-family: var(--body);
    font-size: 15px;
    line-height: 1.62;
    -webkit-font-smoothing: antialiased;
  }

  .wrap { max-width: 74rem; margin: 0 auto; padding: 3rem 1.5rem 5rem; }

  /* ── Masthead ───────────────────────────────────────────────── */
  .mast { border-bottom: 2px solid var(--ink); padding-bottom: 1.5rem; }
  .eyebrow {
    font-family: var(--mono);
    font-size: .7rem;
    letter-spacing: .18em;
    text-transform: uppercase;
    color: var(--maroon);
    margin: 0 0 .6rem;
  }
  h1 {
    font-family: var(--display);
    font-weight: 600;
    font-size: clamp(2rem, 4.6vw, 3.1rem);
    line-height: 1.08;
    letter-spacing: -.015em;
    margin: 0;
    text-wrap: balance;
  }
  h1 em { font-style: italic; font-weight: 400; color: var(--maroon); }
  .standfirst {
    margin: .9rem 0 0;
    max-width: 62ch;
    font-size: 1.06rem;
    color: var(--ink-soft);
  }

  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 0 2.4rem;
    margin-top: 1.6rem;
    padding-top: 1.1rem;
    border-top: 1px solid var(--rule-soft);
  }
  .fact { display: flex; flex-direction: column; gap: .1rem; }
  .fact dt {
    font-family: var(--mono);
    font-size: .66rem;
    letter-spacing: .14em;
    text-transform: uppercase;
    color: var(--ink-faint);
  }
  .fact dd {
    margin: 0;
    font-family: var(--display);
    font-size: 1.5rem;
    font-variant-numeric: tabular-nums;
  }
  .fact dd small {
    font-family: var(--body);
    font-size: .8rem;
    color: var(--ink-faint);
  }

  /* ── Sections ───────────────────────────────────────────────── */
  section { margin-top: 3.4rem; }
  h2 {
    font-family: var(--display);
    font-weight: 600;
    font-size: 1.6rem;
    letter-spacing: -.01em;
    margin: 0 0 .35rem;
  }
  .lede { margin: 0 0 1.5rem; max-width: 64ch; color: var(--ink-soft); }

  /* ── Revision ledger ────────────────────────────────────────── */
  /* Numbered because the panel gave a numbered list — the numbers
     are the panel's, not decoration. */
  .ledger { display: flex; flex-direction: column; gap: 0; }
  .rev {
    display: grid;
    grid-template-columns: 2.6rem 1fr;
    gap: 0 1.1rem;
    padding: 1.4rem 0;
    border-top: 1px solid var(--rule-soft);
  }
  .rev:last-child { border-bottom: 1px solid var(--rule-soft); }
  .rev-n {
    font-family: var(--mono);
    font-size: .82rem;
    color: var(--maroon);
    padding-top: .18rem;
  }
  .asked {
    margin: 0 0 .55rem;
    font-family: var(--display);
    font-size: 1.12rem;
    line-height: 1.42;
  }
  .did { margin: 0; color: var(--ink-soft); max-width: 68ch; }
  .note {
    margin: .55rem 0 0;
    padding-left: .85rem;
    border-left: 2px solid var(--gold);
    font-size: .9rem;
    color: var(--ink-faint);
    max-width: 66ch;
  }

  /* ── Merge table ────────────────────────────────────────────── */
  .merges { display: grid; gap: .5rem; margin-top: 1.2rem; }
  .merge {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 1rem;
    padding: .8rem 1rem;
    background: var(--surface);
    border: 1px solid var(--rule-soft);
    border-radius: 3px;
    font-family: var(--mono);
    font-size: .78rem;
  }
  .merge .old { color: var(--ink-faint); }
  .merge .old span { display: block; }
  .merge .arrow { color: var(--maroon); }
  .merge .new { color: var(--ink); font-weight: 500; }

  /* ── Diagram plates ─────────────────────────────────────────── */
  /* Always white with black ink, in both themes. These go into the
     Word document and get printed in greyscale; a diagram that
     inverts with the reader's theme would paste back wrong. */
  figure { margin: 0; }
  .plate {
    background: #ffffff;
    border: 1px solid var(--rule);
    border-radius: 3px;
    box-shadow: var(--shadow);
    overflow-x: auto;
    padding: 1.5rem;
  }
  .plate svg { display: block; }
  figcaption {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: .5rem 1.5rem;
    margin-top: .7rem;
    font-size: .82rem;
    color: var(--ink-faint);
  }
  figcaption b {
    font-family: var(--mono);
    font-weight: 500;
    font-size: .72rem;
    letter-spacing: .12em;
    text-transform: uppercase;
    color: var(--ink-soft);
  }

  .swatch-note {
    margin: .9rem 0 0;
    font-size: .85rem;
    color: var(--ink-faint);
  }


  /* ── Wide tables ────────────────────────────────────────────── */
  /* The event table has six columns and will not fit a phone. It
     scrolls inside its own box rather than making the page scroll
     sideways, which would drag every other section with it. */
  .scroller { overflow-x: auto; }
  .inv.wide { min-width: 52rem; }
  .inv.wide td { font-size: .84rem; }
  .row-changed td { background: var(--surface); }
  .row-changed td:first-child { box-shadow: inset 2px 0 0 var(--gold); }

  /* ── Backlog ────────────────────────────────────────────────── */
  .stories { display: grid; gap: 1rem; }
  .story {
    border: 1px solid var(--rule-soft);
    background: var(--surface);
    border-radius: 3px;
    padding: 1.1rem 1.2rem;
  }
  .story-head {
    display: flex; align-items: center; gap: .6rem; margin-bottom: .5rem;
  }
  .story-id {
    font-family: var(--mono); font-size: .72rem; color: var(--maroon);
    letter-spacing: .06em;
  }
  .story-text {
    margin: 0;
    font-family: var(--display);
    font-size: 1.1rem;
    line-height: 1.45;
    max-width: 66ch;
  }
  .story-why {
    margin: .6rem 0 0;
    padding-left: .85rem;
    border-left: 2px solid var(--gold);
    font-size: .88rem;
    color: var(--ink-faint);
    max-width: 66ch;
  }
  .ac-label {
    margin: .9rem 0 .35rem;
    font-family: var(--mono); font-size: .62rem;
    letter-spacing: .14em; text-transform: uppercase; color: var(--ink-faint);
  }
  ul.ac { margin: 0; padding-left: 1.1rem; color: var(--ink-soft); font-size: .89rem; }
  ul.ac li { margin: .2rem 0; }

  /* ── Use cases ──────────────────────────────────────────────── */
  .uc { margin-top: 1.6rem; }
  .uc-head {
    display: flex; flex-wrap: wrap; align-items: baseline; gap: .6rem;
    padding-bottom: .5rem; border-bottom: 1px solid var(--rule);
  }
  .uc-num { font-family: var(--mono); font-size: .8rem; color: var(--maroon); }
  .uc-head h3 {
    margin: 0; font-family: var(--display); font-weight: 600; font-size: 1.2rem;
  }
  .uc-table { width: 100%; border-collapse: collapse; margin-top: .2rem; }
  .uc-table th {
    width: 11rem;
    text-align: left; vertical-align: top;
    font-family: var(--mono); font-size: .64rem;
    letter-spacing: .12em; text-transform: uppercase;
    color: var(--ink-faint); font-weight: 400;
    padding: .7rem .9rem .7rem 0;
    border-bottom: 1px solid var(--rule-soft);
  }
  .uc-table td {
    padding: .7rem 0; vertical-align: top;
    border-bottom: 1px solid var(--rule-soft);
    color: var(--ink-soft); font-size: .9rem;
  }
  ul.tight { margin: 0; padding-left: 1.05rem; }
  ul.tight li { margin: .18rem 0; }

  /* Two columns, because a use case flow is a conversation: what the
     actor does, and what the system does back. Stacking them would
     lose the pairing that is the whole point of the format. */
  .flow-cell { padding-right: 0; }
  .flow {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0;
    border: 1px solid var(--rule-soft);
    border-radius: 3px;
    overflow: hidden;
  }
  .flow-h {
    font-family: var(--mono); font-size: .6rem;
    letter-spacing: .14em; text-transform: uppercase;
    color: var(--ink-faint);
    padding: .45rem .7rem;
    background: var(--surface);
    border-bottom: 1px solid var(--rule-soft);
  }
  .flow-a, .flow-s {
    padding: .55rem .7rem;
    font-size: .85rem;
    border-bottom: 1px solid var(--rule-soft);
  }
  .flow-a { border-right: 1px solid var(--rule-soft); color: var(--ink); }
  .flow-s { color: var(--ink-soft); }
  .flow > :nth-last-child(1), .flow > :nth-last-child(2) { border-bottom: 0; }

  @media (max-width: 720px) {
    .uc-table th { width: auto; display: block; padding-bottom: .2rem; border: 0; }
    .uc-table td { display: block; padding-top: 0; }
    .flow { grid-template-columns: 1fr; }
    .flow-a { border-right: 0; }
  }
  /* ── Inventory ──────────────────────────────────────────────── */
  .inv { width: 100%; border-collapse: collapse; font-size: .88rem; }
  .inv th {
    text-align: left;
    font-family: var(--mono);
    font-size: .66rem;
    letter-spacing: .14em;
    text-transform: uppercase;
    color: var(--ink-faint);
    font-weight: 400;
    padding: 0 .8rem .5rem 0;
    border-bottom: 1px solid var(--rule);
  }
  .inv td {
    padding: .5rem .8rem .5rem 0;
    border-bottom: 1px solid var(--rule-soft);
    vertical-align: top;
  }
  .inv td:first-child {
    font-family: var(--mono);
    color: var(--maroon);
    white-space: nowrap;
    width: 3.4rem;
  }
  .inv .who { color: var(--ink-faint); font-size: .82rem; }
  .tag {
    display: inline-block;
    font-family: var(--mono);
    font-size: .64rem;
    letter-spacing: .1em;
    text-transform: uppercase;
    padding: .1rem .42rem;
    border: 1px solid var(--gold);
    color: var(--gold);
    border-radius: 2px;
    margin-left: .4rem;
    vertical-align: 1px;
  }

  footer {
    margin-top: 4rem;
    padding-top: 1.3rem;
    border-top: 1px solid var(--rule);
    font-size: .84rem;
    color: var(--ink-faint);
    max-width: 66ch;
  }
  code {
    font-family: var(--mono);
    font-size: .85em;
    background: var(--surface);
    border: 1px solid var(--rule-soft);
    padding: .05em .35em;
    border-radius: 2px;
  }

  @media (max-width: 640px) {
    .rev { grid-template-columns: 1fr; gap: .4rem; }
    .merge { grid-template-columns: 1fr; gap: .3rem; }
    .merge .arrow { display: none; }
  }
  @media (prefers-reduced-motion: reduce) {
    * { animation: none !important; transition: none !important; }
  }
</style>

<div class="wrap">

  <header class="mast">
    <p class="eyebrow">Data flow diagrams &middot; revision after defence</p>
    <h1>What the panel asked for, and <em>where it landed</em></h1>
    <p class="standfirst">
      Five revisions to the data flow model for the MCPS Consulting
      platform. Seventeen processes become fifteen, three entities become
      three different ones, and one process is added.
    </p>

    <dl class="facts">
      <div class="fact"><dt>Processes</dt><dd>17 &rarr; ${PROCESSES.length}</dd></div>
      <div class="fact"><dt>External entities</dt><dd>5 &rarr; ${ENTITIES.length}</dd></div>
      <div class="fact"><dt>Data stores</dt><dd>${STORES.length} <small>unchanged</small></dd></div>
      <div class="fact"><dt>Data flows</dt><dd>${flowCount}</dd></div>
    </dl>
  </header>

  <section>
    <h2>The revisions</h2>
    <p class="lede">
      Each item is what the panel raised, followed by what the diagram now
      does about it.
    </p>

    <div class="ledger">
      ${REVISIONS.map(
        (r, i) => `
      <article class="rev">
        <div class="rev-n">${String(i + 1).padStart(2, "0")}</div>
        <div>
          <p class="asked">${esc(r.asked)}</p>
          <p class="did">${esc(r.did)}</p>
          ${r.note ? `<p class="note">${esc(r.note)}</p>` : ""}
        </div>
      </article>`,
      ).join("")}
    </div>

    <div class="merges">
      ${MERGES.map(
        (m) => `
      <div class="merge">
        <div class="old">${m.from.map((f) => `<span>${esc(f)}</span>`).join("")}</div>
        <div class="arrow">&rarr;</div>
        <div class="new">${esc(m.to)}</div>
      </div>`,
      ).join("")}
    </div>
  </section>

  <section>
    <h2>Context diagram</h2>
    <p class="lede">
      Level 0. Three entities across the system boundary, with Visitor
      folded into Customer and Email Service removed.
    </p>
    <figure>
      <div class="plate">${level0}</div>
      <figcaption>
        <b>Figure &mdash; Level 0</b>
        <span>Scroll sideways to see the full width</span>
      </figcaption>
    </figure>
  </section>

  <section>
    <h2>Level 1</h2>
    <p class="lede">
      Gane and Sarson, read left to right: entities, then the ${PROCESSES.length}
      processes, then the ${STORES.length} data stores. Every entity and every
      store has its own vertical lane, so no flow line has to cross a box to
      reach what it connects to.
    </p>
    <figure>
      <div class="plate">${level1}</div>
      <figcaption>
        <b>Figure &mdash; Level 1</b>
        <span>Scroll sideways to see the full width</span>
      </figcaption>
    </figure>
    <p class="swatch-note">
      Both diagrams are black on white in Arial, with no fills &mdash; they
      are meant to be pasted into the paper and to survive greyscale
      printing, so they keep those colours in either theme here.
    </p>
  </section>

  <section>
    <h2>Event table</h2>
    <p class="lede">
      What happens, and what the system does about it. Rows the revisions
      touched are marked &mdash; those are the ones that replace what is in
      the paper.
    </p>
    <div class="scroller">
      <table class="inv wide">
        <thead>
          <tr>
            <th>No.</th><th>Source</th><th>Event</th>
            <th>Trigger</th><th>Response</th><th>Destination</th>
          </tr>
        </thead>
        <tbody>
          ${EVENT_TABLE.map(
            (e) => `
          <tr${e.changed ? ' class="row-changed"' : ""}>
            <td>${esc(e.num)}</td>
            <td class="who">${esc(e.source)}</td>
            <td>${esc(e.event)}${e.changed ? `<span class="tag">${e.changed}</span>` : ""}</td>
            <td class="who">${esc(e.trigger)}</td>
            <td class="who">${esc(e.response)}</td>
            <td class="who">${esc(e.destination)}</td>
          </tr>`,
          ).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>Product backlog</h2>
    <p class="lede">
      The four entries the revisions rewrote. Written as stories, because
      the merges only make sense from the customer&rsquo;s side.
    </p>
    <div class="stories">
      ${BACKLOG.map(
        (b) => `
      <article class="story">
        <div class="story-head">
          <span class="story-id">${esc(b.id)}</span>
          <span class="tag">${b.changed}</span>
        </div>
        <p class="story-text">${esc(b.story)}</p>
        <p class="story-why">${esc(b.because)}</p>
        <p class="ac-label">Acceptance criteria</p>
        <ul class="ac">
          ${b.criteria.map((c) => `<li>${esc(c)}</li>`).join("")}
        </ul>
      </article>`,
      ).join("")}
    </div>
  </section>

  <section>
    <h2>Use case descriptions</h2>
    <p class="lede">
      Full descriptions for the four processes the revisions produced. The
      eleven the panel left alone keep the descriptions already in the paper
      &mdash; restating them here would only invite the two copies to drift.
    </p>

    ${USE_CASES.map(
      (u) => `
    <article class="uc">
      <header class="uc-head">
        <span class="uc-num">${esc(u.num)}</span>
        <h3>${esc(u.name)}</h3>
        <span class="tag">${u.changed}</span>
      </header>

      <table class="uc-table">
        <tbody>
          <tr><th>Scenario</th><td>${esc(u.scenario)}</td></tr>
          <tr><th>Triggering event</th><td>${esc(u.triggeringEvent)}</td></tr>
          <tr><th>Brief description</th><td>${esc(u.brief)}</td></tr>
          <tr><th>Actors</th><td>${esc(u.actors)}</td></tr>
          <tr><th>Related use case</th><td>${esc(u.related)}</td></tr>
          <tr>
            <th>Stakeholders</th>
            <td>
              <ul class="tight">
                ${u.stakeholders
                  .map(
                    (s) =>
                      `<li><strong>${esc(s.who)}</strong> &mdash; ${esc(s.wants)}</li>`,
                  )
                  .join("")}
              </ul>
            </td>
          </tr>
          <tr>
            <th>Preconditions</th>
            <td><ul class="tight">${u.preconditions.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></td>
          </tr>
          <tr>
            <th>Postconditions</th>
            <td><ul class="tight">${u.postconditions.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></td>
          </tr>
          <tr>
            <th>Flow of activities</th>
            <td class="flow-cell">
              <div class="flow">
                <div class="flow-h">Actor</div>
                <div class="flow-h">System</div>
                ${u.flow
                  .map(
                    (f) =>
                      `<div class="flow-a">${esc(f.actor)}</div><div class="flow-s">${esc(f.system)}</div>`,
                  )
                  .join("")}
              </div>
            </td>
          </tr>
          <tr>
            <th>Exception conditions</th>
            <td><ul class="tight">${u.exceptions.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></td>
          </tr>
        </tbody>
      </table>
    </article>`,
    ).join("")}
  </section>

  <section>
    <h2>Process inventory</h2>
    <p class="lede">The fifteen processes as they now stand.</p>
    <table class="inv">
      <thead>
        <tr><th>No.</th><th>Process</th><th>Reads and writes</th></tr>
      </thead>
      <tbody>
        ${PROCESSES.map((p) => {
          const stores = [...new Set(p.right.map((f) => f.with))].join(", ");
          const who = [...new Set(p.left.map((f) => f.with))]
            .map((w) => w[0].toUpperCase() + w.slice(1))
            .join(", ");
          const changed = ["4.0", "9.0", "14.0", "15.0"].includes(p.num);
          return `
        <tr>
          <td>${p.num}</td>
          <td>${esc(p.name)}${changed ? `<span class="tag">${p.num === "15.0" ? "new" : "merged"}</span>` : ""}
            <div class="who">${esc(who)}</div>
          </td>
          <td>${esc(stores || "—")}</td>
        </tr>`;
        }).join("")}
      </tbody>
    </table>
  </section>

  <footer>
    <p>
      Both diagrams are generated from a single model rather than drawn by
      hand &mdash; <code>scripts/diagrams/model.ts</code> holds the processes,
      entities, stores and every flow between them, and
      <code>npm run diagrams</code> re-emits the SVGs and checks the geometry.
      The next revision is an edit to that list, not a redraw.
    </p>
    <p>
      Level 2 is done and lives on its own page, rebuilt against this level 1:
      fourteen sheets, one per process, with Submit Feedback deliberately left
      undecomposed. Levels 0 and 1 here carry the label fixes that rebuild
      turned up &mdash; the two sheets are generated from the same model, so
      they cannot disagree.
    </p>
  </footer>

</div>
`;

const out = path.join(dir, "dfd-review.html");
fs.writeFileSync(out, html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB`);
