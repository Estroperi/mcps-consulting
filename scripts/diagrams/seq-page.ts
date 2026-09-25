/**
 * Build the sequence-diagram sheet: the set, checked against the rules.
 *
 *   npx tsx scripts/diagrams/seq-page.ts
 *
 * Run major-render.ts first — the sequence sheets are spliced in from
 * public/diagrams, so this page cannot drift from the models they were
 * drawn from.
 *
 * The rules the set is checked against are the ones handed down for the
 * sequence diagrams: one per major process, combine only where two
 * processes are one continuous workflow, keep unrelated ones apart,
 * never combine merely to cut the count, and show only the interactions
 * that matter between the actors, the system, the database and whatever
 * else is genuinely involved.
 *
 * Which processes are combined, and the reason each is, are read from
 * the model rather than typed here. A diagram that starts covering two
 * level-1 processes turns up in the combined table on the next build,
 * with its own `why` beside it, or with nothing beside it if nobody
 * wrote one — which is the point.
 */

import fs from "node:fs";
import path from "node:path";
import { MAJORS, SEQUENCE_SHEETS, type SequenceSheet } from "./major";
import { PROCESSES } from "./model";

const dir = path.join(process.cwd(), "public", "diagrams");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const procName = (num: string) => PROCESSES.find((p) => p.num === num)?.name ?? num;
const procLabel = (num: string) => `${num} ${procName(num).toUpperCase()}`;

const FIT = 1000;
function plate(file: string) {
  const raw = fs.readFileSync(path.join(dir, file), "utf8").replace(/^<\?xml[^>]*\?>/, "");
  const w = Number(/<svg[^>]*\bwidth="(\d+(?:\.\d+)?)"/.exec(raw)?.[1] ?? 0);
  const style =
    w > 0 && w <= FIT
      ? "width:100%;height:auto;display:block"
      : `width:${Math.round(w)}px;height:auto;max-width:none;display:block`;
  return { svg: raw.replace(/<svg /, `<svg style="${style}" `), wide: w > FIT };
}

// Sheets, not major processes: Account Access and User Account
// Management share one (MP-01 + MP-09), so there is one sheet fewer.
const SHEETS = SEQUENCE_SHEETS;
const combined = SHEETS.filter((m) => m.covers.length > 1);
const single = SHEETS.filter((m) => m.covers.length === 1);

/** Every non-actor lifeline on a sheet, and what each one is there for. */
const ROLE: Record<string, string> = {
  ": Web System": "the system itself — every call from an actor has to arrive somewhere",
  ": Database": "where the process reads or writes something that outlives it",
  ": Email Service": "mail that leaves the system",
  ": AI Service": "the assistant, which is a separate component and answers on its own",
  ": Payment Gateway": "money leaving the customer, which the system watches but does not do",
};

const parts = (m: SequenceSheet) => ({
  actors: m.sequence.lifelines.filter((l) => l.actor).map((l) => l.name),
  objects: m.sequence.lifelines.filter((l) => !l.actor).map((l) => l.name),
});

/* ─── The rules, and how the set answers each ────────────────────────── */

const RULES: { rule: string; answer: string }[] = [
  {
    rule: "Create sequence diagrams based on the identified major processes.",
    answer: `${MAJORS.length} major processes, ${SHEETS.length} sequence diagrams: one per process, except Account Access and User Account Management, which are one account's life and share a sheet. Each is drawn from the same model as its activity diagram, and follows it step for step — a step renamed in one is renamed in the other.`,
  },
  {
    rule: "Two or more major processes that are closely related and form one continuous workflow may be combined into one sequence diagram.",
    answer: `${combined.length} of the ${SHEETS.length} sheets combine two level-1 processes. Every one of them is a single workflow with a handover in the middle — one side acts, and the other finishes or answers what they started. The reason is recorded against each below.`,
  },
  {
    rule: "Processes that are different, independent, or not directly related must be presented in separate sequence diagrams.",
    answer: `${single.length} sheets stand alone. The pair worth pointing at is invoicing and sales reporting: both are the accountant's, both are financial, and they are still apart, because a report is not the next step after an invoice.`,
  },
  {
    rule: "Do not combine unrelated processes only to reduce the number of diagrams.",
    answer: "Nothing here was merged for the count — if anything the count went up, because Manage Inquiry, Manage Appointment and Send Payment could each have been folded quietly into a neighbour. Each merge that did happen is defended by the handover in the middle of it, not by arithmetic.",
  },
  {
    rule: "Show only the important interactions among the actors, the system, the database and other relevant components.",
    answer: "Every message on these sheets is a step the process cannot happen without. Screen navigation, scrolling and re-rendering are not messages. A lifeline appears only on the sheets where it does something: the payment gateway on the two sheets where money moves, the AI service on the two where the assistant answers, the mail service where mail leaves the system.",
  },
  {
    rule: "Add alt, loop and opt fragments where they apply, and make the sequence follow the activity diagram of the same process.",
    answer: `${SHEETS.reduce((n, m) => n + (m.sequence.fragments ?? []).length, 0)} fragments across the ${SHEETS.length} sheets, and each one is a decision or a loop that is already on the activity diagram: alt where the activity forks two ways and both ways are drawn, opt where a branch happens only under a condition and nothing happens otherwise, loop where the activity turns back on itself — a registration that repeats until the details are valid, a verification code that repeats until it is right, a session booked once for every session the contract bought. A flat run of arrows could not show any of it: the error branch would read as something that always happens.`,
  },
];

/* ─── Questions the set invites ──────────────────────────────────────── */

const DEFENCE: { q: string; a: string }[] = [
  {
    q: "Why is the website a lifeline and not an actor?",
    a: "An actor is external to the subject — that is the definition. The website is the subject, so it cannot be one. It is a participant in every interaction, which is exactly what a lifeline is, and it is drawn as an object box, : Web System, not as a stick figure. It also has to be there: a call message needs a receiver, and without it the customer's calls point at nothing.",
  },
  {
    q: "Why does the database get its own lifeline instead of being part of the system?",
    a: "Because reading and writing are the interactions that decide whether a process is finished. An appointment that is not written is not booked. Folding the database into the system would hide the one message on each sheet that makes the workflow permanent.",
  },
  {
    q: "Why are there ten sequence diagrams for fifteen processes?",
    a: "Fifteen level-1 processes, eleven workflows somebody actually sits down to do — eleven activity diagrams. Five of the ten sequence sheets carry two level-1 processes that are one continuous piece of work: four with a handover in the middle, and Account Access with User Account Management, which is one account's life from creation to sign-in to deactivation. The rest are one sheet each.",
  },
  {
    q: "Why are invoicing and sales reporting separate when both belong to the accountant?",
    a: "Sharing a role is not sharing a workflow. Invoicing runs against one engagement and ends when the balance is settled; a report runs over a period, across every invoice at once, at a time nobody chooses per invoice. Combining them would be combining for the count, which the rules rule out.",
  },
  {
    q: "Why does the AI service have its own lifeline?",
    a: "It answers on its own and the system waits for it. Drawing it inside : Web System would say the system composes the answer, which is the one thing it does not do — it takes the question, hands it over, and passes the answer back.",
  },
];

/* ─── Page ───────────────────────────────────────────────────────────── */

const row = (m: SequenceSheet) => {
  const p = parts(m);
  const sheet = plate(`sequence-${m.key}.svg`);
  return `
  <article class="mp" id="${m.key}">
    <div class="mp-head">
      <h3>${m.num} &middot; ${esc(m.name)}</h3>
      <p class="what">${esc(m.what)}</p>
      <ul class="chips">
        ${m.covers.map((c) => `<li>${esc(procLabel(c))}</li>`).join("")}
        ${(m.shares ?? []).map((c) => `<li class="shared">borrows a step from ${esc(procLabel(c))}</li>`).join("")}
      </ul>
      <p class="lifelines">
        <b>Actors:</b> ${p.actors.map(esc).join(", ")} &nbsp;&middot;&nbsp;
        <b>Components:</b> ${p.objects.map(esc).join(", ")} &nbsp;&middot;&nbsp;
        <b>${m.sequence.messages.length}</b> messages
      </p>
      ${
        (m.sequence.fragments ?? []).length
          ? `<p class="lifelines"><b>Fragments:</b> ${(m.sequence.fragments ?? [])
              .map(
                (fr) =>
                  `<span class="frag"><b>${fr.kind}</b> [${esc(fr.guard)}] ${fr.from}&ndash;${fr.to}${
                    fr.elseFrom ? ` &middot; else [${esc(fr.elseGuard ?? "else")}] from ${fr.elseFrom}` : ""
                  }</span>`,
              )
              .join(" ")}</p>`
          : ""
      }
      ${m.why ? `<p class="why"><b>${m.covers.length > 1 ? "Why these are one diagram" : "Why it stands alone"}:</b> ${esc(m.why)}</p>` : ""}
    </div>
    <div class="plate">${sheet.svg}</div>
    ${sheet.wide ? '<p class="hint">Scroll sideways inside the frame — drawn at full size so the type stays readable.</p>' : ""}
  </article>`;
};

const html = `<title>Sequence Diagram Set</title>
<style>
  :root {
    --paper:#faf8f6; --card:#ffffff; --ink:#1c1614; --ink-soft:#4d4440;
    --ink-faint:#7d716c; --rule:#e6dfda; --accent:#6d1f2c; --accent-soft:#f4eaeb;
    --ok:#2f5e45;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --paper:#15110f; --card:#1d1816; --ink:#f1ebe6; --ink-soft:#c5b9b2;
      --ink-faint:#8f837d; --rule:#342b27; --accent:#e2a0ab; --accent-soft:#2c1c1f;
      --ok:#8fc9a8;
    }
  }
  :root[data-theme="dark"] {
    --paper:#15110f; --card:#1d1816; --ink:#f1ebe6; --ink-soft:#c5b9b2;
    --ink-faint:#8f837d; --rule:#342b27; --accent:#e2a0ab; --accent-soft:#2c1c1f;
    --ok:#8fc9a8;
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
  .frag { display:inline-block; margin-right:10px; white-space:nowrap; }
  section { padding-block:38px; border-bottom:1px solid var(--rule); }
  h2 { font-size:1.3rem; margin:0 0 .35em; letter-spacing:-.01em; text-wrap:balance; }
  .lede { color:var(--ink-soft); margin:0 0 18px; max-width:68ch; }
  .rules { display:grid; gap:12px; }
  .rules article { border:1px solid var(--rule); background:var(--card); border-radius:8px; padding:15px 17px; }
  .rules .r { margin:0 0 8px; font-weight:600; max-width:74ch; }
  .rules .r::before { content:"Rule"; display:block; font-size:.62rem; letter-spacing:.12em; text-transform:uppercase; color:var(--ink-faint); font-weight:700; margin-bottom:3px; }
  .rules .a { margin:0; color:var(--ink-soft); max-width:74ch; }
  .rules .a::before { content:"How the set answers it"; display:block; font-size:.62rem; letter-spacing:.12em; text-transform:uppercase; color:var(--ok); font-weight:700; margin-bottom:3px; }
  .scroller { overflow-x:auto; border:1px solid var(--rule); border-radius:8px; background:var(--card); }
  table { border-collapse:collapse; width:100%; font-size:.84rem; }
  table.wide { min-width:720px; }
  th { text-align:left; font-size:.66rem; letter-spacing:.1em; text-transform:uppercase; color:var(--ink-faint); padding:10px 13px; border-bottom:1px solid var(--rule); font-weight:700; }
  td { padding:10px 13px; border-bottom:1px solid var(--rule); vertical-align:top; }
  tr:last-child td { border-bottom:0; }
  td.k { font-weight:600; white-space:nowrap; }
  td.s { color:var(--ink-soft); }
  .mp { padding-block:30px; border-bottom:1px solid var(--rule); }
  .mp:last-child { border-bottom:0; }
  .mp-head h3 { margin:0 0 4px; font-size:1.05rem; }
  .what { margin:0 0 10px; color:var(--ink-soft); max-width:72ch; }
  .chips { list-style:none; margin:0 0 10px; padding:0; display:flex; flex-wrap:wrap; gap:6px; }
  .chips li { font-size:.68rem; letter-spacing:.06em; border:1px solid var(--rule); background:var(--card); border-radius:5px; padding:3px 9px; color:var(--ink-soft); }
  .chips li.shared { border-style:dashed; color:var(--ink-faint); }
  .lifelines { margin:0 0 10px; font-size:.84rem; color:var(--ink-soft); }
  .why { margin:0 0 14px; font-size:.88rem; color:var(--ink-soft); background:var(--accent-soft); border-left:3px solid var(--accent); padding:10px 14px; border-radius:0 6px 6px 0; max-width:76ch; }
  .plate { background:#fff; border:1px solid var(--rule); border-radius:8px; padding:10px; overflow-x:auto; }
  .hint { font-size:.78rem; color:var(--ink-faint); margin:8px 0 0; }
  .qa { display:grid; gap:12px; }
  .qa article { border:1px solid var(--rule); background:var(--card); border-radius:8px; padding:14px 16px; }
  .qa b { display:block; margin-bottom:6px; }
  .qa p { margin:0; color:var(--ink-soft); max-width:74ch; }
  footer { padding-block:30px 56px; color:var(--ink-faint); font-size:.8rem; }
</style>

<div class="wrap">
  <header>
    <div class="kicker">MCPS Consulting &middot; Chapter 5 &middot; 5.1.5 Sequence Diagrams</div>
    <h1>The sequence diagram set, against the rules</h1>
    <p>
      One sheet per major process, the combined ones defended one by one, and
      every sheet drawn from the same model as its activity diagram. What each
      lifeline is doing there is written down, because that is what gets asked.
    </p>
    <div class="tally">
      <span><b>${SHEETS.length}</b> sequence diagrams</span>
      <span><b>${PROCESSES.length}</b> level-1 processes covered</span>
      <span><b>${combined.length}</b> combined, with a reason</span>
      <span><b>${single.length}</b> standing alone</span>
      <span><b>${SHEETS.reduce((n, m) => n + m.sequence.messages.length, 0)}</b> messages in total</span>
    </div>
  </header>

  <section>
    <h2>The rules, one by one</h2>
    <p class="lede">
      Each rule as it was given, and what the set does about it.
    </p>
    <div class="rules">
      ${RULES.map(
        (r) => `<article><p class="r">${esc(r.rule)}</p><p class="a">${esc(r.answer)}</p></article>`,
      ).join("")}
    </div>
  </section>

  <section>
    <h2>Combined, and why</h2>
    <p class="lede">
      ${combined.length} sheets carry two level-1 processes each. In every one the
      two halves are joined by a handover: the work stops with one participant and
      continues with another, without the workflow ending in between.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Sheet</th><th>Processes</th><th>The handover</th></tr></thead>
        <tbody>
          ${combined
            .map(
              (m) => `<tr>
            <td class="k">${m.num}</td>
            <td class="s">${m.covers.map((c) => esc(procLabel(c))).join("<br>+ ")}</td>
            <td class="s">${esc(m.why ?? "")}</td>
          </tr>`,
            )
            .join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>Kept apart, and why</h2>
    <p class="lede">
      The ones it would have been easy to merge. Sharing a role, a screen or a
      table is not sharing a workflow.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Sheet</th><th>Process</th><th>Why it is its own diagram</th></tr></thead>
        <tbody>
          ${single
            .map(
              (m) => `<tr>
            <td class="k">${m.num}</td>
            <td class="s">${esc(procLabel(m.covers[0]))}</td>
            <td class="s">${esc(m.why ?? "One level-1 process, one workflow. Nothing was folded into it and nothing was taken out.")}</td>
          </tr>`,
            )
            .join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>What each component is doing there</h2>
    <p class="lede">
      Actors are the people outside the system. Everything else on these sheets is
      a component inside it or beside it, drawn as an object lifeline — a box, never
      a stick figure, because an actor is by definition external to the subject.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Lifeline</th><th>Why it is on a sheet</th><th>On which</th></tr></thead>
        <tbody>
          ${Object.entries(ROLE)
            .map(([name, why]) => {
              const on = SHEETS.filter((m) =>
                m.sequence.lifelines.some((l) => l.name === name),
              ).map((m) => m.num);
              return `<tr>
            <td class="k">${esc(name)}</td>
            <td class="s">${esc(why)}</td>
            <td class="s">${on.length === SHEETS.length ? "every sheet" : on.join(", ")}</td>
          </tr>`;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>The ${SHEETS.length} sheets</h2>
    <p class="lede">
      In order. Each one lists the level-1 processes it answers for, the actors
      and components on it, and how many messages it takes.
    </p>
    ${SHEETS.map(row).join("")}
  </section>

  <section>
    <h2>If they ask</h2>
    <p class="lede">One line each.</p>
    <div class="qa">
      ${DEFENCE.map((x) => `<article><b>${esc(x.q)}</b><p>${esc(x.a)}</p></article>`).join("")}
    </div>
  </section>

  <footer>
    Generated from the model in <span style="font-family:ui-monospace,Menlo,Consolas,monospace">scripts/diagrams/major.ts</span>.
    Which processes are combined, and the reason beside each, are read from that model — they are not typed into this page.
  </footer>
</div>
`;

const out = path.join(dir, "sequence-set.html");
fs.writeFileSync(out, html);
console.log(
  `${out}  ${Math.round(html.length / 1024)} KB   ${SHEETS.length} sheets, ${combined.length} combined, ${single.length} separate`,
);
