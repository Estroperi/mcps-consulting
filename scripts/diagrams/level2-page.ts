/**
 * Build the shareable review page for level 2.
 *
 *   npx tsx scripts/diagrams/level2-page.ts
 *
 * Run render.ts and render2.ts first — the SVGs are spliced in from
 * public/diagrams rather than pasted, so the page cannot drift from the
 * model the way a copied diagram would.
 *
 * The page answers, in order: whether levels 0 and 1 and the use case
 * diagram are sound, what has to change on the level-1 sheet, whether
 * Generate Sales Report has the right flows, which processes earn a
 * level 2 — and then walks every sheet step by step, because a diagram
 * says which data moves and not what the person typed to start it.
 */

import fs from "node:fs";
import path from "node:path";
import { PROCESSES, STORES, ENTITIES } from "./model";
import { LEVEL2, figureId, figureFile } from "./level2";
import { WALK } from "./walkthrough";

const dir = path.join(process.cwd(), "public", "diagrams");
const read = (f: string) => fs.readFileSync(path.join(dir, f), "utf8");

/** Strip the XML header and pin the SVG to its container's width. */
function inline(svg: string): string {
  return svg
    .replace(/^<\?xml[^>]*\?>/, "")
    .replace(/<svg /, '<svg style="width:100%;height:auto;max-width:100%" ');
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The walkthrough quotes flow names off the diagram. When a label is
 * edited in level2.ts and not here, the prose starts describing a system
 * that no longer exists — so every quoted name has to still be on the
 * sheet it claims to be on, or this build fails.
 */
function driftCheck(): string[] {
  const bad: string[] = [];
  for (const [id, walk] of Object.entries(WALK)) {
    const d = LEVEL2.find((x) => figureId(x) === id);
    const p = d && PROCESSES.find((x) => x.num === d.parent);
    if (!d || !p) {
      bad.push(`walkthrough ${id}: no such figure`);
      continue;
    }
    const names = new Set<string>();
    for (const f of [...p.left, ...p.right]) names.add(f.label);
    for (const s of d.subs) {
      for (const f of [...(s.left ?? []), ...(s.right ?? [])]) names.add(f.label);
      for (const l of s.down ?? []) names.add(l.label);
    }
    for (const step of walk.steps) {
      if (!names.has(step.flow)) {
        bad.push(`walkthrough ${id}: "${step.flow}" is not a flow on that sheet`);
      }
    }
  }
  for (const d of LEVEL2) {
    if (!WALK[figureId(d)]) bad.push(`${figureId(d)} has no walkthrough`);
  }
  return bad;
}

const problems = driftCheck();
for (const p of problems) console.log(`  x ${p}`);
if (problems.length) process.exit(1);

const level0 = inline(read("dfd-level0.svg"));
const level1 = inline(read("dfd-level1.svg"));

const sheets = LEVEL2.map((d) => ({
  ...d,
  proc: PROCESSES.find((x) => x.num === d.parent)!,
  walk: WALK[figureId(d)],
  svg: d.subs.length ? inline(read(figureFile(d))) : null,
}));

const drawn = sheets.filter((s) => s.svg).length;
const subCount = LEVEL2.reduce((n, d) => n + d.subs.length, 0);
const stepCount = Object.values(WALK).reduce((n, w) => n + w.steps.length, 0);
const flowCount = PROCESSES.reduce((n, p) => n + p.left.length + p.right.length, 0);

/* ─── The verdicts, in her order ─────────────────────────────────────── */

/* ─── Marking the sheets that came back ──────────────────────────────── */

const CORRECT = [
  "All eight level-1 edits are in.",
  "Shared Project Document now points out of the system, to the accountant.",
  "Registrant Details and Enrollee Details read from D4, where 5.3 and 6.4–6.5 wrote them.",
  "8.0 splits the D6 read into Available Slots and Current Status.",
  "9.0 writes five distinct things to D7 instead of Project Details five times.",
  "10.0 has three separate admin inputs, so 10.2 has something of its own to add.",
  "13.0 has Blocked Slot. 14.0 has Installment Schedule and Updated Invoice Balance.",
  "15.0 reads Enrollment Details from D4, and 6.0 reads Confirmed Payment from D5.",
  "New Enrollee and Selected Project both point the right way.",
];

const FINDINGS = [
  {
    kind: "numbering",
    where: "14.0 Manage Invoice and Payment",
    what: "The sub-processes are numbered 17.1, 17.2, 17.3, 17.4 and 17.6.",
    fix: "Renumber to 14.1 through 14.5. The old numbering also skips one — it runs 17.4 straight to 17.6 — so a reader counts five boxes and six numbers.",
  },
  {
    kind: "numbering",
    where: "12.0 Manage Inquiry",
    what: "The middle box reads 13.2 Save Response.",
    fix: "Should be 12.2. It is on both versions you sent.",
  },
  {
    kind: "numbering",
    where: "13.0 Manage Appointment",
    what: "The store is labelled D8 Appointment Records.",
    fix: "Should be D6. D8 is Invoice Records, and it is on the sheet directly below this one, so the two will be read together.",
  },
  {
    kind: "label",
    where: "9.5",
    what: "The box reads UPDATE PROJECTS PROGRESS.",
    fix: "UPDATE PROJECT PROGRESS. One project, one progress figure.",
  },
  {
    kind: "label",
    where: "9.8",
    what: "It reads Issued Details from D8.",
    fix: "The flow is called Invoice Details on level 1. As drawn, the two levels name the same arrow differently, which is exactly the check a panel runs.",
  },
  {
    kind: "label",
    where: "6.1 to 6.2",
    what: "The internal flow is labelled Content List.",
    fix: "Course List. Content List is already the customer's output from 2.0, and two different things sharing a name is the kind of thing that gets pulled on.",
  },
  {
    kind: "label",
    where: "1.5",
    what: "It writes Update Password to D1.",
    fix: "Updated Password, to sit with Updated User Records, Updated Content Details and Updated Appointment Details. Everywhere else the write is named for the state it leaves behind.",
  },
  {
    kind: "label",
    where: "Sheet titles",
    what: "PROCESS 1: LOGIN, and PROCESS 4: UTILIZE AI ASSISTANCE.",
    fix: "LOG IN is two words on level 1, and process 4 is UTILIZE AI ASSISTANCE AND SEND INQUIRY. A title that drops half the process name reads as though the other half was cut.",
  },
  {
    kind: "balance",
    where: "Level 1, process 11.0",
    what: "It writes only Content Details to D2, but 11.2 Edit Content and 11.3 Delete Content both write Updated Content Details.",
    fix: "Add Updated Content Details as a second write to D2 on level 1. This is the only place the two levels actually disagree.",
  },
  {
    kind: "missing",
    where: "15.0 Generate Sales Report",
    what: "There is no level-2 sheet for it.",
    fix: "It has one below: 15.1 Select Report Period, 15.2 Compile Sales Data, 15.3 Generate Sales Report.",
  },
  {
    kind: "missing",
    where: "3.0 Submit Feedback",
    what: "No sheet, which is correct.",
    fix: "Say so in one line in the paper rather than leaving a gap in the figure numbers. A missing figure and a deliberate omission look identical otherwise.",
  },
  {
    kind: "optional",
    where: "1.6 Register New Account",
    what: "It writes New Account Data to D1 but never reads it.",
    fix: "Nothing on the sheet checks the email is not already taken. Level 1 already carries Stored User Records, so adding the read costs nothing and closes the question before it is asked.",
  },
];

const VERDICTS = [
  {
    on: "Level 0",
    call: "Sound. Ship it.",
    body:
      "Three entities, one system box, and every flow crossing the boundary exactly once. Dropping Visitor was right: a visitor is a customer who has not signed in yet, and modelling them separately meant duplicating half the customer's flows. Dropping Email Service was right for a different reason — email is how a message travels, not a party that receives it, and a panel will ask why SMS is not on the diagram too.",
    fix:
      "One addition. Registration Details and New Account Data have to cross the boundary somewhere, and with Register gone they had nowhere to be. They are on Log In now.",
  },
  {
    on: "Level 1",
    call: "Sound, with nine label fixes.",
    body:
      "The merges hold up. Combining the assistant with Send Inquiry describes what the customer actually does, which is keep typing in the same thread. Folding View Project Lead into Manage Project Lead is right because the customer's view was never a separate transformation, only the same records read by someone with less authority over them. One store for enrolments and event registrations is defensible: they differ by service type, not by attributes, and two stores would have meant two of every flow.",
    fix:
      "What needed changing was mostly labels — the same words used for two different flows, which is the easiest thing for a panel to pull on. The full list is below.",
  },
  {
    on: "Use case diagram",
    call: "Sound. One arrow to turn around.",
    body:
      "Register as an <<extend>> of Log In is correct — the panel was right, nobody registers on every login. Subscribe to Update and Submit Feedback extending View Services Content match where they actually happen in the interface. Check Availability and Select Slot as <<include>> on Book an Appointment is right too: you cannot book without doing both.",
    fix:
      "Send Payment extending Enroll Course is drawn as an arrow from Enroll Course up to Send Payment. An <<extend>> arrow points from the extension to the base use case, so it should run from Send Payment to Enroll Course. Same relationship, arrow the other way.",
  },
];

const L1_EDITS = [
  {
    p: "1.0 Log In",
    change: "Add Registration Details in from Customer, and New Account Data out to D1.",
    why: "Register stopped being a process, but the data it moved did not stop crossing the boundary. Without these, nothing on the diagram ever creates a user.",
  },
  {
    p: "6.0 Enroll Course",
    change: "Add Confirmed Payment, read from D5.",
    why: "A premium course opens when the money has landed. Without this read, 6.5 has no way to know, and the only alternative is a second till inside Enroll Course.",
  },
  {
    p: "8.0 Book an Appointment",
    change: "Split the D6 read in two: Available Slots and Current Status.",
    why: "Checking what is free and checking your own booking are different reads. The old sheet called both of them Current Status.",
  },
  {
    p: "9.0 Manage Project Lead",
    change:
      "Turn the accountant's Shared Project Document arrow around so it points out of the system. Replace the single Project Details write to D7 with five: Project Details, Document Details, Meeting Plan Records, Attendance Details, Updated Project Status.",
    why: "The admin attaches the contract when the lead is opened; the accountant receives a copy and bills against it. And this is the process that changed most, so five admin steps all writing Project Details would say nothing about what any of them does.",
  },
  {
    p: "10.0 Manage User Account",
    change: "Split Account Update into New Account Details, Account Update and Deactivation Request. Add New User Account as a second write to D1.",
    why: "Adding, editing and deactivating are three different inputs, and 10.2 needs an input of its own or it has nothing to add.",
  },
  {
    p: "11.0 Manage Services Content",
    change:
      "Move Registrant Details and Enrollee Details to read from D4, not D2. Add Selected Content in, and Updated Content Details out to D2.",
    why: "5.0 and 6.0 write registrants and enrollees to D4. A list read from a different store than it was written to is the single easiest inconsistency for a panel to find.",
  },
  {
    p: "12.0 Manage Inquiry",
    change: "Add Inquiry Response out to Customer, and the same flow to Customer on level 0.",
    why: "This is the one that answers your Send Email question. Keeping the sending step means the reply crosses the system boundary, and the two levels above have to carry it.",
  },
  {
    p: "13.0 Manage Appointment",
    change: "Add Blocked Slot as an input from Admin.",
    why: "Blocking out a slot is not an approval decision — nobody asked for it.",
  },
  {
    p: "14.0 Manage Invoice and Payment",
    change: "Add Installment Schedule in from Accountant, and Updated Invoice Balance out to D8.",
    why: "The instalment schedule is its own input, and settling an invoice is a different write from drafting one.",
  },
  {
    p: "15.0 Generate Sales Report",
    change: "Add Enrollment Details, read from D4.",
    why: "See the section on the sales report below.",
  },
];

const OLD_MAP = [
  { old: "1.1–1.5 Register", now: "1.1 Enter Registration Details and 1.2 Confirm Email Address, inside Log In", kind: "moved" },
  { old: "2.1–2.5 Login", now: "1.3 Enter Login Credentials, with the reset as 1.4–1.6", kind: "kept" },
  { old: "4.1–4.3 Utilize AI Assistance", now: "4.1 Ask AI Assistance — the assistant reads, searches and answers inside it", kind: "kept" },
  { old: "5.1–5.3 Register Event", now: "5.1 View Events, 5.2 Select Event, 5.3 Submit Event Registration", kind: "kept" },
  { old: "6.1–6.5, 6.7 Enroll Course", now: "6.1–6.5, the customer's five steps", kind: "kept" },
  { old: "6.6 Send Payment", now: "Deleted — that is 7.0's work", kind: "gone" },
  { old: "7.1–7.3 Send Payment", now: "7.1 Check Payment Amount, 7.2 Pay Online", kind: "kept" },
  { old: "7.3 → Accountant", now: "Deleted — nobody approves the payment", kind: "gone" },
  { old: "8.1–8.4 Book an Appointment", now: "8.1–8.4, named as the activity diagram names them", kind: "kept" },
  { old: "10.1–10.3 View Project Lead", now: "9.8–9.10, inside Manage Project Lead", kind: "moved" },
  { old: "11.1–11.4 Manage User Account", now: "10.1–10.6, the admin's six steps", kind: "kept" },
  { old: "12.1, 12.6–12.9 Manage Services Content", now: "11.1–11.6", kind: "kept" },
  { old: "12.2 Notify Subscriber", now: "Deleted with the Email Service entity", kind: "gone" },
  { old: "12.4 Send Meeting Link", now: "11.4 Send Meeting Link by Email", kind: "kept" },
  { old: "13.1–13.3 Manage Appointment", now: "13.1–13.7, the admin's six steps and Block Schedule", kind: "kept" },
  { old: "13.2 → Customer", now: "13.4 and 13.6 email the decision; 8.4 still shows it", kind: "kept" },
  { old: "14.1–14.2 Manage Inquiry", now: "12.1 View Inquiry, 12.2 Send Inquiry Response", kind: "kept" },
  { old: "14.3 Send Email", now: "Inside 12.2 — the reply goes out by email", kind: "moved" },
  { old: "15.1–15.3 Manage Project Lead", now: "9.1–9.7, the admin's steps around the meeting plan", kind: "moved" },
  { old: "17.1 View Contract", now: "Deleted — the contract arrives through 9.2", kind: "gone" },
  { old: "17.2, 17.3, 17.4, 17.6", now: "14.1, 14.2, 14.3, 14.4", kind: "kept" },
  { old: "17.5 Encode Cash and Online Payment", now: "14.5 and 14.6, the accountant's two encode steps", kind: "kept" },
  { old: "17.7 View Invoice", now: "9.10 View Issued Invoice, where the customer already is", kind: "moved" },
  { old: "— (none)", now: "2.1–2.3 View Services Content, new sheet", kind: "new" },
  { old: "— (none)", now: "15.1–15.2 Generate Sales Report, new sheet", kind: "new" },
];

/* ─── The page ───────────────────────────────────────────────────────── */

const html = `<title>MCPS Level 2 Processes</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">

<style>
  :root {
    --ground:     #f6f2ea;
    --surface:    #fffdf9;
    --ink:        #241a12;
    --ink-soft:   #5c4d3c;
    --ink-faint:  #8a7862;
    --rule:       #e2d8c6;
    --rule-soft:  #efe8da;
    --maroon:     #7c1d2e;
    --gold:       #8a6416;
    --green:      #2f6146;
    --shadow:     0 1px 2px rgba(60,44,26,.05), 0 10px 30px -18px rgba(60,44,26,.28);
    --display: "Newsreader", Georgia, "Times New Roman", serif;
    --body: "IBM Plex Sans", ui-sans-serif, system-ui, sans-serif;
    --mono: "IBM Plex Mono", ui-monospace, "Cascadia Code", monospace;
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

  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--ground); color: var(--ink);
    font-family: var(--body); font-size: 15px; line-height: 1.62;
    -webkit-font-smoothing: antialiased;
  }
  .wrap { max-width: 78rem; margin: 0 auto; padding: 3rem 1.5rem 5rem; }

  .mast { border-bottom: 2px solid var(--ink); padding-bottom: 1.5rem; }
  .eyebrow {
    font-family: var(--mono); font-size: .7rem; letter-spacing: .18em;
    text-transform: uppercase; color: var(--maroon); margin: 0 0 .6rem;
  }
  h1 {
    font-family: var(--display); font-weight: 600;
    font-size: clamp(2rem, 4.6vw, 3.1rem); line-height: 1.08;
    letter-spacing: -.015em; margin: 0; text-wrap: balance;
  }
  h1 em { font-style: italic; font-weight: 400; color: var(--maroon); }
  .standfirst { margin: .9rem 0 0; max-width: 62ch; font-size: 1.06rem; color: var(--ink-soft); }

  .facts {
    display: flex; flex-wrap: wrap; gap: 0 2.4rem; margin-top: 1.6rem;
    padding-top: 1.1rem; border-top: 1px solid var(--rule-soft);
  }
  .fact { display: flex; flex-direction: column; gap: .1rem; }
  .fact dt {
    font-family: var(--mono); font-size: .66rem; letter-spacing: .14em;
    text-transform: uppercase; color: var(--ink-faint);
  }
  .fact dd { margin: 0; font-family: var(--display); font-size: 1.5rem; font-variant-numeric: tabular-nums; }

  section { margin-top: 3.4rem; }
  h2 {
    font-family: var(--display); font-weight: 600; font-size: 1.6rem;
    letter-spacing: -.01em; margin: 0 0 .35rem;
  }
  .lede { margin: 0 0 1.5rem; max-width: 66ch; color: var(--ink-soft); }
  p { max-width: 68ch; }

  .verdict {
    border-top: 1px solid var(--rule-soft); padding: 1.5rem 0;
    display: grid; grid-template-columns: 13rem 1fr; gap: 0 1.6rem;
  }
  .verdict:last-child { border-bottom: 1px solid var(--rule-soft); }
  .verdict-on { font-family: var(--display); font-size: 1.2rem; }
  .verdict-call {
    display: inline-block; margin-top: .3rem; font-family: var(--mono);
    font-size: .72rem; letter-spacing: .06em; color: var(--green);
  }
  .verdict p { margin: 0 0 .7rem; color: var(--ink-soft); }
  .verdict .fix {
    margin: 0; padding-left: .85rem; border-left: 2px solid var(--gold);
    font-size: .92rem; color: var(--ink-faint);
  }
  @media (max-width: 46rem) { .verdict { grid-template-columns: 1fr; gap: .5rem; } }

  .scroller { overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; font-size: .88rem; }
  th, td { text-align: left; vertical-align: top; padding: .6rem .8rem; border-bottom: 1px solid var(--rule-soft); }
  th {
    font-family: var(--mono); font-size: .66rem; letter-spacing: .14em;
    text-transform: uppercase; color: var(--ink-faint); font-weight: 500;
    border-bottom: 1px solid var(--rule);
  }
  td.num { font-family: var(--mono); font-size: .8rem; color: var(--maroon); white-space: nowrap; }
  td.subs { font-family: var(--mono); font-size: .74rem; color: var(--ink-soft); line-height: 1.7; }
  .wide { min-width: 46rem; }
  tr.prim td { color: var(--ink-faint); font-style: italic; }

  .tag {
    display: inline-block; margin-left: .5rem; padding: .05rem .45rem;
    font-family: var(--mono); font-size: .6rem; letter-spacing: .1em;
    text-transform: uppercase; border-radius: 2px;
    border: 1px solid var(--rule); color: var(--ink-faint);
  }
  .tag.gone { color: var(--maroon); border-color: var(--maroon); }
  .tag.new  { color: var(--green); border-color: var(--green); }
  .tag.moved{ color: var(--gold); border-color: var(--gold); }

  /* ── Diagram plates ─────────────────────────────────────────── */
  /* Always white with black ink, in both themes. These go into the
     Word document and get printed in greyscale; a diagram that
     inverted with the reader's theme would paste back wrong. */
  figure { margin: 1.6rem 0 0; }
  .plate {
    background: #ffffff; border: 1px solid var(--rule); border-radius: 3px;
    box-shadow: var(--shadow); overflow-x: auto; padding: 1.4rem;
  }
  .plate svg { display: block; }
  figcaption {
    display: flex; flex-wrap: wrap; align-items: baseline;
    justify-content: space-between; gap: .4rem 1.5rem;
    margin-top: .7rem; font-size: .84rem; color: var(--ink-faint);
  }
  figcaption b {
    font-family: var(--mono); font-weight: 500; font-size: .7rem;
    letter-spacing: .12em; text-transform: uppercase; color: var(--ink-soft);
  }

  /* ── One process, walked through ────────────────────────────── */
  .proc { margin-top: 3.6rem; padding-top: 2rem; border-top: 1px solid var(--rule); }
  .proc-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: .7rem; }
  .proc-num {
    font-family: var(--mono); font-size: .95rem; color: var(--maroon);
  }
  .proc-head h3 {
    margin: 0; font-family: var(--display); font-weight: 600; font-size: 1.45rem;
  }
  .opens {
    margin: .7rem 0 0; font-family: var(--display); font-size: 1.1rem;
    line-height: 1.5; color: var(--ink-soft); max-width: 68ch;
  }
  .ends {
    margin: 1.2rem 0 0; padding-left: .9rem; border-left: 3px solid var(--maroon);
    font-size: .95rem; max-width: 68ch;
  }
  .sheet-note {
    margin: 1rem 0 0; padding-left: .85rem; border-left: 2px solid var(--gold);
    font-size: .9rem; color: var(--ink-faint); max-width: 70ch;
  }
  .steps { margin-top: 1.5rem; }
  .steps table { font-size: .86rem; }
  .steps td.step-n {
    font-family: var(--mono); font-size: .72rem; color: var(--ink-faint);
    width: 2.2rem; padding-right: 0;
  }
  .steps td.step-from {
    font-family: var(--mono); font-size: .74rem; color: var(--ink-soft);
    width: 11rem; line-height: 1.5;
  }
  .steps td.step-flow { width: 12rem; }
  .steps td.step-flow span {
    display: inline-block; font-family: var(--mono); font-size: .74rem;
    padding: .1rem .4rem; border: 1px solid var(--rule); border-radius: 2px;
    background: var(--surface); color: var(--ink);
  }
  .steps td.step-does { color: var(--ink-soft); }
  .steps .wide { min-width: 44rem; }

  .callout {
    margin: 1.4rem 0 0; padding: 1.1rem 1.3rem; background: var(--surface);
    border: 1px solid var(--rule-soft); border-left: 3px solid var(--maroon);
    border-radius: 3px;
  }
  ul.ok { margin: 0; padding-left: 1.1rem; max-width: 70ch; color: var(--ink-soft); }
  ul.ok li { margin: .3rem 0; }

  .callout p { margin: 0 0 .6rem; }
  .callout p:last-child { margin: 0; }

  footer {
    margin-top: 4rem; padding-top: 1.5rem; border-top: 1px solid var(--rule);
    font-size: .88rem; color: var(--ink-faint);
  }
  code {
    font-family: var(--mono); font-size: .85em; background: var(--surface);
    border: 1px solid var(--rule-soft); border-radius: 2px; padding: .05em .3em;
  }
</style>

<div class="wrap">

  <header class="mast">
    <p class="eyebrow">MCPS Consulting &middot; paper diagrams &middot; revision 3</p>
    <h1>Level 2, rebuilt and <em>walked through</em>.</h1>
    <p class="standfirst">
      Every level-1 process decomposed or explicitly left alone, with the old
      sub-process names kept wherever the step survived &mdash; and every sheet
      read out step by step: who types what, which arrow it becomes, and what
      the box on the other end does with it.
    </p>
    <p class="standfirst">
      <b>Revised 27 September, from the user's point of view.</b> Every bubble
      is now a step the customer, the admin or the accountant performs, named
      as it is on the team's activity diagrams; the system's validating and
      saving happen inside the step they serve. The sheets and walkthroughs
      below are this revision. The markings further down are the September
      review of the sheets sent back then, kept as they were.
    </p>
    <dl class="facts">
      <div class="fact"><dt>Level-1 processes</dt><dd>${PROCESSES.length}</dd></div>
      <div class="fact"><dt>Level-2 sheets</dt><dd>${drawn}</dd></div>
      <div class="fact"><dt>Sub-processes</dt><dd>${subCount}</dd></div>
      <div class="fact"><dt>Steps explained</dt><dd>${stepCount}</dd></div>
      <div class="fact"><dt>Corrections</dt><dd>${FINDINGS.length}</dd></div>
      <div class="fact"><dt>Data stores</dt><dd>${STORES.length}</dd></div>
      <div class="fact"><dt>Level-1 flows</dt><dd>${flowCount}</dd></div>
    </dl>
  </header>

  <section>
    <h2>How to read these</h2>
    <p class="lede">
      The drawing changed as well as the content. Every flow now has a line of
      its own from end to end, drawn at the same proportions as the sheets
      already in the paper.
    </p>
    <p>
      The first version gave each entity one vertical trunk and hung all its
      flows off it as stubs. That is what made it unreadable: at the first
      junction a flow stops being its own line, so you cannot follow
      &ldquo;Attendance Record&rdquo; from the admin to the box it feeds. Lines
      still cross &mdash; unavoidable, and the hand-drawn sheets cross too
      &mdash; but no two lines run along each other any more. Pick any label
      and you can trace it in both directions with a finger.
    </p>
    <p>
      Left to right on every sheet: external entities, a channel gutter, the
      labels, the process boxes, then the same three mirrored out to the data
      stores. Labels sit above their own line and end flush against the process
      box, so they read as one column. Arrows point the way the data travels. A
      labelled line running straight down between two process boxes is an
      internal flow &mdash; data moving inside the parent process, which is the
      only kind of flow level 1 cannot show.
    </p>
  </section>

  <section>
    <h2>Can Send Email be a process?</h2>
    <p class="lede">Yes. But not as you have drawn it.</p>
    <div class="callout">
      <p>
        The panel's objection was to Email Service sitting on the boundary as
        though it were a party to the system. It is not one &mdash; it is a
        channel the system uses, the same way the database is. Sending the
        reply, on the other hand, is a real step that really happens, and a
        step is a process. It belongs at level 2 for the same reason the password
        reset does: level 1 is too coarse to carry it.
      </p>
      <p>
        <b>What is wrong with the version you drew.</b> 12.3 Send Email takes
        Addressed Inquiry in and emits nothing. A process with an input and no
        output is a black hole, and it is the first thing anyone checks on a
        DFD. As drawn it says the reply is written, handed to a box, and never
        arrives anywhere.
      </p>
      <p>
        <b>Two fixes, and you need both.</b> Give it an output arrow to
        CUSTOMER labelled Inquiry Response &mdash; that is where the email
        actually goes, and the customer is already an entity, so no new box
        appears. Then add the same Inquiry Response to 12.0 on level 1 and to
        CUSTOMER on level 0, or level 2 will be carrying a flow the levels
        above it do not have.
      </p>
      <p>
        <b>And rename it.</b> Call it <b>SEND RESPONSE</b>, not SEND EMAIL.
        Naming the channel is precisely what put Email Service on the boundary,
        and the moment the box says EMAIL somebody asks where SMS is. Naming
        the act closes that. The version below folds the close into it as well,
        because an inquiry leaves the open list when the answer goes out, not
        at some later moment nobody performs.
      </p>
    </div>
  </section>

  <section>
    <h2>Marking the sheets you sent back</h2>
    <p class="lede">
      Twelve things. Three are numbering, five are wording, one is a real
      imbalance between levels, two are gaps, and one is optional.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Kind</th><th>Where</th><th>What it says</th><th>What it should say</th></tr></thead>
        <tbody>
          ${FINDINGS.map((f) => `
          <tr>
            <td><span class="tag ${f.kind === "balance" || f.kind === "numbering" ? "gone" : f.kind === "optional" ? "" : "moved"}">${esc(f.kind)}</span></td>
            <td class="num">${esc(f.where)}</td>
            <td style="color:var(--ink-faint)">${esc(f.what)}</td>
            <td>${esc(f.fix)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>

    <h3>What is right</h3>
    <p class="lede">
      Everything else checks out, flow by flow, against level 1 and level 0.
    </p>
    <ul class="ok">
      ${CORRECT.map((c) => `<li>${esc(c)}</li>`).join("")}
    </ul>
  </section>

  <section>
    <h2>The judgment you asked for</h2>
    <p class="lede">
      Short version: all three are sound. What follows is what holds up and the
      handful of things that do not.
    </p>
    ${VERDICTS.map((v) => `
    <div class="verdict">
      <div>
        <div class="verdict-on">${esc(v.on)}</div>
        <span class="verdict-call">${esc(v.call)}</span>
      </div>
      <div>
        <p>${esc(v.body)}</p>
        <p class="fix">${esc(v.fix)}</p>
      </div>
    </div>`).join("")}
  </section>

  <section>
    <h2>Edits to make on the level-1 sheet</h2>
    <p class="lede">
      These are not preferences. Each one is a place where level 2 needs a flow
      that level 1 does not currently carry, which is the first thing a panel
      checks when it puts the two sheets side by side.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Process</th><th>Change</th><th>Why</th></tr></thead>
        <tbody>
          ${L1_EDITS.map((e) => `
          <tr>
            <td class="num">${esc(e.p)}</td>
            <td>${esc(e.change)}</td>
            <td style="color:var(--ink-faint)">${esc(e.why)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>Generate Sales Report &mdash; the data flow</h2>
    <p class="lede">You asked specifically about this one.</p>
    <div class="callout">
      <p><b>Almost. It needs one more read.</b></p>
      <p>
        What you have is right as far as it goes: the accountant hands in a
        report period, and the process reads Payment Records and Invoice
        Records. Those are the two money stores, and nothing is written back,
        which is correct &mdash; a report is produced and handed over, and that
        is exactly what makes it a transformation rather than a view. It earns
        its place at level 1 for the same reason View Project Lead did not.
      </p>
      <p>
        The gap is that a payment row knows an amount, a date and a reference,
        but not what was bought. The course or event a payment settled lives in
        D4. Without that read, every line of the report is a number with no
        subject, and the first question in the defence will be what the
        &#8369;18,000 in March was for. Add <code>Enrollment Details</code> from
        D4 to 15.0.
      </p>
      <p>
        One thing not to add: a verified-payment flow. The accountant does not
        verify any more, so the status is already on the record by the time the
        report reads it.
      </p>
    </div>
  </section>

  <section>
    <h2>Which processes get a level 2</h2>
    <p class="lede">
      Fourteen of the fifteen. Submit Feedback is left undecomposed on purpose
      &mdash; a second level that restates the first is worse than no second
      level, because it invites the question of what it added.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Process</th><th>Sub-processes</th><th>Breakdown</th></tr></thead>
        <tbody>
          ${LEVEL2.map((d) => {
            const p = PROCESSES.find((x) => x.num === d.parent)!;
            return `
          <tr${d.primitive ? ' class="prim"' : ""}>
            <td class="num">${esc(d.parent)}</td>
            <td>${esc(p.name)}${d.key ? ` &middot; ${esc(d.title)}` : ""}${d.primitive ? '<span class="tag">primitive</span>' : ` <span class="tag">${d.subs.length}</span>`}</td>
            <td class="subs">${d.primitive ? esc(d.primitive) : d.subs.map((s) => esc(`${s.num} ${s.name}`)).join("<br>")}</td>
          </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>What happened to each old sub-process</h2>
    <p class="lede">
      You asked to keep the old names where the step still exists. Most of them
      survived; this is where the rest went.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Old level 2</th><th>Now</th></tr></thead>
        <tbody>
          ${OLD_MAP.map((m) => `
          <tr>
            <td class="num">${esc(m.old)}</td>
            <td>${esc(m.now)}${m.kind === "kept" ? "" : `<span class="tag ${m.kind}">${m.kind}</span>`}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>Levels 0 and 1, as corrected</h2>
    <p class="lede">
      Both redrawn with the label fixes above already in, and with the same
      one-line-per-flow routing as the level-2 sheets. Wide diagrams scroll
      inside their own frame.
    </p>

    <figure>
      <div class="plate">${level0}</div>
      <figcaption>
        <b>Figure 4.1 &middot; Context diagram</b>
        <span>${ENTITIES.length} entities, one system boundary</span>
      </figcaption>
    </figure>

    <figure>
      <div class="plate">${level1}</div>
      <figcaption>
        <b>Figure 4.2 &middot; Level 1</b>
        <span>${PROCESSES.length} processes, ${STORES.length} stores, ${flowCount} flows</span>
      </figcaption>
    </figure>
  </section>

  <section>
    <h2>Every process, step by step</h2>
    <p class="lede">
      One entry per level-1 process, in order. The table reads left to right:
      where the step starts, the arrow it travels on, and what happens at the
      other end. Every flow name in it is quoted off the sheet above it &mdash;
      the build fails if one of them stops matching.
    </p>

    ${sheets.map((d, i) => `
    <article class="proc">
      <div class="proc-head">
        <span class="proc-num">${esc(d.parent)}</span>
        <h3>${esc(d.proc.name)}${d.key ? ` &middot; ${esc(d.title)}` : ""}</h3>
      </div>
      <p class="opens">${esc(d.walk.opens)}</p>

      ${d.svg ? `
      <figure>
        <div class="plate">${d.svg}</div>
        <figcaption>
          <b>Figure 4.${i + 3} &middot; ${esc(d.title)} Level 2 Data Flow Diagram</b>
          <span>${d.subs.length} sub-processes</span>
        </figcaption>
      </figure>` : `
      <p class="sheet-note">${esc(d.primitive ?? "")}</p>`}

      <div class="steps scroller">
        <table class="wide">
          <thead><tr><th></th><th>From</th><th>Data flow</th><th>What happens</th></tr></thead>
          <tbody>
            ${d.walk.steps.map((s, n) => `
            <tr>
              <td class="step-n">${n + 1}</td>
              <td class="step-from">${esc(s.from)}</td>
              <td class="step-flow"><span>${esc(s.flow)}</span></td>
              <td class="step-does">${esc(s.does)}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>

      <p class="ends">${esc(d.walk.ends)}</p>
      ${d.note ? `<p class="sheet-note">${esc(d.note)}</p>` : ""}
    </article>`).join("")}
  </section>

  <footer>
    <p>
      All ${drawn + 2} diagrams are generated from one model rather than drawn
      by hand. <code>scripts/diagrams/model.ts</code> holds levels 0 and 1,
      <code>level2.ts</code> holds every sub-process and every flow between
      them, <code>walkthrough.ts</code> holds the prose above, and
      <code>npm run diagrams</code> re-emits the SVGs and checks all three
      against each other. The next revision is an edit to a list, not a redraw.
    </p>
    <p>
      Three checks run on every build. A flow crossing a sub-process boundary
      must also cross its parent's boundary, in the same direction. Every
      parent flow must land in some sub-process. And every flow name quoted in
      the walkthrough must still exist on the sheet it claims to be on, so the
      prose cannot quietly start describing a system that no longer exists. The
      only flows deliberately left unbalanced are Log In's error and reset
      paths, which are exception handling and are shown once, at level 2,
      rather than tripling the width of the level-1 band.
    </p>
  </footer>

</div>
`;

const out = path.join(dir, "dfd-level2-review.html");
fs.writeFileSync(out, html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB   ${stepCount} steps`);
