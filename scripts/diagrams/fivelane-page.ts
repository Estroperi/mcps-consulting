/**
 * Build the page for the five-partition swimlane.
 *
 *   npx tsx scripts/diagrams/fivelane-page.ts
 *
 * Run system-render.ts first — the SVGs are spliced in from
 * public/diagrams rather than pasted, so the page cannot drift from the
 * model it was drawn from.
 *
 * Third page, third swimlane, and the first two are kept. They are all
 * generated from one model and answer different questions:
 *
 *   summary     who is responsible
 *   detailed    what they actually do
 *   five-lane   which tier does the work
 */

import fs from "node:fs";
import path from "node:path";
import { FIVE_LANE_ACTIVITY } from "./system3";
import { DETAILED_ACTIVITY } from "./system2";
import { SYSTEM_ACTIVITY } from "./system";
import { PROCESSES, STORES } from "./model";
import { LEVEL2 } from "./level2";

const dir = path.join(process.cwd(), "public", "diagrams");
const read = (f: string) => fs.readFileSync(path.join(dir, f), "utf8");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const FIT = 1000;
function inline(svg: string): string {
  const w = Number(/<svg[^>]*\bwidth="(\d+(?:\.\d+)?)"/.exec(svg)?.[1] ?? 0);
  const style =
    w > 0 && w <= FIT
      ? "width:100%;height:auto"
      : `width:${Math.round(w)}px;height:auto;max-width:none`;
  return svg.replace(/^<\?xml[^>]*\?>/, "").replace(/<svg /, `<svg style="${style}" `);
}

const N = FIVE_LANE_ACTIVITY.nodes;
const byId = new Map(N.map((x) => [x.id, x]));
const laneName = (id: string) => FIVE_LANE_ACTIVITY.lanes.find((l) => l.id === id)!.name;
const inLane = (id: string) => N.filter((x) => x.lane === id);

const sysSteps = inLane("system").filter((x) => x.kind === "action");
const dbObjects = inLane("database").filter((x) => x.kind === "object");

const crossings = FIVE_LANE_ACTIVITY.edges
  .map((ed) => ({ f: byId.get(ed.from)!, t: byId.get(ed.to)! }))
  .filter((x) => x.f && x.t && x.f.lane !== x.t.lane);

/* ─── What each lane is for ──────────────────────────────────────────── */

const LANE_NOTES = [
  {
    lane: "CUSTOMER",
    holds: "What a client does",
    note: "Seven branches off the fork, one per thing a customer can do. Nothing here is automatic — every box is a step somebody would describe if you asked them what they did.",
  },
  {
    lane: "ADMIN",
    holds: "What the office does",
    note: "Publishing content, answering inquiries, deciding on bookings, running engagements, and deciding who can sign in. Two of these branches only start when a customer sends something, which is why they sit lower down the sheet.",
  },
  {
    lane: "ACCOUNTANT",
    holds: "What the finance side does",
    note: "Billing against the contract the admin shared, and reporting over the ledger. Two branches, and they stay apart: a report is not the step after an invoice.",
  },
  {
    lane: "SYSTEM",
    holds: "What runs without anybody watching",
    note: `Validating, checking, saving, sending and compiling. All ${sysSteps.length} of them are level-2 sub-process names, not invented steps — the build fails if one is not on a data flow sheet.`,
  },
  {
    lane: "DATABASE",
    holds: "Where things land",
    note: `Object nodes only, never activities: a database does not do anything, it is what is written to and read from. Each is named for the level-1 store flow it carries, and the ${STORES.length} stores behind them are D1 to D8 on the data flow diagrams.`,
  },
];

/* ─── Page ───────────────────────────────────────────────────────────── */

const five = inline(read("activity-system-five.svg"));
const detailed = inline(read("activity-system-detailed.svg"));

const html = `<title>Five Partition Swimlane</title>
<style>
  :root {
    --paper:#faf9f7; --card:#fff; --ink:#1a1715; --ink-soft:#4a423c;
    --ink-faint:#7b7069; --rule:#e4ded7; --accent:#6d1f2c; --accent-soft:#f3e9ea;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --paper:#16130f; --card:#1e1a16; --ink:#f2ece4; --ink-soft:#c3b8ac;
      --ink-faint:#8e8377; --rule:#322b24; --accent:#d99aa6; --accent-soft:#2b1c20;
    }
  }
  :root[data-theme="dark"] {
    --paper:#16130f; --card:#1e1a16; --ink:#f2ece4; --ink-soft:#c3b8ac;
    --ink-faint:#8e8377; --rule:#322b24; --accent:#d99aa6; --accent-soft:#2b1c20;
  }
  * { box-sizing:border-box; }
  body {
    margin:0; background:var(--paper); color:var(--ink);
    font:15px/1.62 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    padding-inline:20px; padding-block:0;
  }
  .wrap { max-width:1040px; margin:0 auto; }
  header { padding-block:56px 34px; border-bottom:2px solid var(--ink); }
  .kicker { font-size:.7rem; letter-spacing:.16em; text-transform:uppercase; color:var(--accent); font-weight:700; }
  h1 { font-size:clamp(1.7rem,4.4vw,2.5rem); line-height:1.14; margin:.32em 0 .3em; letter-spacing:-.018em; }
  header p { color:var(--ink-soft); margin:0; max-width:62ch; }
  section { padding-block:40px; border-bottom:1px solid var(--rule); }
  h2 { font-size:1.32rem; margin:0 0 .35em; letter-spacing:-.01em; }
  h3 { font-size:.78rem; letter-spacing:.12em; text-transform:uppercase; color:var(--ink-faint); margin:30px 0 10px; }
  .lede { color:var(--ink-soft); margin:0 0 18px; max-width:68ch; }
  .note { background:var(--accent-soft); border-left:3px solid var(--accent); padding:12px 15px; margin:18px 0; font-size:.9rem; color:var(--ink-soft); border-radius:0 6px 6px 0; }
  .facts { display:flex; flex-wrap:wrap; gap:10px; margin:14px 0 4px; }
  .facts > div { background:var(--card); border:1px solid var(--rule); border-radius:8px; padding:8px 13px; }
  .facts span { display:block; font-size:.64rem; letter-spacing:.11em; text-transform:uppercase; color:var(--ink-faint); }
  .facts b { font-size:.84rem; font-weight:600; }
  figure { margin:22px 0; }
  .plate { background:#fff; border:1px solid var(--rule); border-radius:10px; padding:14px; overflow-x:auto; }
  figcaption { display:flex; flex-wrap:wrap; gap:6px 16px; justify-content:space-between; font-size:.78rem; color:var(--ink-faint); padding-top:9px; }
  .scroller { overflow-x:auto; border:1px solid var(--rule); border-radius:10px; background:var(--card); }
  table { border-collapse:collapse; width:100%; font-size:.82rem; }
  table.wide { min-width:620px; }
  th { text-align:left; font-size:.66rem; letter-spacing:.1em; text-transform:uppercase; color:var(--ink-faint); padding:10px 13px; border-bottom:1px solid var(--rule); font-weight:700; }
  td { padding:9px 13px; border-bottom:1px solid var(--rule); vertical-align:top; }
  tr:last-child td { border-bottom:0; }
  .mono { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:.76rem; }
  .num { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color:var(--accent); font-weight:700; white-space:nowrap; }
  footer { padding-block:34px 60px; color:var(--ink-faint); font-size:.8rem; }
</style>

<div class="wrap">
  <header>
    <div class="kicker">MCPS Consulting &middot; Chapter 3 &middot; swimlane, third version</div>
    <h1>Five partitions: the people, the system, the database</h1>
    <p>
      A Web-Based Consultancy Management System featuring AI-Assisted Client and
      Project Operations for MCPS Consulting. The same work as the three-lane
      sheet, split across the tiers that do it &mdash; a customer submits, the
      system validates, the database keeps it.
    </p>
    <div class="facts">
      <div><span>Partitions</span><b>${FIVE_LANE_ACTIVITY.lanes.length}</b></div>
      <div><span>Nodes</span><b>${N.length}</b></div>
      <div><span>System steps</span><b>${sysSteps.length}</b></div>
      <div><span>Database objects</span><b>${dbObjects.length}</b></div>
      <div><span>Lane crossings</span><b>${crossings.length}</b></div>
    </div>
  </header>

  <section>
    <h2>Why a fourth and fifth lane</h2>
    <p class="lede">
      Three lanes answer who is responsible. They cannot answer where the work
      happens, because every automatic step has to be attributed to whichever
      person triggered it &mdash; and then the sheet says the customer
      validates their own registration, which is the one thing a validation
      step must not say.
    </p>
    <p class="lede">
      Splitting System and Database out fixes that, and it makes the shape of
      the system visible at the same time. Read across any branch and you can
      see which tier carries it: a step that only a person can take, a step
      that runs on its own, and a set of records that changes as a result.
    </p>
    <p class="lede">
      The sheet summarises, the way the brief asks. One box for what the
      person does, one for what the system does with it, one for the records
      that change, and one for what comes back &mdash; anything finer lives in
      that process's own activity diagram. An earlier version put every
      sub-step on here and was unreadable.
    </p>
    <p class="note">
      Worth being straight about one thing at the defence: a few customer
      steps are drawn reaching the Database lane without passing through
      System &mdash; browsing content, submitting feedback, requesting a
      booking. That is not a claim the browser talks to the database. It is
      because those are primitive on the data flow diagrams: they have no
      processing step of their own, and inventing one to fill the System lane
      would put a box on the sheet that no level-2 sheet has.
    </p>
    <p class="note">
      All three swimlanes are kept, and all three come from one model, so none
      of them can drift from the data flow diagrams. Use whichever the panel
      asks for.
    </p>
  </section>

  <section>
    <h2>The swimlane</h2>
    <p class="lede">
      ${N.length} nodes across five partitions. Everybody signs in, the system
      checks the credentials against the database, and then each actor forks
      into their own branches. The branches do not touch each other.
    </p>
    <figure>
      <div class="plate">${five}</div>
      <figcaption>
        <b>Figure &middot; Swimlane Diagram, five partitions</b>
        <span>${N.length} nodes &middot; ${sysSteps.length} system steps &middot; ${dbObjects.length} stores touched &middot; ${crossings.length} crossings</span>
      </figcaption>
    </figure>
    <p class="note">
      <b>System and Database have no start, fork or join.</b> Neither begins a
      session. They are entered from an actor's branch and left back into it,
      and giving them an initial node would claim the database wakes up and
      starts doing things on its own.
    </p>
  </section>

  <section>
    <h2>Reading the assistant branch</h2>
    <p class="lede">
      This is the branch that was wrong, and it is worth following once
      because it is the only one with two endings.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>#</th><th>Step</th><th>Lane</th><th>What happens</th></tr></thead>
        <tbody>
          <tr><td class="num">1</td><td style="font-weight:600">Utilize AI Assistance and Send Inquiry</td><td class="mono">CUSTOMER</td><td style="color:var(--ink-faint)">The customer types a question.</td></tr>
          <tr><td class="num">2</td><td style="font-weight:600">Read Inquiry</td><td class="mono">SYSTEM</td><td style="color:var(--ink-faint)">4.1. The assistant takes the question apart.</td></tr>
          <tr><td class="num">3</td><td style="font-weight:600">Search Answer</td><td class="mono">SYSTEM</td><td style="color:var(--ink-faint)">4.2, searching the published content.</td></tr>
          <tr><td class="num">4</td><td style="font-weight:600">Decision</td><td class="mono">SYSTEM</td><td style="color:var(--ink-faint)">Did the content answer it?</td></tr>
          <tr><td class="num">5a</td><td style="font-weight:600">Send Recommendation</td><td class="mono">SYSTEM</td><td style="color:var(--ink-faint)">4.3, on <b>[answer found in the content]</b>. The branch ends here.</td></tr>
          <tr><td class="num">6a</td><td style="font-weight:600">: Chatbot Recommendation [issued]</td><td class="mono">CUSTOMER</td><td style="color:var(--ink-faint)">What the customer gets back. No admin was involved.</td></tr>
          <tr><td class="num">5b</td><td style="font-weight:600">Send Inquiry</td><td class="mono">CUSTOMER</td><td style="color:var(--ink-faint)">4.4, on <b>[no answer in the content]</b>. Only now does it become a formal inquiry.</td></tr>
          <tr><td class="num">6b</td><td style="font-weight:600">: Inquiry Details [saved]</td><td class="mono">DATABASE</td><td style="color:var(--ink-faint)">Written to D3, transcript and all.</td></tr>
          <tr><td class="num">7b</td><td style="font-weight:600">Manage Inquiry</td><td class="mono">ADMIN</td><td style="color:var(--ink-faint)">The admin opens it and writes a reply.</td></tr>
          <tr><td class="num">8b</td><td style="font-weight:600">Send Email Response</td><td class="mono">SYSTEM</td><td style="color:var(--ink-faint)">12.3. The admin writes it; the system sends it.</td></tr>
          <tr><td class="num">9b</td><td style="font-weight:600">: Inquiry Response [issued]</td><td class="mono">CUSTOMER</td><td style="color:var(--ink-faint)">What the customer gets back on this path.</td></tr>
        </tbody>
      </table>
    </div>
    <p class="note">
      <b>The recommendation comes out of the System lane, not the Database.</b>
      4.3 Send Recommendation is a process step — something the assistant
      does. The database only supplies the Published Content it searched, and
      a store cannot send anything: it is read from and written to, never
      asked to act. That distinction is the whole reason the two lanes are
      separate.
    </p>
  </section>

  <section>
    <h2>What belongs in each lane</h2>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Partition</th><th>Holds</th><th>Why</th></tr></thead>
        <tbody>
          ${LANE_NOTES.map((l) => `
          <tr>
            <td class="mono" style="white-space:nowrap;font-weight:700">${esc(l.lane)}</td>
            <td style="color:var(--ink-soft)">${esc(l.holds)}</td>
            <td style="color:var(--ink-faint)">${esc(l.note)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>The System lane, step by step</h2>
    <p class="lede">
      Every one is a level-2 sub-process. Nothing here was invented to fill the
      lane &mdash; the build fails if a System box names something the data
      flow diagrams do not have.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>System step</th><th>Level-2</th><th>Reached from</th><th>Hands on to</th></tr></thead>
        <tbody>
          ${sysSteps.map((s) => {
            const sub = LEVEL2.flatMap((d) => d.subs).find(
              (x) => x.name.toLowerCase() === (s.text ?? "").toLowerCase(),
            );
            const from = FIVE_LANE_ACTIVITY.edges
              .filter((ed) => ed.to === s.id)
              .map((ed) => {
                const f = byId.get(ed.from)!;
                return `${f.kind === "object" ? `: ${f.text}` : f.text} (${laneName(f.lane)})`;
              });
            const to = FIVE_LANE_ACTIVITY.edges
              .filter((ed) => ed.from === s.id)
              .map((ed) => {
                const t = byId.get(ed.to)!;
                return `${t.kind === "object" ? `: ${t.text}` : t.text} (${laneName(t.lane)})`;
              });
            return `
          <tr>
            <td style="font-weight:600">${esc(s.text ?? "")}</td>
            <td class="num">${sub ? esc(sub.num) : "&mdash;"}</td>
            <td style="color:var(--ink-soft)">${esc(from.join(", ") || "—")}</td>
            <td style="color:var(--ink-faint)">${esc(to.join(", ") || "—")}</td>
          </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>The Database lane, and the stores behind it</h2>
    <p class="lede">
      Each object node is named for the level-1 flow that moves the records,
      not for the table &mdash; a reader can then follow it straight onto the
      data flow sheet. The stores those flows belong to are the same D1 to D8
      as everywhere else in the chapter.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Object node</th><th>State</th><th>Written or read by</th></tr></thead>
        <tbody>
          ${dbObjects.map((o) => {
            const from = FIVE_LANE_ACTIVITY.edges
              .filter((ed) => ed.to === o.id)
              .map((ed) => {
                const f = byId.get(ed.from)!;
                return `${f.text} (${laneName(f.lane)})`;
              });
            return `
          <tr>
            <td style="font-weight:600">: ${esc(o.text ?? "")}</td>
            <td class="mono">[${esc(o.state ?? "")}]</td>
            <td style="color:var(--ink-faint)">${esc(from.join(", ") || "—")}</td>
          </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>
    <h3>The eight stores</h3>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>#</th><th>Store</th><th>Processes that touch it</th></tr></thead>
        <tbody>
          ${STORES.map((s) => {
            const users = PROCESSES.filter((p) => p.right.some((f) => f.with === s.id)).map(
              (p) => p.num,
            );
            return `
          <tr>
            <td class="num">${esc(s.id)}</td>
            <td style="font-weight:600">${esc(s.name)}</td>
            <td class="mono" style="color:var(--ink-faint)">${esc(users.join(", "))}</td>
          </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>Where the work crosses a lane</h2>
    <p class="lede">
      ${crossings.length} crossings, generated from the diagram itself. Read
      down this list and you have the whole system as a sentence.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>From</th><th>Lane</th><th>To</th><th>Lane</th></tr></thead>
        <tbody>
          ${crossings.map((c) => `
          <tr>
            <td style="color:var(--ink-soft)">${esc(c.f.kind === "object" ? `: ${c.f.text}` : c.f.text ?? "")}</td>
            <td class="mono" style="white-space:nowrap">${esc(laneName(c.f.lane))}</td>
            <td style="font-weight:600">${esc(c.t.kind === "object" ? `: ${c.t.text}` : c.t.text ?? "")}</td>
            <td class="mono" style="white-space:nowrap">${esc(laneName(c.t.lane))}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>The three-lane sheet, for comparison</h2>
    <p class="lede">
      The previous version, kept as it was: ${DETAILED_ACTIVITY.nodes.length}
      nodes across Customer, Admin and Accountant, with the automatic steps
      folded into whichever actor triggered them.
    </p>
    <figure>
      <div class="plate">${detailed}</div>
      <figcaption>
        <b>Figure &middot; Swimlane Diagram, three partitions, detailed</b>
        <span>${DETAILED_ACTIVITY.nodes.length} nodes &middot; 3 partitions</span>
      </figcaption>
    </figure>
    <p class="note">
      There is a third, shorter one as well &mdash; ${SYSTEM_ACTIVITY.nodes.length}
      nodes, one box per major process &mdash; on the earlier page, along with
      the eleven activity diagrams, the eleven sequence diagrams and the
      deployment diagram. Nothing there was replaced to make this.
    </p>
  </section>

  <footer>
    Generated from <span class="mono">scripts/diagrams/system3.ts</span>. Every
    activity is a process or sub-process name off the data flow diagrams, every
    object node is a level-1 flow, the Database lane is checked to contain no
    activities at all, and the build fails if a handoff runs backwards up the
    sheet or an edge passes a box it does not connect to.
  </footer>
</div>`;

const out = path.join(dir, "swimlane-five.html");
fs.writeFileSync(out, html);
console.log(
  `${out}  ${Math.round(html.length / 1024)} KB   ${N.length} nodes, ` +
    `${sysSteps.length} system steps, ${dbObjects.length} database objects, ${crossings.length} crossings`,
);
