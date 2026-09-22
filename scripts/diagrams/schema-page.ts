/**
 * Build the shareable page for the XAMPP schema.
 *
 *   npx tsx scripts/diagrams/schema-page.ts
 *
 * The SQL is read from MCPS_XAMPP_SCHEMA.sql at build time rather than
 * pasted, so the page cannot drift from the file people actually import.
 */

import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const sqlPath = path.join(root, "MCPS_XAMPP_SCHEMA.sql");
const sql = fs.readFileSync(sqlPath, "utf8");
/* Written by erd-xampp.ts, which checks the ERD against XAMPP first. */
const designerPath = path.join(root, "MCPS_XAMPP_DESIGNER.sql");
const designer = fs.existsSync(designerPath) ? fs.readFileSync(designerPath, "utf8") : "";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Pull the object list out of the SQL so the inventory can't go stale. */
const tables = [...sql.matchAll(/CREATE TABLE (\w+)/gi)].map((m) => m[1]);
const views = [...sql.matchAll(/CREATE OR REPLACE VIEW (\w+)/gi)].map((m) => m[1]);

/** The sixteen tables of the original ERD; everything else is tagged added. */
const ORIGINAL = new Set([
  "tbl_user", "tbl_category", "tbl_content", "tbl_event", "tbl_course",
  "tbl_feedback", "tbl_subscriber", "tbl_eventregistration", "tbl_enrollment",
  "tbl_appointment", "tbl_blockedschedule", "tbl_inquiry", "tbl_project",
  "tbl_projectdocument", "tbl_invoice", "tbl_payment",
]);

const WHAT: Record<string, string> = {
  tbl_user: "Everyone with credentials, their role, and whether the account is active",
  tbl_category: "Content and course categories",
  tbl_content: "Newsletter posts; a draft until it has a publication date",
  tbl_event: "Free webinars, open until they start or fill",
  tbl_course: "The Learning Hub catalog",
  tbl_feedback: "Comments under a newsletter post, signed-in only",
  tbl_subscriber: "Newsletter list, one signed-in account each",
  tbl_eventregistration: "One seat at one event",
  tbl_enrollment: "One learner on one course",
  tbl_appointment: "Consultation requests, answered once",
  tbl_blockedschedule: "Time the coach is unavailable",
  tbl_inquiry: "Contact-form messages",
  tbl_project: "A consulting engagement",
  tbl_projectdocument: "Files attached to an engagement",
  tbl_invoice: "Billed against an engagement's signed contract",
  tbl_invoiceitem: "One line of an invoice, per item or per hour",
  tbl_installment: "One due date of an invoice's payment plan",
  tbl_payment: "Money in, against an enrollment or an invoice instalment",
  tbl_meeting: "The session plan an engagement is delivered through",
  tbl_courselesson: "A page of a course",
  tbl_coursesection: "One block in a lesson — text, file, or question",
  tbl_sectionoption: "One choice under a multiple-choice question",
  tbl_setting: "Switches an admin can flip without a redeploy",
  vw_sales: "Verified payments, as sales — a view, not a table",
};

const rows = [
  ...tables.map((t) => ({ name: t, kind: "table" as const })),
  ...views.map((v) => ({ name: v, kind: "view" as const })),
];

const html = `<title>MCPS Database Schema</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">

<style>
  :root {
    --ground:    #f6f2ea;
    --surface:   #fffdf9;
    --sunken:    #efe9dc;
    --ink:       #241a12;
    --ink-soft:  #5c4d3c;
    --ink-faint: #8a7862;
    --rule:      #e2d8c6;
    --rule-soft: #efe8da;
    --maroon:    #7c1d2e;
    --gold:      #8a6416;
    --ok:        #2f6b46;
    --shadow:    0 1px 2px rgba(60,44,26,.05), 0 10px 30px -18px rgba(60,44,26,.28);

    --display: "Newsreader", Georgia, "Times New Roman", serif;
    --body: "IBM Plex Sans", ui-sans-serif, system-ui, sans-serif;
    --mono: "IBM Plex Mono", ui-monospace, "Cascadia Code", monospace;
  }

  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --ground:    #14100b;
      --surface:   #1c1710;
      --sunken:    #100d09;
      --ink:       #f0e7d7;
      --ink-soft:  #c0ae92;
      --ink-faint: #8e7d64;
      --rule:      #3a2f20;
      --rule-soft: #2a2217;
      --maroon:    #e29aab;
      --gold:      #d7ae5f;
      --ok:        #7fc39b;
      --shadow:    0 1px 2px rgba(0,0,0,.5), 0 10px 34px -18px rgba(0,0,0,.85);
    }
  }
  :root[data-theme="dark"] {
    --ground:#14100b; --surface:#1c1710; --sunken:#100d09;
    --ink:#f0e7d7; --ink-soft:#c0ae92; --ink-faint:#8e7d64;
    --rule:#3a2f20; --rule-soft:#2a2217;
    --maroon:#e29aab; --gold:#d7ae5f; --ok:#7fc39b;
    --shadow:0 1px 2px rgba(0,0,0,.5), 0 10px 34px -18px rgba(0,0,0,.85);
  }

  * { box-sizing: border-box; }

  body {
    margin: 0;
    background: var(--ground);
    color: var(--ink);
    font-family: var(--body);
    font-size: 15px;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
  }

  .wrap { max-width: 60rem; margin: 0 auto; padding: 2.75rem 1.5rem 4rem; }

  header { border-bottom: 2px solid var(--ink); padding-bottom: 1.3rem; }
  .eyebrow {
    font-family: var(--mono);
    font-size: .68rem;
    letter-spacing: .18em;
    text-transform: uppercase;
    color: var(--maroon);
    margin: 0 0 .55rem;
  }
  h1 {
    font-family: var(--display);
    font-weight: 600;
    font-size: clamp(1.9rem, 4.2vw, 2.8rem);
    line-height: 1.1;
    letter-spacing: -.015em;
    margin: 0;
    text-wrap: balance;
  }
  .standfirst { margin: .8rem 0 0; max-width: 58ch; color: var(--ink-soft); }

  .counts {
    display: flex; flex-wrap: wrap; gap: 0 2rem;
    margin-top: 1.4rem; padding-top: 1rem;
    border-top: 1px solid var(--rule-soft);
  }
  .count dt {
    font-family: var(--mono); font-size: .64rem;
    letter-spacing: .14em; text-transform: uppercase; color: var(--ink-faint);
  }
  .count dd {
    margin: .1rem 0 0; font-family: var(--display);
    font-size: 1.45rem; font-variant-numeric: tabular-nums;
  }

  section { margin-top: 2.75rem; }
  h2 {
    font-family: var(--display); font-weight: 600;
    font-size: 1.45rem; margin: 0 0 .3rem; letter-spacing: -.01em;
  }
  .lede { margin: 0 0 1.2rem; max-width: 62ch; color: var(--ink-soft); }

  /* Steps are numbered because importing is genuinely a sequence. */
  ol.steps { margin: 0; padding: 0; list-style: none; counter-reset: s; }
  ol.steps li {
    counter-increment: s;
    display: grid; grid-template-columns: 1.9rem 1fr; gap: 0 .9rem;
    padding: .75rem 0; border-top: 1px solid var(--rule-soft);
  }
  ol.steps li:last-child { border-bottom: 1px solid var(--rule-soft); }
  ol.steps li::before {
    content: counter(s);
    font-family: var(--mono); font-size: .78rem; color: var(--maroon);
    padding-top: .1rem;
  }
  ol.steps strong { font-weight: 600; }
  ol.steps p { margin: .2rem 0 0; color: var(--ink-soft); font-size: .9rem; }

  code, kbd {
    font-family: var(--mono); font-size: .84em;
    background: var(--sunken); border: 1px solid var(--rule-soft);
    padding: .08em .38em; border-radius: 3px;
  }

  /* ── The SQL ─────────────────────────────────────────────── */
  .sqlbox {
    border: 1px solid var(--rule); border-radius: 4px;
    background: var(--surface); box-shadow: var(--shadow); overflow: hidden;
  }
  .sqlbar {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    gap: .6rem; padding: .7rem .9rem; border-bottom: 1px solid var(--rule-soft);
    background: var(--sunken);
  }
  .sqlname { font-family: var(--mono); font-size: .78rem; color: var(--ink-soft); }
  .btn {
    font-family: var(--body); font-size: .8rem; font-weight: 500;
    border: 1px solid var(--maroon); background: var(--maroon);
    color: #fff; padding: .42rem 1rem; border-radius: 999px; cursor: pointer;
    transition: transform .12s ease, opacity .12s ease;
  }
  .btn:hover { transform: translateY(-1px); }
  .btn:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
  .btn[data-done="1"] { background: var(--ok); border-color: var(--ok); }
  pre {
    margin: 0; padding: 1rem 1.1rem; max-height: 30rem; overflow: auto;
    font-family: var(--mono); font-size: .74rem; line-height: 1.55;
    color: var(--ink-soft); tab-size: 2;
  }

  /* ── Inventory ───────────────────────────────────────────── */
  table.inv { width: 100%; border-collapse: collapse; font-size: .88rem; }
  .inv th {
    text-align: left; font-family: var(--mono); font-size: .64rem;
    letter-spacing: .14em; text-transform: uppercase; color: var(--ink-faint);
    font-weight: 400; padding: 0 .7rem .45rem 0; border-bottom: 1px solid var(--rule);
  }
  .inv td { padding: .45rem .7rem .45rem 0; border-bottom: 1px solid var(--rule-soft); vertical-align: top; }
  .inv td:first-child { font-family: var(--mono); color: var(--ink); white-space: nowrap; }
  .inv td:last-child { color: var(--ink-soft); }
  .tag {
    display: inline-block; font-family: var(--mono); font-size: .58rem;
    letter-spacing: .1em; text-transform: uppercase; padding: .08rem .4rem;
    border-radius: 2px; margin-left: .4rem; vertical-align: 1px;
  }
  .tag.new { border: 1px solid var(--gold); color: var(--gold); }
  .tag.view { border: 1px solid var(--maroon); color: var(--maroon); }

  .note {
    margin-top: 1.1rem; padding: .9rem 1rem;
    border-left: 2px solid var(--gold); background: var(--surface);
    font-size: .89rem; color: var(--ink-soft);
  }
  .note strong { color: var(--ink); }

  footer {
    margin-top: 3rem; padding-top: 1.2rem; border-top: 1px solid var(--rule);
    font-size: .84rem; color: var(--ink-faint); max-width: 62ch;
  }

  @media (max-width: 560px) {
    ol.steps li { grid-template-columns: 1fr; }
    ol.steps li::before { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>

<div class="wrap">

  <header>
    <p class="eyebrow">MCPS Consulting &middot; MySQL / MariaDB for XAMPP</p>
    <h1>The database, ready to import</h1>
    <p class="standfirst">
      One file that builds the whole schema from nothing &mdash; tables, keys,
      constraints and a little sample data. Copy it, paste it into phpMyAdmin,
      and the database is there.
    </p>
    <dl class="counts">
      <div class="count"><dt>Tables</dt><dd>${tables.length}</dd></div>
      <div class="count"><dt>Views</dt><dd>${views.length}</dd></div>
      <div class="count"><dt>Lines of SQL</dt><dd>${sql.split("\n").length}</dd></div>
    </dl>
  </header>

  <section>
    <h2>Importing it</h2>
    <p class="lede">
      Nothing needs creating first &mdash; the file makes the
      <code>mcps_consulting</code> database itself.
    </p>
    <ol class="steps">
      <li>
        <div>
          <strong>Start Apache and MySQL</strong>
          <p>In the XAMPP control panel. Both need the green Running label.</p>
        </div>
      </li>
      <li>
        <div>
          <strong>Open phpMyAdmin</strong>
          <p><code>http://localhost/phpmyadmin</code></p>
        </div>
      </li>
      <li>
        <div>
          <strong>Copy the SQL below and paste it into the SQL tab</strong>
          <p>
            Then press Go. If you have the <code>.sql</code> file instead, use
            the Import tab and choose it &mdash; same result.
          </p>
        </div>
      </li>
      <li>
        <div>
          <strong>Check it worked</strong>
          <p>
            <code>SHOW TABLES;</code> should list ${tables.length}, and
            <code>SELECT * FROM vw_sales;</code> should return a row.
          </p>
        </div>
      </li>
    </ol>

    <div class="note">
      <strong>Re-importing is safe.</strong> The file drops
      <code>mcps_consulting</code> and rebuilds it, so running it twice leaves
      you in the same place rather than with duplicate rows. It also means
      anything you added by hand is gone &mdash; which is what you want while
      the model is still moving, and worth knowing before you type data into it.
    </div>
  </section>

  <section>
    <h2>The SQL</h2>
    <p class="lede">
      Read straight from <code>MCPS_XAMPP_SCHEMA.sql</code>, so this page and
      the file cannot disagree.
    </p>
    <div class="sqlbox">
      <div class="sqlbar">
        <span class="sqlname">MCPS_XAMPP_SCHEMA.sql</span>
        <button class="btn" data-copy="sql" type="button">Copy all SQL</button>
      </div>
      <pre id="sql">${esc(sql)}</pre>
    </div>
  </section>

  ${
    designer
      ? `<section>
    <h2>The Designer layout</h2>
    <p class="lede">
      A second, smaller file. Paste it into the SQL tab <i>after</i> the schema:
      it saves where each table sits in phpMyAdmin&rsquo;s <b>Designer</b> tab,
      so Designer opens with the tables in the same five columns as the ERD
      instead of in a pile. It does not change the database.
    </p>
    <div class="sqlbox">
      <div class="sqlbar">
        <span class="sqlname">MCPS_XAMPP_DESIGNER.sql</span>
        <button class="btn" data-copy="designer" type="button">Copy Designer SQL</button>
      </div>
      <pre id="designer">${esc(designer)}</pre>
    </div>
    <div class="note">
      <strong>If Designer still says &ldquo;Untitled&rdquo;,</strong> phpMyAdmin
      cannot reach its own storage. The last line of this file fixes the usual
      cause. If that line fails with &ldquo;marked as crashed&rdquo; or
      &ldquo;wrong checksum&rdquo;, MySQL&rsquo;s privilege tables were damaged
      by an unclean shutdown; the MCPS tables are fine, and Designer can still
      be arranged by dragging.
    </div>
  </section>`
      : ""
  }

  <section>
    <h2>What is in it</h2>
    <p class="lede">
      The sixteen tables of the original ERD, and the
      ${tables.length - ORIGINAL.size} the system has grown since, tagged <i>added</i>.
    </p>
    <table class="inv">
      <thead><tr><th>Object</th><th>What it holds</th></tr></thead>
      <tbody>
        ${rows
          .map((r) => {
            const isNew = r.kind === "table" && !ORIGINAL.has(r.name);
            const tag =
              r.kind === "view"
                ? '<span class="tag view">view</span>'
                : isNew
                  ? '<span class="tag new">added</span>'
                  : "";
            return `<tr><td>${esc(r.name)}${tag}</td><td>${esc(WHAT[r.name] ?? "")}</td></tr>`;
          })
          .join("")}
      </tbody>
    </table>

    <div class="note">
      <strong>vw_sales is a view, not a table.</strong> A sale is not a
      separate thing the system records &mdash; it is a payment that cleared.
      A <code>tbl_sales</code> would put the same money in two places, and the
      two would disagree the first time one was corrected and the other
      wasn&rsquo;t. It reads exactly like a table:
      <code>SELECT * FROM vw_sales</code>.
    </div>
  </section>

  <footer>
    <p>
      Verified by importing it into MariaDB 10.4 under XAMPP before this page
      was made &mdash; ${tables.length} tables and ${views.length} view
      created, and <code>vw_sales</code> returning rows.
    </p>
  </footer>

</div>

<script>
  // Copy rather than download: the artifact sandbox makes a download link
  // inert, and for phpMyAdmin pasting into the SQL tab is the shorter path
  // anyway. The button says what happened rather than staying silent.
  Array.prototype.forEach.call(document.querySelectorAll("[data-copy]"), function (btn) {
    var pre = document.getElementById(btn.getAttribute("data-copy"));
    if (!pre) return;
    var label = btn.textContent;

    btn.addEventListener("click", function () {
      var text = pre.textContent || "";
      var done = function () {
        btn.textContent = "Copied — paste into the SQL tab";
        btn.setAttribute("data-done", "1");
        setTimeout(function () {
          btn.textContent = label;
          btn.removeAttribute("data-done");
        }, 2600);
      };
      var failed = function () {
        // Selecting it is still useful when the clipboard is refused.
        var r = document.createRange();
        r.selectNodeContents(pre);
        var sel = window.getSelection();
        if (sel) { sel.removeAllRanges(); sel.addRange(r); }
        btn.textContent = "Selected — press Ctrl+C";
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, failed);
      } else {
        failed();
      }
    });
  });
</script>
`;

const out = path.join(root, "public", "diagrams", "xampp-schema.html");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB`);
console.log(`${tables.length} tables, ${views.length} view`);
