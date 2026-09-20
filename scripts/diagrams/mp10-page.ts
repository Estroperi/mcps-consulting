/**
 * Build the review page for MP-10.
 *
 *   npx tsx scripts/diagrams/mp10-page.ts
 *
 * Run major-render.ts and mp10-render.ts first — the three sheets are
 * spliced in from public/diagrams, so the page cannot drift from the
 * models they were drawn from.
 *
 * Order of use, not order of work: the answer to the question that was
 * asked, then the corrected sheet that goes in the paper, then the
 * drawing it came from with every change against it, then the lines to
 * answer with when the panel asks.
 */

import fs from "node:fs";
import path from "node:path";
import { REVIEW, KEPT, DEFENCE, type Finding } from "./mp10";

const dir = path.join(process.cwd(), "public", "diagrams");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const FIT = 1000;
/** Narrow sheets stretch to the column, which makes their type bigger;
 *  wide ones stay at their own size and scroll inside the frame. */
function plate(file: string): { svg: string; wide: boolean } {
  const raw = fs.readFileSync(path.join(dir, file), "utf8").replace(/^<\?xml[^>]*\?>/, "");
  const w = Number(/<svg[^>]*\bwidth="(\d+(?:\.\d+)?)"/.exec(raw)?.[1] ?? 0);
  const style =
    w > 0 && w <= FIT
      ? "width:100%;height:auto;display:block"
      : `width:${Math.round(w)}px;height:auto;max-width:none;display:block`;
  return { svg: raw.replace(/<svg /, `<svg style="${style}" `), wide: w > FIT };
}

const drawn = plate("activity-mp-10-drawn.svg");
const fixed = plate("activity-mp-10.svg");
const seq = plate("sequence-mp-10.svg");

const GROUPS: { kind: Finding["kind"]; title: string; lede: string }[] = [
  {
    kind: "answer",
    title: "The question that was asked",
    lede: "Where the cash-or-online decision belongs, and why that is the place.",
  },
  {
    kind: "wrong",
    title: "Connected wrongly",
    lede: "On the sheet, but joined somewhere that makes the diagram say something the system does not do.",
  },
  {
    kind: "name",
    title: "Names and guards",
    lede: "Right shape, wrong words. A panel reads the guards out loud, so these get asked about.",
  },
  {
    kind: "notation",
    title: "UML notation",
    lede: "The drawing conventions the other ten sheets keep to.",
  },
];

const count = (k: Finding["kind"]) => REVIEW.filter((r) => r.kind === k).length;

const findingBlock = (r: Finding) => `
  <article class="finding">
    <h4>${esc(r.title)}</h4>
    <dl>
      <dt>You drew</dt><dd>${esc(r.drew)}</dd>
      <dt>Why it matters</dt><dd>${esc(r.why)}</dd>
      <dt>Now</dt><dd class="now">${esc(r.now)}</dd>
    </dl>
  </article>`;

const html = `<title>MP-10 Review</title>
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
    padding-inline:16px;
  }
  .wrap { max-width:1080px; margin:0 auto; }
  header { padding-block:52px 30px; border-bottom:2px solid var(--ink); }
  .kicker { font-size:.7rem; letter-spacing:.16em; text-transform:uppercase; color:var(--accent); font-weight:700; }
  h1 { font-size:clamp(1.7rem,4.2vw,2.4rem); line-height:1.14; margin:.3em 0 .3em; letter-spacing:-.018em; text-wrap:balance; }
  header p { color:var(--ink-soft); margin:0; max-width:66ch; }
  .tally { display:flex; flex-wrap:wrap; gap:8px; margin-top:18px; }
  .tally span { font-size:.8rem; border:1px solid var(--rule); background:var(--card); border-radius:999px; padding:4px 12px; color:var(--ink-soft); font-variant-numeric:tabular-nums; }
  .tally b { color:var(--ink); }
  section { padding-block:38px; border-bottom:1px solid var(--rule); }
  h2 { font-size:1.3rem; margin:0 0 .35em; letter-spacing:-.01em; text-wrap:balance; }
  h3 { font-size:.76rem; letter-spacing:.12em; text-transform:uppercase; color:var(--ink-faint); margin:30px 0 10px; }
  .lede { color:var(--ink-soft); margin:0 0 16px; max-width:68ch; }
  .plate { background:#fff; border:1px solid var(--rule); border-radius:8px; padding:10px; overflow-x:auto; }
  .hint { font-size:.78rem; color:var(--ink-faint); margin:8px 0 0; }
  .answer { background:var(--accent-soft); border-left:3px solid var(--accent); padding:16px 18px; border-radius:0 8px 8px 0; max-width:74ch; }
  .answer p { margin:0 0 .7em; }
  .answer p:last-child { margin-bottom:0; }
  .finding { border:1px solid var(--rule); background:var(--card); border-radius:8px; padding:16px 18px; margin-bottom:12px; }
  .finding h4 { margin:0 0 10px; font-size:1rem; letter-spacing:-.005em; }
  .finding dl { margin:0; display:grid; grid-template-columns:auto 1fr; gap:6px 14px; }
  .finding dt { font-size:.64rem; letter-spacing:.11em; text-transform:uppercase; color:var(--ink-faint); font-weight:700; padding-top:.32em; white-space:nowrap; }
  .finding dd { margin:0; color:var(--ink-soft); max-width:72ch; }
  .finding dd.now { color:var(--ink); }
  @media (max-width:640px) {
    .finding dl { grid-template-columns:1fr; gap:2px; }
    .finding dt { padding-top:.6em; }
  }
  .kept { list-style:none; margin:0; padding:0; display:grid; gap:7px; }
  .kept li { position:relative; padding-left:24px; color:var(--ink-soft); max-width:72ch; }
  .kept li::before { content:"✓"; position:absolute; left:0; top:0; color:var(--ok); font-weight:700; }
  .qa { display:grid; gap:12px; }
  .qa article { border:1px solid var(--rule); background:var(--card); border-radius:8px; padding:14px 16px; }
  .qa b { display:block; margin-bottom:6px; }
  .qa p { margin:0; color:var(--ink-soft); max-width:74ch; }
  footer { padding-block:30px 56px; color:var(--ink-faint); font-size:.8rem; }
</style>

<div class="wrap">
  <header>
    <div class="kicker">MCPS Consulting &middot; Chapter 3 &middot; MP-10</div>
    <h1>Invoicing and payment settlement, checked</h1>
    <p>
      Your MP-10 sheet against the system it describes: where the cash-or-online
      decision goes, what the rest of the drawing gets right, and the three
      things that change. Both sheets on this page come out of the same
      renderer, so the only difference between them is the model.
    </p>
    <div class="tally">
      <span><b>${count("answer")}</b> answered</span>
      <span><b>${count("wrong")}</b> connected wrongly</span>
      <span><b>${count("name")}</b> names</span>
      <span><b>${count("notation")}</b> notation</span>
      <span><b>${KEPT.length}</b> kept as drawn</span>
    </div>
  </header>

  <section>
    <h2>Short answer</h2>
    <div class="answer">
      <p>
        <b>Where you put it is where it goes.</b> The decision belongs on the
        [payment received] branch, after the system knows a payment exists and
        before the receipt is generated.
      </p>
      <p>
        The reason is worth saying at the defence: cash or online is a fact
        about a <i>payment</i>, not about an invoice. On the [nothing received
        yet] branch there is no payment, so the question has no answer there.
        Beside the instalment decision it has no answer either &mdash; the
        invoice is still being encoded, and nobody can read how it was paid
        before it has been issued.
      </p>
      <p>
        Two things do change around it: the left branch is a verification, not
        an encoding, and Update Remaining Balance has to move up onto the
        payment branch.
      </p>
    </div>
  </section>

  <section>
    <h2>The corrected sheet</h2>
    <p class="lede">
      This is the one for the paper. Same structure as yours, with the balance
      update moved onto the payment branch, the online rail renamed, the first
      decision&rsquo;s guards made parallel, and a performer under every box.
    </p>
    <div class="plate">${fixed.svg}</div>
    ${fixed.wide ? '<p class="hint">Scroll sideways inside the frame &mdash; it is drawn at full size so the type stays readable.</p>' : ""}
  </section>

  <section>
    <h2>As you drew it</h2>
    <p class="lede">
      Your sheet, redrawn node for node so the two can be read side by side.
      Follow the [nothing received yet] token down the right-hand side: it
      reaches Update Remaining Balance, and that is the one line a panel will
      pull on.
    </p>
    <div class="plate">${drawn.svg}</div>
    ${drawn.wide ? '<p class="hint">Scroll sideways inside the frame.</p>' : ""}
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
    ${REVIEW.filter((r) => r.kind === g.kind).map(findingBlock).join("")}
  </section>`,
  ).join("")}

  <section>
    <h2>The sequence diagram that goes with it</h2>
    <p class="lede">
      The same process as messages. It is where the online rail shows its
      difference: the customer&rsquo;s payment crosses the payment gateway
      before the accountant ever opens the payment list, which is why that
      branch verifies rather than encodes.
    </p>
    <div class="plate">${seq.svg}</div>
    ${seq.wide ? '<p class="hint">Scroll sideways inside the frame.</p>' : ""}
  </section>

  <section>
    <h2>If they ask</h2>
    <p class="lede">One line each, in the words the sheet is drawn in.</p>
    <div class="qa">
      ${DEFENCE.map(
        (x) => `<article><b>${esc(x.q)}</b><p>${esc(x.a)}</p></article>`,
      ).join("")}
    </div>
  </section>

  <footer>
    Drawn from the MP-10 model in <span style="font-family:ui-monospace,Menlo,Consolas,monospace">scripts/diagrams/major.ts</span>
    and your sheet in <span style="font-family:ui-monospace,Menlo,Consolas,monospace">scripts/diagrams/mp10.ts</span>.
    Both pass the same geometry checks as the other ten major processes: no line through a box, no line along another line.
  </footer>
</div>
`;

const out = path.join(dir, "mp10-review.html");
fs.writeFileSync(out, html);
console.log(
  `${out}  ${Math.round(html.length / 1024)} KB   ${REVIEW.length} findings, ${KEPT.length} kept, ${DEFENCE.length} defence lines`,
);
