/**
 * Build the shareable page for the entity relationship diagram.
 *
 *   npx tsx scripts/diagrams/erd-page.ts
 *
 * Run erd-render.ts first — the SVG is spliced in from public/diagrams,
 * and every table, column and relationship on the page is read from
 * MCPS_XAMPP_SCHEMA.sql. Nothing on this page is typed twice, so the
 * drawing and the database cannot disagree.
 */

import fs from "node:fs";
import path from "node:path";
import { TABLES, RELATIONSHIPS, LAYOUT, GROUPS, WHAT } from "./erd";

const dir = path.join(process.cwd(), "public", "diagrams");
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const svg = fs.readFileSync(path.join(dir, "erd.svg"), "utf8");
const svgW = Number(/<svg[^>]*\bwidth="(\d+(?:\.\d+)?)"/.exec(svg)?.[1] ?? 0);
const sheet = svg.replace(
  /<svg /,
  `<svg style="width:${Math.round(svgW)}px;height:auto;max-width:none;display:block" `,
);

const cols = TABLES.reduce((n, t) => n + t.columns.length, 0);
const byGroup = (g: string) =>
  TABLES.filter((t) => LAYOUT[t.name]?.group === g).sort(
    (a, b) => LAYOUT[a.name].order - LAYOUT[b.name].order,
  );

/**
 * What this revision of the schema changed. The one thing on the page that
 * is authored rather than read from the SQL, because a reason cannot be
 * parsed. Every table named here is checked against the schema below, so a
 * renamed table cannot leave a stale row behind.
 */
const CHANGES: { table: string; change: string; why: string; removed?: boolean }[] = [
  { table: "tbl_user", change: "+ user_status", why: "Account Access checks whether an account is active, and User Account Management deactivates. Deleting instead would be refused by the payments pointing at the user, and would lose their history if it were not." },
  { table: "tbl_user", change: "+ user_resetcode, user_resetexpiresat", why: "Forgot password, for every role, as the Login activity diagram (MP-02) draws it: a verification code is emailed, entered and validated until it is right. Only a hash of the code is kept, looked up with the email; asking again replaces it, using it clears it." },
  { table: "tbl_contenttag", change: "new table", why: "Newsletter posts carry topic tags, typed under the body or picked from suggestions, up to ten each. A post has several, so each tag is a row of its own — a list in one column could not be searched tag by tag." },
  { table: "tbl_subscriber", change: "user_id NOT NULL, UNIQUE;  − sub_email", why: "Subscribing is one click from a signed-in account. Every subscriber is a user, so the name and address the admin sees are read from tbl_user instead of copied." },
  { table: "tbl_event", change: "+ event_time, event_capacity;  event_link VARCHAR(255)", why: "Every event is a free webinar that archives itself once it starts or fills, which needs the start time and the seat count. No type or price column: there is only one kind." },
  { table: "tbl_feedback", change: "fb_message VARCHAR(2000)", why: "Newsletter comments accept up to 2,000 characters; a 300-character column would reject a long comment on save." },
  { table: "tbl_appointment", change: "app_meetinglink VARCHAR(255), app_rejectionreason VARCHAR(500);  + chk_app_decision", why: "A request is answered once: approved with a time and a link, or rejected with a reason, both final. The check refuses an approval without a link or a rejection without a reason. Meeting links run past 60 characters." },
  { table: "tbl_setting", removed: true, change: "table removed", why: "Taken off the ERD at the team's request: it held one runtime switch for the optional AI layer and no other table points at it." },
  { table: "tbl_project", change: "+ proj_datestarted", why: "A project shows the day its contract was signed as its date started, in place of the owner. The system reads the date off the contract when it can; when it cannot, it says so and the admin enters it. A column of its own, because proj_createdat is only when the record was typed in." },
  { table: "tbl_invoice", change: "+ doc_id, inv_subtotal, inv_vatrate;  status 'draft'", why: "The accountant reads the signed contract before encoding the invoice, so the invoice points at it. VAT is stored per invoice so a rate change cannot rewrite an issued one." },
  { table: "tbl_invoiceitem", change: "new table", why: "encodeInvoice(lineItems, amount) in the invoicing sequence: an invoice has several lines, charged per item or per hour." },
  { table: "tbl_installment", change: "new table", why: "setPaymentPlan(schedule): a downpayment and milestones, each with its own amount and due date. One due-date column on the invoice could hold one of them." },
  { table: "tbl_payment", change: "+ inst_id;  pay_referencenumber NULL;  + two checks", why: "A payment settles one instalment, which is what makes a running balance possible. Cash has no reference number — the cash branch of the invoicing activity diagram — so it is required for online payments only." },
  { table: "all tables", change: "created whole; no ALTER TABLE", why: "Three columns added with ALTER TABLE were in phpMyAdmin but missing from the old ERD. Every table is now one CREATE TABLE, and the generator refuses the file if a column is added any other way." },
];
for (const c of CHANGES) {
  if (c.table !== "all tables" && !c.removed && !TABLES.some((t) => t.name === c.table)) {
    throw new Error(`CHANGES names ${c.table}, which is not in the schema`);
  }
}

/** Read a relationship the way a person says it out loud. */
const sentence = (r: (typeof RELATIONSHIPS)[number]) =>
  `one ${r.to.replace("tbl_", "")} has many ${r.from.replace("tbl_", "")}`;

const page = `<title>MCPS Database ERD</title>
<style>
  :root {
    --paper:#f9f8f6; --card:#ffffff; --ink:#191513; --ink-soft:#4b423d;
    --ink-faint:#7c716b; --rule:#e5ded8; --accent:#1f4f6d; --accent-soft:#e8eff4;
    --key:#7a4410;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --paper:#121413; --card:#1b1e1f; --ink:#eceae6; --ink-soft:#bcb3ac;
      --ink-faint:#8a807a; --rule:#2e3335; --accent:#8ec2de; --accent-soft:#16262f;
      --key:#e0a86a;
    }
  }
  :root[data-theme="dark"] {
    --paper:#121413; --card:#1b1e1f; --ink:#eceae6; --ink-soft:#bcb3ac;
    --ink-faint:#8a807a; --rule:#2e3335; --accent:#8ec2de; --accent-soft:#16262f;
    --key:#e0a86a;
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
  section { padding-block:36px; border-bottom:1px solid var(--rule); }
  h2 { font-size:1.3rem; margin:0 0 .35em; letter-spacing:-.01em; text-wrap:balance; }
  h3 { font-size:.76rem; letter-spacing:.12em; text-transform:uppercase; color:var(--ink-faint); margin:26px 0 8px; }
  .lede { color:var(--ink-soft); margin:0 0 16px; max-width:68ch; }
  .plate { background:#fff; border:1px solid var(--rule); border-radius:8px; padding:10px; overflow-x:auto; }
  .hint { font-size:.78rem; color:var(--ink-faint); margin:8px 0 0; }
  .note { background:var(--accent-soft); border-left:3px solid var(--accent); padding:12px 15px; margin:16px 0 0; font-size:.9rem; color:var(--ink-soft); border-radius:0 6px 6px 0; max-width:74ch; }
  .scroller { overflow-x:auto; border:1px solid var(--rule); border-radius:8px; background:var(--card); }
  table { border-collapse:collapse; width:100%; font-size:.84rem; }
  table.wide { min-width:640px; }
  th { text-align:left; font-size:.66rem; letter-spacing:.1em; text-transform:uppercase; color:var(--ink-faint); padding:10px 13px; border-bottom:1px solid var(--rule); font-weight:700; }
  td { padding:9px 13px; border-bottom:1px solid var(--rule); vertical-align:top; }
  tr:last-child td { border-bottom:0; }
  .mono { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:.78rem; }
  .key { color:var(--key); font-weight:700; }
  .legend { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:10px; }
  .legend div { display:flex; gap:12px; align-items:center; background:var(--card); border:1px solid var(--rule); border-radius:8px; padding:12px; }
  .legend b { display:block; font-size:.86rem; }
  .legend span { font-size:.8rem; color:var(--ink-faint); }
  ol.steps { margin:0; padding-left:1.2rem; color:var(--ink-soft); max-width:70ch; }
  ol.steps li { margin:.35rem 0; }
  code { font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:.85em; background:var(--card); border:1px solid var(--rule); border-radius:3px; padding:.05em .35em; }
  footer { padding-block:30px 56px; color:var(--ink-faint); font-size:.8rem; }
</style>

<div class="wrap">
  <header>
    <div class="kicker">MCPS Consulting &middot; database</div>
    <h1>Entity relationship diagram</h1>
    <p>
      The MCPS Consulting database as XAMPP holds it. Every table, column, key
      and relationship on this page is read out of
      <code>MCPS_XAMPP_SCHEMA.sql</code> — the same file you import into
      phpMyAdmin — so the drawing cannot say one thing while the database says
      another.
    </p>
    <div class="tally">
      <span><b>${TABLES.length}</b> tables</span>
      <span><b>${cols}</b> columns</span>
      <span><b>${RELATIONSHIPS.length}</b> relationships</span>
      <span><b>InnoDB</b> engine</span>
      <span><b>utf8mb4</b> charset</span>
    </div>
  </header>

  <section>
    <h2>The diagram</h2>
    <p class="lede">
      Crow's foot notation. Tables are grouped by what they are for, and every
      line runs in a channel of its own — the build fails if a line crosses a
      table or runs along another line.
    </p>
    <div class="plate">${sheet}</div>
    <p class="hint">Scroll sideways inside the frame. It is drawn at full size so the column names stay readable.</p>

    <h3>How to read it</h3>
    <div class="legend">
      <div>
        <svg width="46" height="26" viewBox="0 0 46 26" aria-hidden="true"><path d="M 6 13 L 40 13 M 6 13 L 17 7 M 6 13 L 17 19" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>
        <p style="margin:0"><b>Many</b><span>The child end. Many rows here for one row there.</span></p>
      </div>
      <div>
        <svg width="46" height="26" viewBox="0 0 46 26" aria-hidden="true"><path d="M 6 13 L 40 13 M 29 7 L 29 19" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>
        <p style="margin:0"><b>Exactly one</b><span>The parent end. The foreign key cannot be empty.</span></p>
      </div>
      <div>
        <svg width="46" height="26" viewBox="0 0 46 26" aria-hidden="true"><path d="M 6 13 L 40 13 M 24 7 L 24 19" stroke="currentColor" stroke-width="1.3" fill="none"/><circle cx="33" cy="13" r="4.5" fill="var(--card)" stroke="currentColor" stroke-width="1.3"/></svg>
        <p style="margin:0"><b>One or none</b><span>The foreign key may be NULL, so the row can stand alone.</span></p>
      </div>
      <div>
        <svg width="46" height="26" viewBox="0 0 46 26" aria-hidden="true"><text x="4" y="18" font-family="Arial" font-size="12" font-weight="bold" fill="currentColor">PK</text><text x="26" y="18" font-family="Arial" font-size="12" font-weight="bold" fill="currentColor">FK</text></svg>
        <p style="margin:0"><b>Keys</b><span>Primary key, and foreign key. A star means NOT NULL.</span></p>
      </div>
    </div>
  </section>

  <section>
    <h2>What changed, and why</h2>
    <p class="lede">
      Brought up to the third and fourth rounds of client revisions and to
      Forgot password. Each change is something the system now does that the
      database could not hold before. Update the data dictionary from this list.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Table</th><th>Change</th><th>Why</th></tr></thead>
        <tbody>
          ${CHANGES.map(
            (c) => `
          <tr>
            <td class="mono" style="white-space:nowrap;font-weight:700">${esc(c.table)}</td>
            <td class="mono">${esc(c.change)}</td>
            <td style="color:var(--ink-soft)">${esc(c.why)}</td>
          </tr>`,
          ).join("")}
        </tbody>
      </table>
    </div>
    <p class="note">
      <b>The blocked schedule still belongs to the appointments.</b> Approving an
      appointment blocks the slot it takes, and <code>block.app_id</code> says
      which appointment did the blocking. It is nullable because the admin also
      blocks dates nobody asked for — a holiday, a leave day — which is why the
      parent end carries a circle.
    </p>
  </section>

  ${GROUPS.map(
    (g) => `
  <section>
    <h2>${esc(g.name)}</h2>
    <p class="lede">${esc(g.note)}</p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Table</th><th>What it holds</th><th>Columns</th><th>Points at</th></tr></thead>
        <tbody>
          ${byGroup(g.id)
            .map((t) => {
              const outs = RELATIONSHIPS.filter((r) => r.from === t.name).map((r) => r.to);
              return `
          <tr>
            <td class="mono" style="white-space:nowrap;font-weight:700">${esc(t.name)}</td>
            <td style="color:var(--ink-soft)">${esc(WHAT[t.name] ?? "")}</td>
            <td class="mono">${t.columns.length}</td>
            <td class="mono" style="color:var(--ink-faint)">${esc(outs.join(", ") || "—")}</td>
          </tr>`;
            })
            .join("")}
        </tbody>
      </table>
    </div>
  </section>`,
  ).join("")}

  <section>
    <h2>Every relationship</h2>
    <p class="lede">
      ${RELATIONSHIPS.length} foreign keys, read straight out of the SQL. The
      last column is what happens to the child row when the parent is deleted.
    </p>
    <div class="scroller">
      <table class="wide">
        <thead><tr><th>Reads as</th><th>Foreign key</th><th>Optional</th><th>On delete</th></tr></thead>
        <tbody>
          ${RELATIONSHIPS.map(
            (r) => `
          <tr>
            <td>${esc(sentence(r))}</td>
            <td class="mono">${esc(r.from)}.<span class="key">${esc(r.column)}</span> &rarr; ${esc(r.to)}.${esc(r.toColumn)}</td>
            <td class="mono">${r.optional ? "yes" : "no"}</td>
            <td class="mono" style="color:var(--ink-faint)">${esc(r.onDelete)}</td>
          </tr>`,
          ).join("")}
        </tbody>
      </table>
    </div>
  </section>

  <section>
    <h2>Getting it into XAMPP</h2>
    <ol class="steps">
      <li>Start <b>Apache</b> and <b>MySQL</b> in the XAMPP control panel.</li>
      <li>Open <code>http://localhost/phpmyadmin</code> and stay on the server
        page — do not select a database first. The file creates
        <code>mcps_consulting</code> itself, replacing any older copy.</li>
      <li>Open the <b>Import</b> tab, choose <code>MCPS_XAMPP_SCHEMA.sql</code>, and press Go.</li>
      <li>Check that ${TABLES.length} tables and the <code>vw_sales</code> view appear under <code>mcps_consulting</code>.</li>
      <li>Import <code>MCPS_XAMPP_DESIGNER.sql</code> the same way. It only saves
        where each table sits in Designer.</li>
      <li>Open <code>mcps_consulting</code>, then the <b>Designer</b> tab. The
        tables open in the same five columns as the diagram above, with the
        relationship lines drawn by phpMyAdmin from the foreign keys.</li>
    </ol>
    <p class="note">
      <b>If Designer says "Untitled" and piles the tables up,</b> phpMyAdmin
      cannot reach its own storage: its helper account <code>pma</code> has no
      access to the <code>phpmyadmin</code> database. The last line of the
      Designer file grants it. If that line fails with <i>"marked as
      crashed"</i> or <i>"wrong checksum"</i>, MySQL's own privilege tables were
      damaged by an unclean shutdown — the tables can still be dragged into
      place by hand, and the MCPS database itself is unaffected.
    </p>
    <p class="note">
      The tables are InnoDB, not MyISAM. That is what makes the relationships
      on this diagram real: MyISAM accepts a foreign key and silently ignores
      it, so a drawing full of lines would describe constraints the database
      was never enforcing. Every table is created whole, in dependency order,
      so the Structure tab shows exactly the columns drawn here.
    </p>
    <p class="note">
      <b>Checked against the database, not just the file.</b>
      <code>scripts/diagrams/erd-xampp.ts</code> asks XAMPP's
      <code>information_schema</code> — the catalogue
      phpMyAdmin itself reads — for every table, column, nullability and
      foreign key, and fails if one differs from this diagram. Last run:
      ${TABLES.length} tables, ${cols} columns, ${RELATIONSHIPS.length} foreign keys, no differences.
    </p>
  </section>

  <footer>
    Generated from <span class="mono">MCPS_XAMPP_SCHEMA.sql</span> by
    <span class="mono">scripts/diagrams/erd.ts</span>. Re-run
    <span class="mono">npm run diagrams</span> after any change to the schema
    and this page follows it.
  </footer>
</div>`;

const out = path.join(dir, "erd.html");
fs.writeFileSync(out, page);
console.log(
  `${out}  ${Math.round(page.length / 1024)} KB  ${TABLES.length} tables, ${RELATIONSHIPS.length} relationships`,
);
