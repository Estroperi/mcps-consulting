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
    <h2>The blocked schedule belongs to the appointments</h2>
    <p class="lede">
      This was the one relationship the hand-drawn version had in the wrong
      place, joined to the inquiries.
    </p>
    <p class="note">
      <b>It is joined to <code>tbl_appointment</code> now.</b> Approving an
      appointment blocks the slot it takes, and <code>block.app_id</code> says
      which appointment did the blocking. It is nullable because the admin also
      blocks dates nobody asked for — a holiday, a leave day — and those rows
      have no appointment behind them, which is why the parent end carries a
      circle. An inquiry has nothing to do with the calendar; it is a question
      waiting for an answer.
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
      <li>Open <code>http://localhost/phpmyadmin</code>.</li>
      <li>Create a database named <code>mcps_consulting</code>, collation <code>utf8mb4_general_ci</code>.</li>
      <li>Select it, open the <b>Import</b> tab, choose <code>MCPS_XAMPP_SCHEMA.sql</code>, and press Go.</li>
      <li>Check that ${TABLES.length} tables appear in the left-hand list.</li>
    </ol>
    <p class="note">
      The tables are InnoDB, not MyISAM. That is what makes the relationships
      on this diagram real: MyISAM accepts a foreign key and silently ignores
      it, so a drawing full of lines would describe constraints the database
      was never enforcing. Import order is handled inside the file — a
      relationship between two tables that reference each other is added after
      both exist.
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
