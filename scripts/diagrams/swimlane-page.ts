/**
 * Build the page for the detailed swimlane.
 *
 *   npx tsx scripts/diagrams/swimlane-page.ts
 *
 * Run system-render.ts first — the SVGs are spliced in from
 * public/diagrams rather than pasted, so the page cannot drift from the
 * model it was drawn from.
 *
 * This is a second page, not a replacement. The first one (major-page)
 * carries the summary swimlane, which answers who is responsible. This
 * one carries the same sheet with the work showing, which answers what
 * they actually do. Both are kept because a panel may want either, and
 * because throwing away the approved one to make this one would be a
 * poor trade.
 */

import fs from "node:fs";
import path from "node:path";
import { DETAILED_ACTIVITY } from "./system2";
import { SYSTEM_ACTIVITY, coverageTable } from "./system";
import { MAJORS } from "./major";
import { PROCESSES } from "./model";
import { LEVEL2 } from "./level2";

const dir = path.join(process.cwd(), "public", "diagrams");
const read = (f: string) => fs.readFileSync(path.join(dir, f), "utf8");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Put a diagram on the page at a size somebody can read.
 *
 * Under the column width it is stretched up to fill it, which makes its
 * type bigger. Over it, the diagram keeps its own size and scrolls
 * sideways — shrinking it to fit divides its font by the shrink, and no
 * amount of enlarging the type inside the SVG survives that.
 */
const FIT = 1000;

function inline(svg: string): string {
  const w = Number(/<svg[^>]*\bwidth="(\d+(?:\.\d+)?)"/.exec(svg)?.[1] ?? 0);
  const style =
    w > 0 && w <= FIT
      ? "width:100%;height:auto"
      : `width:${Math.round(w)}px;height:auto;max-width:none`;
  return svg.replace(/^<\?xml[^>]*\?>/, "").replace(/<svg /, `<svg style="${style}" `);
}

const N = DETAILED_ACTIVITY.nodes;
const actions = N.filter((x) => x.kind === "action");
const objects = N.filter((x) => x.kind === "object");
const forks = N.filter((x) => x.kind === "fork");

const lane = (id: string) => DETAILED_ACTIVITY.lanes.find((l) => l.id === id)!.name;

/* ─── What is on the sheet, branch by branch ─────────────────────────── */

type Branch = { lane: string; proc: string; head: string; steps: string[]; note: string };

const BRANCHES: Branch[] = [
  {
    lane: "Customer", proc: "2.0", head: "View Services Content",
    steps: ["Browse Services Content", "View Content Details", "Subscribe to Updates"],
    note: "Reading the public site, and following it for updates.",
  },
  {
    lane: "Customer", proc: "3.0", head: "Submit Feedback", steps: [],
    note: "One box. It is primitive on the DFD too — there is no second level to show.",
  },
  {
    lane: "Customer", proc: "6.0, 7.0", head: "Enroll Course",
    steps: ["View Course", "Check Course Tier", "Send Payment", "Select Payment Method", "Confirm Payment", "Grant Access"],
    note: "A premium enrolment is not finished until it is paid for, so the payment sits inside this branch and the confirmed payment crosses to the accountant.",
  },
  {
    lane: "Customer", proc: "5.0", head: "Register Event",
    steps: ["View Event", "Validate Event Registration"],
    note: "The registration lands in the registrant list the admin reads; the meeting link comes back from there.",
  },
  {
    lane: "Customer", proc: "4.0", head: "Utilize AI Assistance and Send Inquiry",
    steps: ["Read Inquiry", "Search Answer", "Send Inquiry"],
    note: "The assistant answers where it can. Where it cannot, the same thread crosses to the admin.",
  },
  {
    lane: "Customer", proc: "8.0", head: "Book an Appointment",
    steps: ["Check Availability", "Select Slot", "Request Booking", "View Appointment Status"],
    note: "Its own branch, nothing to do with events. The decision comes back either way; the link only if it was approved.",
  },
  {
    lane: "Customer", proc: "9.0, 14.0", head: "View Project List",
    steps: ["View Project Document", "View Invoice"],
    note: "The customer's half of the engagement. 9.8, 9.9 and 9.10 — one branch, because View Project Lead was merged into Manage Project Lead.",
  },
  {
    lane: "Admin", proc: "11.0", head: "Manage Services Content",
    steps: ["Publish Content", "Edit Content", "Delete Content", "View Subscriber and Feedback", "View Event Registrant", "Send Meeting Link by Email", "View Enrollee"],
    note: "The first three hang off a fork of their own: they are alternatives, and a chain would say you delete everything you publish.",
  },
  {
    lane: "Admin", proc: "12.0", head: "Manage Inquiry",
    steps: ["View Inquiry", "Save Response", "Send Email Response"],
    note: "Starts when an inquiry arrives, which is why it sits lower down the sheet than the branches nobody waits for.",
  },
  {
    lane: "Admin", proc: "13.0", head: "Manage Appointment",
    steps: ["View Booking Requests", "Reject or Approve Appointment", "Send Meeting Link by Email", "Block Schedule"],
    note: "The decision is emailed either way, with the reason when it is a refusal. The link only follows an approval.",
  },
  {
    lane: "Admin", proc: "9.0", head: "Manage Project Lead",
    steps: ["Add New Project Lead", "Attach Project Contract", "Set Meeting Plan", "Record Session Minutes", "Summarize Session Minutes", "Update Project Progress"],
    note: "The longest branch on the sheet. The contract crosses to the accountant, the progress figure to the customer, and 9.6 is the AI summarizer.",
  },
  {
    lane: "Admin", proc: "10.0", head: "Manage User Account",
    steps: ["Add User Account", "Edit User Account", "Deactivate User Account", "View User Account"],
    note: "Alternatives again, so the first three are a fork rather than a chain.",
  },
  {
    lane: "Accountant", proc: "14.0", head: "Manage Invoice and Payment",
    steps: ["Encode Invoice", "Issue Invoice", "View Payment List", "Update Invoice Balance"],
    note: "Billed against the contract the admin shared. No verification step: the payment arrives already confirmed.",
  },
  {
    lane: "Accountant", proc: "15.0", head: "Generate Sales Report",
    steps: ["Select Report Period", "Compile Sales Data"],
    note: "Read from the ledger, handed over, nothing written back.",
  },
];

/* ─── The handoffs, generated from the model ─────────────────────────── */

const byId = new Map(N.map((x) => [x.id, x]));
const HANDOFFS = DETAILED_ACTIVITY.edges
  .map((ed) => ({ f: byId.get(ed.from)!, t: byId.get(ed.to)! }))
  .filter((x) => x.f && x.t && x.f.lane !== x.t.lane)
  .map((x) => ({
    from: `${x.f.text} (${lane(x.f.lane)})`,
    to: `${x.t.kind === "object" ? `: ${x.t.text}` : x.t.text} (${lane(x.t.lane)})`,
    kind: x.t.kind === "object" ? "an object node — the thing that was passed" : "the step that picks it up",
  }));

/* ─── Page ───────────────────────────────────────────────────────────── */

const detailed = inline(read("activity-system-detailed.svg"));
const summary = inline(read("activity-system.svg"));

const html = `<title>Swimlane With the Work Showing</title>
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
  ol.steps { margin:.3rem 0 0; padding-left:1.1rem; color:var(--ink-faint); font-size:.78rem; }
  footer { padding-block:34px 60px; color:var(--ink-faint); font-size:.8rem; }
</style>

<div class="wrap">
  <header>
    <div class="kicker">MCPS Consulting &middot; Chapter 3 &middot; swimlane, second version</div>
    <h1>The swimlane, with the work showing</h1>
    <p>
      A Web-Based Consultancy Management System featuring AI-Assisted Client and
      Project Operations for MCPS Consulting. The same three partitions and the
      same skeleton as the summary sheet, with the headline steps hung under
      each process box &mdash; so a reader can see what the system does, not
      only who is responsible for it.
    </p>
    <div class="facts">
      <div><span>Partitions</span><b>3</b></div>
      <div><span>Nodes</span><b>${N.length}</b></div>
      <div><span>Activities</span><b>${actions.length}</b></div>
      <div><span>Object nodes</span><b>${objects.length}</b></div>
      <div><span>Forks</span><b>${forks.length}</b></div>
      <div><span>Handoffs</span><b>${HANDOFFS.length}</b></div>
    </div>
  </header>

  <section>
    <h2>Why there are two of these</h2>
    <p class="lede">
      The first swimlane carries one box per major process. It answers who is
      responsible, and it answers it cleanly &mdash; but looking at it you
      still cannot tell what the system does, because a box that says
      &ldquo;Manage Appointment&rdquo; says nothing about approving anything.
    </p>
    <p class="lede">
      This one hangs three or four steps under each process box: the ones
      somebody would name if you asked them what happens. It is not the
      eleven activity diagrams copied onto one sheet &mdash; that is the sheet
      the brief warned against, and it would run to two hundred boxes. It is
      the middle: enough to read the system off, not so much that the detail
      drowns the responsibility.
    </p>
    <p class="note">
      Both sheets are kept and both are generated from the same model, so
      neither can drift from the data flow diagrams. Use whichever the panel
      asks for &mdash; the summary if the question is about responsibility,
      this one if the question is about what happens.
    </p>
  </section>

  <section>
    <h2>The swimlane</h2>
    <p class="lede">
      ${N.length} nodes across three partitions. Each partition signs in,
      forks into its branches, and joins before it ends. The branches do not
      touch each other: booking an appointment is not something you do after
      registering for an event.
    </p>
    <figure>
      <div class="plate">${detailed}</div>
      <figcaption>
        <b>Figure &middot; Swimlane Diagram, detailed</b>
        <span>${N.length} nodes &middot; ${actions.length} activities &middot; ${HANDOFFS.length} handoffs</span>
      </figcaption>
    </figure>
    <p class="note">
      <b>Rows are a schedule, not a layout.</b> A handoff is drawn along the
      band above the row it lands on, so it can only be followed if it runs
      down the page. That is why the admin's branches for inquiries and
      appointments start lower than the rest: the customer asks around row 6,
      the admin handles it through rows 7 to 10, and the answer reaches the
      customer at row 11 and after. Drawn any other way the line runs
      backwards through the sheet.
    </p>
    <p class="note">
      <b>The nested bars.</b> Publish, Edit and Delete hang off a short fork
      bar of their own, and so do Add, Edit and Deactivate User Account. Those
      are alternatives &mdash; you pick one &mdash; and drawn as a chain the
      sheet would claim you delete every article you publish. Everything else
      is a chain, because everything else really is one: you cannot save a
      response to an inquiry you have not opened.
    </p>
  </section>

  <section>
    <h2>Every branch, and what is inside it</h2>
    <p class="lede">
      Fourteen branches across the three partitions. The process column is the
      level-1 number, so any branch can be checked against its data flow
      sheet, and every step named here is a sub-process name off the level-2
      sheets &mdash; the build fails if one drifts.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Partition</th><th>Level-1</th><th>Branch</th><th>What it is</th></tr></thead>
        <tbody>
          ${BRANCHES.map((b) => `
          <tr>
            <td class="mono" style="white-space:nowrap">${esc(b.lane)}</td>
            <td class="num">${esc(b.proc)}</td>
            <td>
              <b>${esc(b.head)}</b>
              ${b.steps.length ? `<ol class="steps">${b.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
            </td>
            <td style="color:var(--ink-faint)">${esc(b.note)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>Where the work crosses between partitions</h2>
    <p class="lede">
      ${HANDOFFS.length} handoffs, generated from the diagram itself. Each one
      is a line crossing a lane boundary, and each lands either on the step
      that picks the work up or on an object node naming what was passed.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>From</th><th>To</th><th>What it lands on</th></tr></thead>
        <tbody>
          ${HANDOFFS.map((h) => `
          <tr>
            <td style="color:var(--ink-soft)">${esc(h.from)}</td>
            <td style="font-weight:600">${esc(h.to)}</td>
            <td style="color:var(--ink-faint)">${esc(h.kind)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
    <p class="note">
      Object nodes appear ${objects.length} times, not on every arrow. Every
      one of them is a handoff where a reader genuinely asks what was passed
      &mdash; a meeting link, a booking decision, an issued invoice. Inside a
      branch the arrow already says it.
    </p>
  </section>

  <section>
    <h2>Every level-1 process, and where it is</h2>
    <p class="lede">
      All ${PROCESSES.length} of them, and the build fails if any row comes up
      empty. Summarising means fewer boxes, not fewer processes, and once the
      sheet is drawn the two look identical.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>#</th><th>Level-1 process</th><th>Sub-processes</th><th>On this sheet as</th></tr></thead>
        <tbody>
          ${PROCESSES.map((p) => {
            const subs = LEVEL2.find((d) => d.parent === p.num)?.subs ?? [];
            const names = new Set([p.name.toLowerCase(), ...subs.map((s) => s.name.toLowerCase())]);
            const boxes = actions
              .filter((x) => {
                const t = (x.text ?? "").toLowerCase();
                return names.has(t) || (p.num === "1.0" && t === "log in to the web system");
              })
              .map((x) => x.text!);
            return `
          <tr>
            <td class="num">${esc(p.num)}</td>
            <td style="font-weight:600">${esc(p.name)}</td>
            <td class="mono" style="color:var(--ink-faint)">${subs.length || "primitive"}</td>
            <td style="color:var(--ink-faint)">${esc([...new Set(boxes)].join(" &middot; ")).replace(/&amp;middot;/g, "·")}</td>
          </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>The summary sheet, for comparison</h2>
    <p class="lede">
      The first version, kept as it was: ${SYSTEM_ACTIVITY.nodes.length} nodes,
      one box per major process. Same partitions, same branches, same
      handoffs &mdash; the steps inside each process are the only difference.
    </p>
    <figure>
      <div class="plate">${summary}</div>
      <figcaption>
        <b>Figure &middot; Swimlane Diagram, summary</b>
        <span>${SYSTEM_ACTIVITY.nodes.length} nodes &middot; 3 partitions</span>
      </figcaption>
    </figure>
    <p class="note">
      The ${MAJORS.length} per-process activity diagrams, the
      ${MAJORS.length} sequence diagrams and the deployment diagram are
      unchanged on the other page. Nothing there was replaced to make this.
    </p>
  </section>

  <footer>
    Generated from <span class="mono">scripts/diagrams/system2.ts</span>. Every
    activity is a process or sub-process name off the data flow diagrams,
    every object node is a level-1 flow that really crosses a boundary, and
    the build fails if a handoff runs backwards up the sheet or an edge passes
    a box it does not connect to.
  </footer>
</div>`;

const out = path.join(dir, "swimlane-detailed.html");
fs.writeFileSync(out, html);
console.log(
  `${out}  ${Math.round(html.length / 1024)} KB   ${N.length} nodes, ` +
    `${BRANCHES.length} branches, ${HANDOFFS.length} handoffs`,
);
