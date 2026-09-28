/**
 * Build the shareable page for the major-process diagram set.
 *
 *   npx tsx scripts/diagrams/major-page.ts
 *
 * Run major-render.ts and system-render.ts first — the SVGs are spliced
 * in from public/diagrams rather than pasted, so the page cannot drift
 * from the model it was drawn from.
 *
 * This is the sheet that answers the four requirements as they were
 * written: a separate activity diagram per major process, one swimlane
 * that summarises, sequence diagrams per major process with related
 * workflows combined and unrelated ones kept apart, and one deployment
 * diagram for the whole system.
 *
 * Everything narrative on this page is generated from the same model the
 * diagrams are, so a renamed step changes the prose too.
 */

import fs from "node:fs";
import path from "node:path";
import { MAJORS, SEQUENCE_SHEETS, type Major, type SequenceSheet } from "./major";
import { DEPLOYMENT, DEPLOYMENT_LEGEND } from "./deployment";
import { PROCESSES } from "./model";
import { LEVEL2 } from "./level2";
import { SYSTEM_ACTIVITY, coverageTable } from "./system";

const dir = path.join(process.cwd(), "public", "diagrams");
const read = (f: string) => fs.readFileSync(path.join(dir, f), "utf8");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Put a diagram on the page at a size somebody can read.
 *
 * Shrinking everything to the width of the column is what made the type
 * unreadable: a sheet 2,500px wide squeezed into 1,000 divides its font
 * by two and a half, and no amount of enlarging the font in the SVG
 * survives that, because the box grows with it. So a diagram narrower
 * than the column is stretched up to fill it — which makes its type
 * bigger, not smaller — and a diagram wider than the column is left at
 * its own size and allowed to scroll sideways inside its frame.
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

/** Wide sheets scroll; say so under the figure rather than leaving it to be found. */
const isWide = (svg: string) =>
  Number(/<svg[^>]*\bwidth="(\d+(?:\.\d+)?)"/.exec(svg)?.[1] ?? 0) > FIT;

const procName = (num: string) => PROCESSES.find((p) => p.num === num)?.name ?? num;

/* ─── What the brief asked for, and where it is answered ─────────────── */

const BRIEF = [
  {
    ask: "Identify the major processes of your system",
    done: `${MAJORS.length} of them, listed below with the level-1 processes each one covers.`,
  },
  {
    ask: "Create a separate Activity Diagram for each major process",
    done: `${MAJORS.length} activity diagrams, one per major process, each from a start node to an end node with its activities and decisions.`,
  },
  {
    ask: "Do not create separate diagrams for minor functions such as Add, Edit, Delete, Search, View or button actions",
    done: "None of these has a diagram of its own. Each appears as a branch inside the major process it belongs to — Add, Edit and Deactivate are three branches of one User Account Management diagram.",
  },
  {
    ask: "Create one overall Swimlane Diagram showing the major activities and who is responsible",
    done: "One sheet, three partitions, one box per major process. It names who does what and where the work crosses between them.",
  },
  {
    ask: "The Swimlane should summarize; it does not need to repeat every detailed step",
    done: `The swimlane carries ${SYSTEM_ACTIVITY.nodes.length} nodes for the whole system. The detailed steps live in the ${MAJORS.length} activity diagrams.`,
  },
  {
    ask: "Create Sequence Diagrams based on the identified major processes",
    done: `${SEQUENCE_SHEETS.length} sequence diagrams for ${MAJORS.length} major processes: one each, numbered to match, ${MAJORS[0].num} to ${MAJORS[MAJORS.length - 1].num}. Messages follow the activity diagram beside them, step for step.`,
  },
  {
    ask: "Related or continuous workflows may be combined; unrelated or independent ones must be separate",
    done: `${MAJORS.filter((m) => m.covers.length > 1).length} diagrams combine two level-1 processes, each because they are one continuous workflow with a handover in the middle. Invoicing and sales reporting stay apart even though both are the accountant's — the reason is given below.`,
  },
  {
    ask: "Create one Deployment Diagram for the entire system",
    done: "One, covering client device, network, application server, database server and every external service the processes talk to.",
  },
];

/* ─── Why the minor functions have no diagram ────────────────────────── */

const MINORS = [
  {
    fn: "Add / Edit / Delete",
    where: "Inside the major process that owns the record",
    eg: "MP-11 Manage User Account — Add, Edit and Deactivate are three branches off one decision, not three diagrams.",
  },
  {
    fn: "View / Search / Filter",
    where: "The first activity of the process that needs it",
    eg: "MP-10 Manage Content opens with View Subscriber and Feedback; there is no View Subscriber diagram.",
  },
  {
    fn: "Button actions (Save, Submit, Cancel)",
    where: "Not drawn at all",
    eg: "Save is what an activity does. Drawing it would put a box on the sheet for pressing a key.",
  },
  {
    fn: "Log In",
    where: "MP-02 Login",
    eg: "Signing in is a major process here because validation, role authentication and the password reset all hang off it. Registering is its own, MP-01 Register.",
  },
];

/* ─── Trace: what connects to what ───────────────────────────────────── */

type Row = { n: string; what: string; note: string };

function activityTrace(mp: Major): Row[] {
  const byId = new Map(mp.activity.nodes.map((n) => [n.id, n]));
  const rows: Row[] = [];
  for (const n of mp.activity.nodes) {
    if (n.kind !== "action") continue;
    const outs = mp.activity.edges.filter((e) => e.from === n.id);
    const ins = mp.activity.edges.filter((e) => e.to === n.id);
    const label = (id: string) => {
      const t = byId.get(id)!;
      return t.kind === "action"
        ? t.text!
        : t.kind === "decision"
          ? "a decision"
          : t.kind === "merge"
            ? "the merge"
            : t.kind === "end"
              ? "the end"
              : "the start";
    };
    const from = ins
      .map((e) => `${label(e.from)}${e.guard ? ` [${e.guard}]` : ""}`)
      .join(", ");
    const to = outs
      .map((e) => `${label(e.to)}${e.guard ? ` [${e.guard}]` : ""}`)
      .join(", ");
    rows.push({ n: n.text!, what: from || "—", note: to || "—" });
  }
  return rows;
}

function sequenceTrace(mp: Pick<Major, "sequence">): Row[] {
  const name = (id: string) => mp.sequence.lifelines.find((l) => l.id === id)?.name ?? id;
  return mp.sequence.messages.map((m, i) => ({
    n: String(i + 1),
    what: m.text,
    note:
      m.kind === "self"
        ? `${name(m.from)} to itself`
        : m.kind === "return"
          ? `${name(m.from)} → ${name(m.to)} (return)`
          : `${name(m.from)} → ${name(m.to)}`,
  }));
}

/* ─── What a deployment diagram needs, and why ───────────────────────── */

const DEPLOY_NEEDS = [
  {
    need: "Nodes — the devices and servers",
    why: "A node is a physical or virtual computing resource where software is deployed, and it is drawn as a box with depth. The depth is what stops it being read as an activity or a class.",
    here: `${DEPLOYMENT.nodes.length} nodes: the client device, the application server and the database server on the spine, and the payment gateway, the email service and the AI service under it.`,
  },
  {
    need: "A stereotype on each device",
    why: "<<device>> marks a machine the system is deployed on. The outside services carry none, the way the slides draw Payment Portal (Paypal): they are nodes, but nothing of ours is deployed on them.",
    here: "<<device>> on the client device, the application server and the database server, written in double angle brackets as the slides write it.",
  },
  {
    need: "Execution environments inside the nodes",
    why: "The platform that hosts and executes the software — a browser, a runtime, a database management system — sits inside the node it runs on. Drawn beside it, it would say nothing about where it runs.",
    here: "Web Browser / OS, Web Server / Node.js Runtime (Next.js), and the Database Management System, each nested in its own node.",
  },
  {
    need: "Artifacts, with the file they are",
    why: "An artifact is the physical software file deployed on a node, and it is drawn with its corner turned down. A node with no artifact says a machine exists but not what is on it.",
    here: "The web pages (.html / .css / .js), the web application (.js) and the mcps_consulting database (MySQL / MariaDB), each written on three lines as the slides write them.",
  },
  {
    need: "Components inside the application server",
    why: "A component is a modular part of the system that encapsulates behaviour and data, drawn with the component icon, as in the slides' Credit Card example. Without them the application server is a box that says nothing about what it does.",
    here: "Thirteen, one for each major process, MP-01 to MP-13, named as the paper names the processes — and under them <<Deployment Specification>> Authentication, as in the Credit Card example, which every request passes first.",
  },
  {
    need: "Actors, and the device they use",
    why: "The slides' Credit Card User has a dotted arrow to the Client PC. It says who is at the far end of the client device.",
    here: "The customer, the admin and the accountant, each with a dotted arrow to the client device.",
  },
  {
    need: "Communication paths between the nodes",
    why: "The lines are the point: they say what can reach what. A node with no path is unreachable, and a missing path is a missing integration.",
    here: `${DEPLOYMENT.links.length} paths, each labelled with its protocol.`,
  },
  {
    need: "A protocol on every path",
    why: "Without one, the reader cannot tell a database connection from a web request, and the panel will ask.",
    here: "HTTPS / Internet with the globe and Database Connection (TCP/IP) with the drum, as the slides draw them; SMTP and HTTPS / REST API from the application server to the email and AI services, and HTTPS from the client device to the payment gateway.",
  },
  {
    need: "The client, the internet, the application server and the database server",
    why: "This is the shape the requirement names: Client Device → Internet → Web / Application Server → Database Server. It is the spine of the diagram, and everything else hangs off it.",
    here: "One row of equal, tall nodes, left to right in that order, each with its picture at its foot, as in the slides' sample. The internet is the path between the first two, not a box — a network is a connection, not a machine software is deployed on.",
  },
  {
    need: "Outside services, shown as separate nodes",
    why: "Email, payment and the AI service are not inside the application. Drawing them inside would claim the team runs them; drawing them outside, connected, says what is true — the system depends on them and can fail when they do.",
    here: "Three, under the application server. It calls the email service and the AI service. The payment gateway is reached only from the client device: the customer pays GCash or Maya there and submits the reference number to the system, so the server never connects to it — as in the paper's Enroll Course sequence and the code.",
  },
  {
    need: "Consistency with the sequence diagrams",
    why: "If a sequence diagram has an : Email Service lifeline and the deployment diagram has no email service, one of the two is wrong.",
    here: "Every lifeline in the sequence set is a node here: : Web System is the application server, : Database the database server, and : Email Service, : AI Service and : Payment Gateway the three outside services. There is no file storage node: documents are kept in the database.",
  },
];

/* ─── Page ───────────────────────────────────────────────────────────── */

const sections = MAJORS.map((mp) => {
  const slug = mp.num.toLowerCase();
  const act = inline(read(`activity-${slug}.svg`));
  // A process whose interactions ride on another's sheet shows that
  // sheet's reference instead of a diagram of its own.
  const sheet: SequenceSheet | undefined = SEQUENCE_SHEETS.find((q) => q.key === slug);
  const host = mp.sequenceOn ? SEQUENCE_SHEETS.find((q) => q.majors.includes(mp.num)) : undefined;
  const seq = sheet ? inline(read(`sequence-${slug}.svg`)) : "";
  const covered = mp.covers.map((c) => `${c} ${procName(c)}`).join(", ");
  const shared = (mp.shares ?? []).map((c) => `${c} ${procName(c)}`).join(", ");
  const subs = mp.covers
    .flatMap((c) => LEVEL2.find((d) => d.parent === c)?.subs ?? [])
    .map((s) => `${s.num} ${s.name}`);

  return `
  <section id="${slug}">
    <h2>${esc(mp.num)} &middot; ${esc(mp.name)}</h2>
    <p class="lede">${esc(mp.what)}</p>
    <div class="facts">
      <div><span>Covers</span><b>${esc(covered)}</b></div>
      ${shared ? `<div><span>Borrows from</span><b>${esc(shared)}</b></div>` : ""}
      <div><span>Sub-processes behind it</span><b>${subs.length}</b></div>
    </div>
    ${mp.why ? `<p class="note"><b>${mp.covers.length > 1 ? "Why it is one diagram, not two." : "Why it is a diagram of its own."}</b> ${esc(mp.why)}</p>` : ""}

    <figure>
      <div class="plate">${act}</div>
      <figcaption>
        <b>Figure &middot; Activity Diagram, ${esc(mp.name)}</b>
        <span>${mp.activity.nodes.filter((n) => n.kind === "action").length} activities,
          ${mp.activity.nodes.filter((n) => n.kind === "decision").length} decisions</span>
      </figcaption>
    </figure>
    <h3>What connects to what</h3>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Activity</th><th>Reached from</th><th>Leads to</th></tr></thead>
        <tbody>
          ${activityTrace(mp).map((r) => `
          <tr>
            <td class="mono" style="white-space:nowrap">${esc(r.n)}</td>
            <td style="color:var(--ink-soft)">${esc(r.what)}</td>
            <td style="color:var(--ink-faint)">${esc(r.note)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    ${
      host
        ? `<p class="note"><b>Sequence diagram: drawn with ${esc(host.majors.filter((n) => n !== mp.num).join(", "))}.</b> ${esc(mp.sequenceWhy ?? "")} See the ${esc(host.num)} sheet under <a href="#${host.key}">${esc(host.majors[0])}</a>.</p>`
        : `
    ${sheet && sheet.majors.length > 1 ? `<p class="note"><b>One sequence diagram for ${esc(sheet.num)}.</b> ${esc(sheet.why ?? "")}</p>` : ""}
    <figure>
      <div class="plate">${seq}</div>
      <figcaption>
        <b>Figure &middot; Sequence Diagram, ${esc(sheet?.name ?? mp.name)}</b>
        <span>${sheet?.sequence.messages.length ?? 0} messages, ${sheet?.sequence.lifelines.length ?? 0} lifelines</span>
      </figcaption>
    </figure>
    ${
      (sheet?.sequence.fragments ?? []).length
        ? `<h3>Combined fragments</h3>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Fragment</th><th>Condition</th><th>Messages</th></tr></thead>
        <tbody>
          ${(sheet?.sequence.fragments ?? [])
            .map(
              (fr) => `
          <tr>
            <td class="mono" style="font-weight:700">${fr.kind}</td>
            <td style="color:var(--ink-soft)">[${esc(fr.guard)}]${
              (fr.elses ?? []).map((b) => ` &middot; [${esc(b.guard)}] from ${b.from}`).join("")
            }</td>
            <td class="mono">${fr.from}&ndash;${fr.to}</td>
          </tr>`,
            )
            .join("")}
        </tbody>
      </table>
    </div>

    <h3>Message by message</h3>`
        : `<h3>Message by message</h3>`
    }
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>#</th><th>Message</th><th>Between</th></tr></thead>
        <tbody>
          ${sequenceTrace(sheet ?? mp).map((r) => `
          <tr>
            <td class="num">${esc(r.n)}</td>
            <td class="mono" style="font-size:.72rem">${esc(r.what)}</td>
            <td style="color:var(--ink-faint)">${esc(r.note)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>`
    }
  </section>`;
}).join("");

const html = `<title>Major Process Diagrams</title>
<style>
  :root {
    --paper: #faf9f7; --card: #fff; --ink: #1a1715; --ink-soft: #4a423c;
    --ink-faint: #7b7069; --rule: #e4ded7; --accent: #6d1f2c; --accent-soft: #f3e9ea;
  }
  :root:not([data-theme="light"]) { }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --paper: #16130f; --card: #1e1a16; --ink: #f2ece4; --ink-soft: #c3b8ac;
      --ink-faint: #8e8377; --rule: #322b24; --accent: #d99aa6; --accent-soft: #2b1c20;
    }
  }
  :root[data-theme="dark"] {
    --paper: #16130f; --card: #1e1a16; --ink: #f2ece4; --ink-soft: #c3b8ac;
    --ink-faint: #8e8377; --rule: #322b24; --accent: #d99aa6; --accent-soft: #2b1c20;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--paper); color: var(--ink);
    font: 15px/1.62 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    padding-inline: 20px; padding-block: 0;
  }
  .wrap { max-width: 1040px; margin: 0 auto; }
  header { padding-block: 56px 34px; border-bottom: 2px solid var(--ink); }
  .kicker { font-size: .7rem; letter-spacing: .16em; text-transform: uppercase; color: var(--accent); font-weight: 700; }
  h1 { font-size: clamp(1.7rem, 4.4vw, 2.5rem); line-height: 1.14; margin: .32em 0 .3em; letter-spacing: -.018em; }
  header p { color: var(--ink-soft); margin: 0; max-width: 62ch; }
  section { padding-block: 40px; border-bottom: 1px solid var(--rule); }
  h2 { font-size: 1.32rem; margin: 0 0 .35em; letter-spacing: -.01em; }
  h3 { font-size: .78rem; letter-spacing: .12em; text-transform: uppercase; color: var(--ink-faint); margin: 30px 0 10px; }
  .lede { color: var(--ink-soft); margin: 0 0 18px; max-width: 68ch; }
  .note { background: var(--accent-soft); border-left: 3px solid var(--accent); padding: 12px 15px; margin: 18px 0; font-size: .9rem; color: var(--ink-soft); border-radius: 0 6px 6px 0; }
  .facts { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0 4px; }
  .facts > div { background: var(--card); border: 1px solid var(--rule); border-radius: 8px; padding: 8px 13px; }
  .facts span { display: block; font-size: .64rem; letter-spacing: .11em; text-transform: uppercase; color: var(--ink-faint); }
  .facts b { font-size: .84rem; font-weight: 600; }
  figure { margin: 22px 0; }
  .plate { background: #fff; border: 1px solid var(--rule); border-radius: 10px; padding: 14px; overflow-x: auto; }
  figcaption { display: flex; flex-wrap: wrap; gap: 6px 16px; justify-content: space-between; font-size: .78rem; color: var(--ink-faint); padding-top: 9px; }
  .scroller { overflow-x: auto; border: 1px solid var(--rule); border-radius: 10px; background: var(--card); }
  table { border-collapse: collapse; width: 100%; font-size: .82rem; }
  table.wide { min-width: 620px; }
  th { text-align: left; font-size: .66rem; letter-spacing: .1em; text-transform: uppercase; color: var(--ink-faint); padding: 10px 13px; border-bottom: 1px solid var(--rule); font-weight: 700; }
  td { padding: 9px 13px; border-bottom: 1px solid var(--rule); vertical-align: top; }
  tr:last-child td { border-bottom: 0; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .76rem; }
  .num { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: var(--accent); font-weight: 700; white-space: nowrap; }
  nav { display: flex; flex-wrap: wrap; gap: 7px; margin: 20px 0 0; }
  nav a { font-size: .76rem; text-decoration: none; color: var(--ink-soft); background: var(--card); border: 1px solid var(--rule); border-radius: 999px; padding: 5px 11px; }
  nav a:hover { border-color: var(--accent); color: var(--accent); }
  footer { padding-block: 34px 60px; color: var(--ink-faint); font-size: .8rem; }
</style>

<div class="wrap">
  <header>
    <div class="kicker">MCPS Consulting &middot; Chapter 3</div>
    <h1>Major Process Diagrams</h1>
    <p>
      A Web-Based Consultancy Management System featuring AI-Assisted Client and
      Project Operations for MCPS Consulting. Activity diagrams for each of the
      ${MAJORS.length} major processes, one swimlane for the whole system, a
      sequence diagram per major process, and one deployment diagram. Every
      sheet is generated from the same model as the data flow diagrams, so the
      names on it are the names on those.
    </p>
    <nav>
      <a href="#brief">The requirements</a>
      <a href="#majors">The major processes</a>
      <a href="#swimlane">Swimlane</a>
      ${MAJORS.map((m) => `<a href="#${m.num.toLowerCase()}">${esc(m.num)}</a>`).join("")}
      <a href="#deployment">Deployment</a>
    </nav>
  </header>

  <section id="brief">
    <h2>What was asked for, and where it is</h2>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>The requirement</th><th>How it is met</th></tr></thead>
        <tbody>
          ${BRIEF.map((b) => `
          <tr>
            <td style="color:var(--ink-soft)">${esc(b.ask)}</td>
            <td style="color:var(--ink-faint)">${esc(b.done)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    <h3>Why the minor functions have no diagram of their own</h3>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Function</th><th>Where it lives instead</th><th>Example</th></tr></thead>
        <tbody>
          ${MINORS.map((m) => `
          <tr>
            <td class="mono" style="white-space:nowrap">${esc(m.fn)}</td>
            <td style="color:var(--ink-soft)">${esc(m.where)}</td>
            <td style="color:var(--ink-faint)">${esc(m.eg)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section id="majors">
    <h2>The ${MAJORS.length} major processes</h2>
    <p class="lede">
      A major process is a workflow somebody sits down to do. The level-1
      column is what makes the set checkable: every one of the fifteen level-1
      processes is owned by exactly one major process, so nothing on the data
      flow diagrams is left without a diagram here.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>#</th><th>Major process</th><th>Level-1</th><th>What it is</th></tr></thead>
        <tbody>
          ${MAJORS.map((m) => `
          <tr>
            <td class="num">${esc(m.num)}</td>
            <td style="font-weight:600">${esc(m.name)}</td>
            <td class="mono" style="white-space:nowrap">${esc(m.covers.join(", "))}</td>
            <td style="color:var(--ink-faint)">${esc(m.what)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    <h3>Combined, and kept apart</h3>
    ${MAJORS.filter((m) => m.why).map((m) => `
    <p class="note"><b>${esc(m.num)} ${esc(m.name)}.</b> ${esc(m.why!)}</p>`).join("")}
  </section>

  <section id="swimlane">
    <h2>The overall Swimlane Diagram</h2>
    <p class="lede">
      One sheet for the whole system, three partitions, one box per major
      process. It answers who is responsible and where the work crosses
      between them — not how each process runs, which is what the
      ${MAJORS.length} activity diagrams below are for.
    </p>
    <figure>
      <div class="plate">${inline(read("activity-system.svg"))}</div>
      <figcaption>
        <b>Figure &middot; Overall Swimlane Diagram</b>
        <span>${SYSTEM_ACTIVITY.nodes.length} nodes, 3 partitions</span>
      </figcaption>
    </figure>
    <h3>The fork and the join, in plain words</h3>
    <p class="lede">
      The heavy black bar after Log In is a <b>fork</b>. It says: from here,
      all of these are available at once, and none of them waits for another.
      A customer who has signed in can browse content, enrol in a course or
      book an appointment in any order, or do only one and never touch the
      rest. That is the whole meaning of it — it is not a step, and nothing
      happens there.
    </p>
    <p class="lede">
      The bar before the end node is a <b>join</b>. It is the fork read
      backwards: the session is over once the work is done. It is drawn only
      so every branch has somewhere to finish; without it, eight arrows would
      run into one end node and the sheet would be unreadable.
    </p>
    <p class="note">
      This is why Book an Appointment is not drawn below Register Event any
      more. Both hang off the fork directly, side by side, because one does
      not follow the other. Chained, the diagram claimed you had to register
      for an event before you could book a consultation.
    </p>

    <h3>Every level-1 process, and the box that stands for it</h3>
    <p class="lede">
      Summarising means fewer boxes, not fewer processes, and once the sheet
      is drawn the two look identical. So here is the mapping, generated from
      the diagram itself: all ${coverageTable().length} level-1 processes and
      where each one appears. The build fails if any row comes up empty.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>#</th><th>Level-1 process</th><th>On the swimlane as</th></tr></thead>
        <tbody>
          ${coverageTable().map((r) => `
          <tr>
            <td class="num">${esc(r.num)}</td>
            <td style="font-weight:600">${esc(r.name)}</td>
            <td style="color:var(--ink-faint)">${esc(r.boxes.join(" &middot; ")).replace(/&amp;middot;/g, "·")}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </section>

  ${sections}

  <section id="deployment">
    <h2>The Deployment Diagram</h2>
    <p class="lede">
      One, for the entire system, drawn in the notation of the lecture slides.
      The top row is the spine the requirement names — Client Device, then the
      network, then the application server, then the database server — with
      the people who use it on the left and the outside services it calls
      underneath.
    </p>
    <figure>
      <div class="plate">${inline(read("deployment.svg"))}</div>
      <figcaption>
        <b>Figure &middot; Deployment Diagram</b>
        <span>${DEPLOYMENT.nodes.length} nodes, ${DEPLOYMENT.links.length} communication paths</span>
      </figcaption>
    </figure>

    <h3>What a deployment diagram needs</h3>
    <p class="lede">
      This is the part that is easiest to get wrong, because a deployment
      diagram looks like the other diagrams and answers a different question.
      The activity and sequence diagrams say what the system does and in what
      order. This one says nothing about behaviour at all: it says where the
      software sits and what can reach what.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>It needs</th><th>Why</th><th>On our sheet</th></tr></thead>
        <tbody>
          ${DEPLOY_NEEDS.map((d) => `
          <tr>
            <td style="font-weight:600">${esc(d.need)}</td>
            <td style="color:var(--ink-soft)">${esc(d.why)}</td>
            <td style="color:var(--ink-faint)">${esc(d.here)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    <h3>The UML symbols on the sheet</h3>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Symbol</th><th>What it means</th></tr></thead>
        <tbody>
          ${DEPLOYMENT_LEGEND.map((l) => `
          <tr>
            <td style="font-weight:600;white-space:nowrap">${esc(l.title)}</td>
            <td style="color:var(--ink-soft)">${esc(l.text)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    <h3>The nodes, what runs on them, and what is deployed</h3>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Node</th><th>Stereotype</th><th>Execution environment</th><th>Artifacts</th></tr></thead>
        <tbody>
          ${DEPLOYMENT.nodes.map((n) => {
            const envs = (n.envs ?? []).map((e) => e.name).join(" · ") || "—";
            const arts = [
              ...(n.envs ?? []).flatMap((e) => e.artifacts),
              ...(n.artifacts ?? []),
            ].map((a) => (a.detail ? `${a.name} ${a.detail}` : a.name));
            return `
          <tr>
            <td style="font-weight:600;white-space:nowrap">${esc(n.name)}</td>
            <td class="mono">${n.stereotype ? `&laquo;${esc(n.stereotype)}&raquo;` : "none (outside service)"}</td>
            <td style="color:var(--ink-soft)">${esc(envs)}</td>
            <td style="color:var(--ink-faint)">${arts.map(esc).join(" &middot; ")}</td>
          </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>

    <h3>How the system works, in the order the diagram reads</h3>
    <ol class="steps">
      ${DEPLOYMENT.steps.map((t) => `<li>${esc(t)}</li>`).join("")}
    </ol>

    <p class="note">
      One thing to be ready for at the defence: nothing reaches the database,
      the AI service or the email service except through the application
      server. That is deliberate, and it is the answer to &ldquo;how is the data
      protected&rdquo; — there is one door. The one path that does not go through
      it is the customer paying the gateway from their own device, and even
      then the payment counts only once the gateway confirms it to the
      application server.
    </p>
  </section>

  <footer>
    Generated from <span class="mono">scripts/diagrams/major.ts</span> and
    <span class="mono">scripts/diagrams/system.ts</span>. The activity nodes,
    the sequence messages and every table on this page come from the same
    model, and the build fails if an activity names a step the data flow
    diagrams do not have.
  </footer>
</div>`;

const out = path.join(dir, "major-diagrams.html");
fs.writeFileSync(out, html);
console.log(
  `${out}  ${Math.round(html.length / 1024)} KB   ${MAJORS.length} major processes, ` +
    `${MAJORS.length + SEQUENCE_SHEETS.length + 2} figures`,
);
