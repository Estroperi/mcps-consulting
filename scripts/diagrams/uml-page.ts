/**
 * Build the shareable page for the activity and sequence diagrams.
 *
 *   npx tsx scripts/diagrams/uml-page.ts
 *
 * Run uml-render.ts first — the SVGs are spliced in from public/diagrams
 * rather than pasted, so the page cannot drift from the model.
 *
 * Sya asked for a guide showing what connects to what, so she can follow
 * a diagram back to the sheet it came from and check it. That is the
 * trace table under each pair: every message numbered and pointed at its
 * sub-process and its data flow, and every lane and object node
 * explained once at the top rather than fifteen times.
 */

import fs from "node:fs";
import path from "node:path";
import { PROCESSES, STORES } from "./model";
import { LEVEL2 } from "./level2";
import { ACTIVITIES, SEQUENCES } from "./uml";
import { SYSTEM_SEQUENCE, SYSTEM_ACTIVITY } from "./system";

const dir = path.join(process.cwd(), "public", "diagrams");
const read = (f: string) => fs.readFileSync(path.join(dir, f), "utf8");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Put a diagram on the page at a size somebody can read.
 *
 * Shrinking everything to the width of the column is what made the type
 * unreadable: a sheet 2,500px wide squeezed into 1,100 divides its font
 * by more than two, and no amount of enlarging the font in the SVG
 * survives that, because the box grows with it. So a diagram narrower
 * than the column is stretched up to fill it — which makes its type
 * bigger, not smaller — and a wider one is left at its own size and
 * allowed to scroll sideways inside its frame.
 */
const FIT = 1100;

function inline(svg: string): string {
  const w = Number(/<svg[^>]*\bwidth="(\d+(?:\.\d+)?)"/.exec(svg)?.[1] ?? 0);
  const style =
    w > 0 && w <= FIT
      ? "width:100%;height:auto"
      : `width:${Math.round(w)}px;height:auto;max-width:none`;
  return svg.replace(/^<\?xml[^>]*\?>/, "").replace(/<svg /, `<svg style="${style}" `);
}

/* ─── The reading key ────────────────────────────────────────────────── */

const RULES = [
  {
    dfd: "External entity (CUSTOMER, ADMIN, ACCOUNTANT)",
    act: "A swimlane, in the same left-to-right order as the DFD",
    seq: "An actor lifeline, drawn as a stick figure",
  },
  {
    dfd: "The level-1 process itself",
    act: "The SYSTEM lane",
    seq: "The controller lifeline, named “: Process Name”",
  },
  {
    dfd: "Data store (D1 … D8)",
    act: "An object node in the DATA STORE lane",
    seq: "A lifeline, named “: Store Name”",
  },
  {
    dfd: "Sub-process (1.1, 1.2, …)",
    act: "An action in the SYSTEM lane, numbered and named exactly as on the sheet",
    seq: "A message, named the same way",
  },
  {
    dfd: "Flow from an entity into a sub-process",
    act: "An action “Submit …” in that entity's lane, then an object node carrying the flow's name",
    seq: "A call from the actor to the controller, with the flow in brackets",
  },
  {
    dfd: "Flow from a sub-process out to an entity",
    act: "An object node in that entity's lane, state [issued]",
    seq: "A return message, drawn dashed",
  },
  {
    dfd: "Store read (arrow from D-box to process)",
    act: "An object node in the DATA STORE lane, state [retrieved]",
    seq: "A call “read …”, then a dashed return carrying the data",
  },
  {
    dfd: "Store write (arrow from process to D-box)",
    act: "An object node in the DATA STORE lane, state [recorded]",
    seq: "A call “write …”",
  },
  {
    dfd: "Internal flow between two sub-processes",
    act: "An object node in the SYSTEM lane, state [passed]",
    seq: "A self-message on the controller",
  },
  {
    dfd: "A sub-process with two internal flows out of it",
    act: "A decision diamond, and the two flow names are the guards",
    seq: "The two messages, in sheet order",
  },
];

const NOTATION = [
  { sym: "●", what: "Initial node", note: "Where the process starts, in the lane of whoever moves first." },
  { sym: "◎", what: "Final node", note: "Where it ends." },
  { sym: "▭ rounded", what: "Action", note: "A step somebody performs. The system's steps carry their level-2 number." },
  { sym: "▭ square", what: "Object node", note: "Data in transit. Named “: Flow Name” with its state underneath — [entered], [retrieved], [recorded], [passed], [issued]." },
  { sym: "◇", what: "Decision", note: "A branch. Guards are in square brackets and are quoted off the level-2 sheet." },
  { sym: "│", what: "Swimlane", note: "Who is responsible. Entities first, then SYSTEM, then DATA STORE." },
];

/* ─── Reading the swimlane ───────────────────────────────────────────── */

const SYMBOLS = [
  {
    sym: "Partition",
    what: "The vertical lane, with the role's name at the top",
    note: "Who is responsible for everything inside it. Three, because the system has three kinds of user.",
  },
  {
    sym: "Initial node ●",
    what: "The filled circle at the top of each lane",
    note: "Where that role's work begins. Each partition has its own, because nobody waits for anybody else to sign in.",
  },
  {
    sym: "Fork",
    what: "The thick black bar under the sign-in step",
    note: "One incoming flow, several outgoing. Everything below it runs independently: the admin does not have to finish managing accounts before answering an inquiry. The bar is as wide as the branches it splits into, which is the only reason it is long.",
  },
  {
    sym: "Branch",
    what: "One column under the fork",
    note: "One activity, read straight down. Steps inside a branch do feed each other — you cannot approve a booking you have not looked at.",
  },
  {
    sym: "Join",
    what: "The thick black bar above the final node",
    note: "The mirror of the fork. Several incoming flows, one outgoing: the partition is finished when its branches are.",
  },
  {
    sym: "Action ▭",
    what: "Rounded rectangle",
    note: "A step. Every one is a process or sub-process name off the data flow diagrams, word for word.",
  },
  {
    sym: "Decision ◇",
    what: "Diamond",
    note: "A branch inside a branch. The guards in square brackets are quoted off the level-2 sheet.",
  },
  {
    sym: "Object node ▭",
    what: "Square-cornered rectangle",
    note: "Data in transit, named and with its state underneath. Only on handoffs between partitions — a rectangle after every step says data moved where the arrow already said it.",
  },
  {
    sym: "Handoff",
    what: "An arrow crossing a lane boundary",
    note: "One role passing something to another. Routed through the empty band between two rows so it never runs through a box.",
  },
  {
    sym: "Final node ◎",
    what: "The circle in a ring",
    note: "Where that partition's work ends.",
  },
];

const BRANCHES = [
  { lane: "Customer", proc: "2.0", what: "View Services Content", note: "Reading the public site. Subscribing to updates is a step inside it, not a branch of its own." },
  { lane: "Customer", proc: "3.0", what: "Submit Feedback", note: "One box. It is primitive on the DFD too." },
  { lane: "Customer", proc: "4.0", what: "Utilize AI Assistance and Send Inquiry", note: "The assistant answers where it can. Where it cannot, the same thread crosses to the admin and the reply comes back as an object node." },
  { lane: "Customer", proc: "5.0", what: "Register Event", note: "The meeting link arrives later, sent by the admin to everyone on the registrant list." },
  { lane: "Customer", proc: "6.0, 7.0", what: "Enroll Course → Send Payment", note: "A premium enrolment is not finished until it is paid for, and the payment crosses to the accountant." },
  { lane: "Customer", proc: "8.0", what: "Book an Appointment", note: "Its own branch, nothing to do with events. The decision comes back either way; the meeting link only if it was approved." },
  { lane: "Customer", proc: "9.0", what: ": Project Progress", note: "A branch that only receives. The customer does not start the engagement, so it does not hang off the fork." },
  { lane: "Customer", proc: "14.0", what: ": Issued Invoice", note: "The same: the accountant raises it, the customer reads it." },
  { lane: "Admin", proc: "11.0", what: "Manage Services Content", note: "Publishing, and the subscriber, registrant and enrollee lists that come back off it. The registrant list is what decides who the meeting link goes to." },
  { lane: "Admin", proc: "12.0", what: "Manage Inquiry", note: "Opens what the assistant could not answer, and the reply goes to the customer's inbox." },
  { lane: "Admin", proc: "13.0", what: "Manage Appointment", note: "The decision is emailed either way, with the reason when it is a refusal. The link only follows an approval." },
  { lane: "Admin", proc: "9.0", what: "Manage Project Lead", note: "The contract crosses to the accountant; the progress figure crosses to the customer. The AI summarizer sits inside this box, at 9.6." },
  { lane: "Admin", proc: "10.0", what: "Manage User Account", note: "Who can sign in." },
  { lane: "Accountant", proc: "14.0", what: "Manage Invoice and Payment", note: "Billed against the contract the admin shared. No verification step: the payment arrives already confirmed." },
  { lane: "Accountant", proc: "15.0", what: "Generate Sales Report", note: "Read from the ledger, handed over, nothing written back." },
];

/* ─── Per-process trace ──────────────────────────────────────────────── */

const storeName = (id: string) => STORES.find((s) => s.id === id)?.name ?? id;

type Row = { n: string; what: string; from: string };

function traceOf(parent: string): Row[] {
  const s = SEQUENCES.find((x) => x.parent === parent);
  const d = LEVEL2.find((x) => x.parent === parent);
  if (!s) return [];
  const rows: Row[] = [];
  for (const m of s.messages) {
    const sub = d?.subs.find((x) => x.num === m.sub);
    const where = sub ? `${sub.num} ${sub.name}` : `${m.sub} (level 1)`;
    const side =
      m.kind === "self"
        ? "internal step"
        : m.to.startsWith("D") || m.from.startsWith("D")
          ? `${storeName(m.to.startsWith("D") ? m.to : m.from)}`
          : m.kind === "return"
            ? "back to the actor"
            : "from the actor";
    rows.push({ n: String(m.n), what: esc(m.text), from: `${where} · ${side}` });
  }
  return rows;
}

/* ─── The page ───────────────────────────────────────────────────────── */

const sheets = PROCESSES.map((p) => {
  const act = ACTIVITIES.find((a) => a.parent === p.num);
  const seq = SEQUENCES.find((s) => s.parent === p.num);
  const d = LEVEL2.find((x) => x.parent === p.num);
  return {
    num: p.num,
    name: p.name,
    primitive: d?.primitive,
    subs: d?.subs.length ?? 0,
    activity: act ? inline(read(`activity-${p.num.replace(".", "-")}.svg`)) : null,
    sequence: seq ? inline(read(`sequence-${p.num.replace(".", "-")}.svg`)) : null,
    chained:
      !!d &&
      d.subs.length > 1 &&
      d.subs.every((x) => (x.down ?? []).length === 0),
    trace: traceOf(p.num),
  };
});

const sysActivity = inline(read("activity-system.svg"));
const sysSequence = inline(read("sequence-system.svg"));
const sysTrace = SYSTEM_SEQUENCE.map((m) => {
  const proc = PROCESSES.find((x) => x.num === m.proc);
  const side =
    m.from === "db" || m.to === "db"
      ? "Database"
      : m.kind === "return"
        ? "back to the actor"
        : "from the actor";
  return { n: String(m.n), what: m.text, from: `${m.proc} ${proc?.name ?? ""} · ${side}` };
});

const nAct = sheets.filter((s) => s.activity).length;
const nSeq = sheets.filter((s) => s.sequence).length;
const nMsg = SEQUENCES.reduce((a, s) => a + s.messages.length, 0);
const nNode = ACTIVITIES.reduce((a, x) => a + x.nodes.length, 0);

const html = `<title>MCPS Activity and Sequence</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">

<style>
  :root {
    --ground:#f6f2ea; --surface:#fffdf9; --ink:#241a12; --ink-soft:#5c4d3c;
    --ink-faint:#8a7862; --rule:#e2d8c6; --rule-soft:#efe8da;
    --maroon:#7c1d2e; --gold:#8a6416; --green:#2f6146;
    --shadow:0 1px 2px rgba(60,44,26,.05), 0 10px 30px -18px rgba(60,44,26,.28);
    --display:"Newsreader", Georgia, "Times New Roman", serif;
    --body:"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif;
    --mono:"IBM Plex Mono", ui-monospace, "Cascadia Code", monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --ground:#14100b; --surface:#1c1710; --ink:#f0e7d7; --ink-soft:#c0ae92;
      --ink-faint:#8e7d64; --rule:#3a2f20; --rule-soft:#2a2217;
      --maroon:#e29aab; --gold:#d7ae5f; --green:#8fc9a8;
      --shadow:0 1px 2px rgba(0,0,0,.5), 0 10px 34px -18px rgba(0,0,0,.85);
    }
  }
  :root[data-theme="dark"] {
    --ground:#14100b; --surface:#1c1710; --ink:#f0e7d7; --ink-soft:#c0ae92;
    --ink-faint:#8e7d64; --rule:#3a2f20; --rule-soft:#2a2217;
    --maroon:#e29aab; --gold:#d7ae5f; --green:#8fc9a8;
    --shadow:0 1px 2px rgba(0,0,0,.5), 0 10px 34px -18px rgba(0,0,0,.85);
  }

  * { box-sizing:border-box; }
  body {
    margin:0; background:var(--ground); color:var(--ink);
    font-family:var(--body); font-size:15px; line-height:1.62;
    -webkit-font-smoothing:antialiased;
  }
  .wrap { max-width:80rem; margin:0 auto; padding:3rem 1.5rem 5rem; }

  .mast { border-bottom:2px solid var(--ink); padding-bottom:1.5rem; }
  .eyebrow {
    font-family:var(--mono); font-size:.7rem; letter-spacing:.18em;
    text-transform:uppercase; color:var(--maroon); margin:0 0 .6rem;
  }
  h1 {
    font-family:var(--display); font-weight:600;
    font-size:clamp(2rem,4.6vw,3.1rem); line-height:1.08;
    letter-spacing:-.015em; margin:0; text-wrap:balance;
  }
  h1 em { font-style:italic; font-weight:400; color:var(--maroon); }
  .standfirst { margin:.9rem 0 0; max-width:62ch; font-size:1.06rem; color:var(--ink-soft); }

  .facts {
    display:flex; flex-wrap:wrap; gap:0 2.4rem; margin-top:1.6rem;
    padding-top:1.1rem; border-top:1px solid var(--rule-soft);
  }
  .fact { display:flex; flex-direction:column; gap:.1rem; }
  .fact dt {
    font-family:var(--mono); font-size:.66rem; letter-spacing:.14em;
    text-transform:uppercase; color:var(--ink-faint);
  }
  .fact dd { margin:0; font-family:var(--display); font-size:1.5rem; font-variant-numeric:tabular-nums; }

  section { margin-top:3.4rem; }
  h2 {
    font-family:var(--display); font-weight:600; font-size:1.6rem;
    letter-spacing:-.01em; margin:0 0 .35rem;
  }
  h3 {
    font-family:var(--display); font-weight:600; font-size:1.1rem;
    margin:2rem 0 .3rem;
  }
  .lede { margin:0 0 1.4rem; max-width:66ch; color:var(--ink-soft); }
  p { max-width:68ch; }

  .scroller { overflow-x:auto; }
  table { border-collapse:collapse; width:100%; font-size:.87rem; }
  th, td { text-align:left; vertical-align:top; padding:.55rem .8rem; border-bottom:1px solid var(--rule-soft); }
  th {
    font-family:var(--mono); font-size:.64rem; letter-spacing:.14em;
    text-transform:uppercase; color:var(--ink-faint); font-weight:500;
    border-bottom:1px solid var(--rule);
  }
  td.num { font-family:var(--mono); font-size:.78rem; color:var(--maroon); white-space:nowrap; width:2.6rem; }
  td.mono { font-family:var(--mono); font-size:.76rem; }
  .wide { min-width:46rem; }
  .sym { font-size:1.05rem; width:3rem; text-align:center; }

  /* The plates stay white in both themes: these go into the Word
     document and get printed in greyscale, and a diagram that inverted
     with the reader's theme would paste back wrong. */
  figure { margin:1.4rem 0 0; }
  .plate {
    background:#ffffff; border:1px solid var(--rule); border-radius:3px;
    box-shadow:var(--shadow); overflow-x:auto; padding:1.2rem;
  }
  .plate svg { display:block; }
  figcaption {
    display:flex; flex-wrap:wrap; align-items:baseline;
    justify-content:space-between; gap:.4rem 1.5rem;
    margin-top:.6rem; font-size:.83rem; color:var(--ink-faint);
  }
  figcaption b {
    font-family:var(--mono); font-weight:500; font-size:.68rem;
    letter-spacing:.12em; text-transform:uppercase; color:var(--ink-soft);
  }

  .pair { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:1.4rem; }
  @media (max-width:64rem) { .pair { grid-template-columns:1fr; } }

  .proc { margin-top:3.6rem; padding-top:2rem; border-top:1px solid var(--rule); }
  .proc-head { display:flex; flex-wrap:wrap; align-items:baseline; gap:.7rem; }
  .proc-num { font-family:var(--mono); font-size:.95rem; color:var(--maroon); }
  .proc-head h3 { margin:0; font-size:1.4rem; }
  .note {
    margin:.9rem 0 0; padding-left:.85rem; border-left:2px solid var(--gold);
    font-size:.89rem; color:var(--ink-faint); max-width:70ch;
  }
  details.trace { margin-top:1.3rem; }
  details.trace summary {
    font-family:var(--mono); font-size:.68rem; letter-spacing:.14em;
    text-transform:uppercase; color:var(--maroon); cursor:pointer;
  }
  details.trace .scroller { margin-top:.7rem; }

  .callout {
    margin:1.4rem 0 0; padding:1.1rem 1.3rem; background:var(--surface);
    border:1px solid var(--rule-soft); border-left:3px solid var(--maroon);
    border-radius:3px;
  }
  .callout p { margin:0 0 .6rem; }
  .callout p:last-child { margin:0; }

  footer {
    margin-top:4rem; padding-top:1.5rem; border-top:1px solid var(--rule);
    font-size:.88rem; color:var(--ink-faint);
  }
  code {
    font-family:var(--mono); font-size:.85em; background:var(--surface);
    border:1px solid var(--rule-soft); border-radius:2px; padding:.05em .3em;
  }
</style>

<div class="wrap">

  <header class="mast">
    <p class="eyebrow">MCPS Consulting &middot; activity and sequence &middot; MSYADD1</p>
    <h1>One swimlane and one sequence, for <em>the whole system</em>.</h1>
    <p class="standfirst">
      Three partitions &mdash; Customer, Admin, Accountant &mdash; and every
      activity the system supports on a single sheet, not split by process.
      Every action is a step the data flow diagrams name, and the trace under
      each diagram says which.
    </p>
    <dl class="facts">
      <div class="fact"><dt>Partitions</dt><dd>3</dd></div>
      <div class="fact"><dt>Activity nodes</dt><dd>${SYSTEM_ACTIVITY.nodes.length}</dd></div>
      <div class="fact"><dt>Object nodes</dt><dd>${SYSTEM_ACTIVITY.nodes.filter((x) => x.kind === "object").length}</dd></div>
      <div class="fact"><dt>Messages</dt><dd>${SYSTEM_SEQUENCE.length}</dd></div>
    </dl>
  </header>

  <section>
    <h2>Swimlane Activity Diagram</h2>
    <p class="lede">
      Three partitions, and every major process the system supports on one
      sheet. Each partition signs in, forks into its processes, and joins
      before it ends. One box per major process — the steps inside it are in
      that process's own activity diagram, and repeating them here would make
      this sheet a copy of all eleven of them. The branches do not touch each
      other.
    </p>
    <figure>
      <div class="plate">${sysActivity}</div>
      <figcaption>
        <b>Figure &middot; Swimlane Activity Diagram</b>
        <span>${SYSTEM_ACTIVITY.nodes.length} nodes, 3 partitions</span>
      </figcaption>
    </figure>
    <h3>What each symbol means</h3>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th></th><th>On the sheet</th><th>Means</th></tr></thead>
        <tbody>
          ${SYMBOLS.map((x) => `
          <tr>
            <td class="mono" style="white-space:nowrap">${esc(x.sym)}</td>
            <td class="mono" style="color:var(--ink-soft)">${esc(x.what)}</td>
            <td style="color:var(--ink-faint)">${esc(x.note)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    <h3>What each branch is</h3>
    <p class="lede">
      One box per major process, across the three partitions. The process column is the
      level-1 number, so any branch can be checked against its data flow sheet.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Partition</th><th>Process</th><th>The branch</th><th>What it is</th></tr></thead>
        <tbody>
          ${BRANCHES.map((b) => `
          <tr>
            <td class="mono" style="white-space:nowrap">${esc(b.lane)}</td>
            <td class="num">${esc(b.proc)}</td>
            <td class="mono" style="font-size:.72rem">${esc(b.what)}</td>
            <td style="color:var(--ink-faint)">${esc(b.note)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    <p class="note">
      Object nodes appear eight times, not on every arrow. Every one of them is
      a handoff between two partitions, where a reader genuinely asks what was
      passed. Inside a branch the arrow already says it.
    </p>
  </section>

  <section>
    <h2>Sequence Diagram</h2>
    <p class="lede">
      The same three actors, the web system, and the database. Every message
      is a level-1 data flow, numbered so the trace below can point at it.
      Solid arrows are calls, dashed are returns.
    </p>
    <figure>
      <div class="plate">${sysSequence}</div>
      <figcaption>
        <b>Figure &middot; Sequence Diagram</b>
        <span>${SYSTEM_SEQUENCE.length} messages, 5 lifelines</span>
      </figcaption>
    </figure>
    <p class="note">
      The eight data stores collapse into one Database lifeline. Eight columns
      of D-boxes would put the actors and the system so far apart that nothing
      could be read across the page, and each message already names the records
      that moved.
    </p>
    <details class="trace" open>
      <summary>Trace &mdash; where each message comes from</summary>
      <div class="scroller">
        <table class="wide">
          <thead><tr><th>#</th><th>Message</th><th>Comes from</th></tr></thead>
          <tbody>
            ${sysTrace.map((r) => `
            <tr>
              <td class="num">${esc(r.n)}</td>
              <td class="mono">${esc(r.what)}</td>
              <td style="color:var(--ink-faint)">${esc(r.from)}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </details>
  </section>

  <section>
    <h2>Why these cannot disagree with the DFDs</h2>
    <div class="callout">
      <p>
        The swimlane is laid out by hand, because which branches run in
        parallel and where one role hands to another is a composition decision
        no code can make. What is not hand-written is the vocabulary: every
        action on it has to be a process or sub-process name off the DFDs, and
        every object node a data flow that really crosses a boundary. The build
        checks both and fails if one drifts, which is what stops a renamed
        sub-process from quietly leaving the swimlane behind.
      </p>
      <p>
        The sequence diagram needs no such check: it is generated outright
        from level 1, one message per data flow, so it cannot say anything the
        DFD does not.
      </p>
    </div>
  </section>

  <section>
    <h2>The rules, once</h2>
    <p class="lede">
      Every diagram below follows these. Nothing is decided case by case.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>On the data flow diagram</th><th>Becomes, on the activity diagram</th><th>Becomes, on the sequence diagram</th></tr></thead>
        <tbody>
          ${RULES.map((r) => `
          <tr>
            <td>${esc(r.dfd)}</td>
            <td style="color:var(--ink-soft)">${esc(r.act)}</td>
            <td style="color:var(--ink-soft)">${esc(r.seq)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    <h3>Notation on the swimlanes</h3>
    <div class="scroller">
      <table>
        <thead><tr><th></th><th>Means</th><th></th></tr></thead>
        <tbody>
          ${NOTATION.map((n) => `
          <tr>
            <td class="sym">${esc(n.sym)}</td>
            <td class="mono">${esc(n.what)}</td>
            <td style="color:var(--ink-soft)">${esc(n.note)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    <h3>Two things worth knowing before you read them</h3>
    <p>
      <b>Object nodes carry a name and a state, never a yes or a no.</b> The
      name is the data flow's own name off the DFD, and the state is what the
      step just did to it. <code>: Login Credentials [entered]</code> is the
      customer's typing on its way in;
      <code>: Stored User Records [retrieved]</code> is the same row coming
      back out of D1. A bare [yes] tells a reader nothing about what moved.
    </p>
    <p>
      <b>Where a process has steps that do not feed each other, they are drawn
      in a line.</b> On the DFD, the admin's view, add, edit and deactivate are
      independent — no arrow runs between them. A fork is the more precise
      notation and it was tried first, but on a portrait swimlane the branches
      leave one node and land at four different depths in the same lane, so
      each drop crosses the targets above it. Chaining them costs one sentence
      of explanation and keeps the page readable. The order shown is
      illustrative; the figures that do this are marked.
    </p>
  </section>

  <section>
    <h2>Appendix &mdash; the same thing, one process at a time</h2>
    <p class="lede">
      Not part of the submission. The two diagrams above are the deliverable;
      these are the same content split by process, which is useful for
      checking one workflow against its level-2 sheet and nothing else. If a
      panel asks how one process works in detail, it is here.
    </p>

    ${sheets.map((s, i) => `
    <article class="proc">
      <div class="proc-head">
        <span class="proc-num">${esc(s.num)}</span>
        <h3>${esc(s.name)}</h3>
      </div>

      ${s.primitive ? `<p class="note">No level-2 sheet: ${esc(s.primitive)} The sequence diagram is built from the level-1 flows instead.</p>` : ""}
      ${s.chained ? `<p class="note">The ${s.subs} steps on this sheet are independent of one another on the data flow diagram. They are drawn in a line here; the order is illustrative.</p>` : ""}

      <div class="pair">
        ${s.activity ? `
        <figure>
          <div class="plate">${s.activity}</div>
          <figcaption>
            <b>Activity &middot; ${esc(s.num)}</b>
            <span>swimlane, portrait</span>
          </figcaption>
        </figure>` : `<div></div>`}

        ${s.sequence ? `
        <figure>
          <div class="plate">${s.sequence}</div>
          <figcaption>
            <b>Sequence &middot; ${esc(s.num)}</b>
            <span>${s.trace.length} messages</span>
          </figcaption>
        </figure>` : `<div></div>`}
      </div>

      ${s.trace.length ? `
      <details class="trace"${i === 0 ? " open" : ""}>
        <summary>Trace &mdash; where each message comes from</summary>
        <div class="scroller">
          <table class="wide">
            <thead><tr><th>#</th><th>Message</th><th>Comes from</th></tr></thead>
            <tbody>
              ${s.trace.map((r) => `
              <tr>
                <td class="num">${esc(r.n)}</td>
                <td class="mono">${r.what}</td>
                <td style="color:var(--ink-faint)">${esc(r.from)}</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </details>` : ""}
    </article>`).join("")}
  </section>

  <footer>
    <p>
      All ${nAct + nSeq} diagrams come from
      <code>scripts/diagrams/uml.ts</code>, which reads the same model as the
      data flow sheets, and are drawn by
      <code>scripts/diagrams/uml-render.ts</code>. <code>npm run diagrams</code>
      re-emits every diagram in the chapter and checks the geometry: no label
      wider than the box it sits in, no message wider than the arrow it labels,
      and no edge pointing at a node that is not on the page.
    </p>
    <p>
      Submit Feedback has no activity diagram for the same reason it has no
      level-2 sheet: one input, one write, no decision in between. It keeps a
      sequence diagram because two messages still have an order.
    </p>
  </footer>

</div>
`;

const out = path.join(dir, "uml-review.html");
fs.writeFileSync(out, html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB   ${nAct} activity, ${nSeq} sequence, ${nMsg} messages`);
