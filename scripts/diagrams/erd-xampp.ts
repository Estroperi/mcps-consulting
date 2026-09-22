/**
 * Check the ERD against the database XAMPP actually holds, and lay out
 * phpMyAdmin's Designer the same way the ERD is drawn.
 *
 *   npx tsx scripts/diagrams/erd-xampp.ts
 *
 * Needs MySQL running in XAMPP and MCPS_XAMPP_SCHEMA.sql imported.
 *
 * erd.ts reads the tables out of the SQL file. That is only as good as the
 * parser, and a parser can miss things: once, three columns added with
 * ALTER TABLE were in phpMyAdmin and not on the drawing. So this asks the
 * database itself — information_schema, the same catalogue phpMyAdmin's
 * Structure tab and Designer read — and fails if a single table, column,
 * nullability or foreign key differs from what the ERD shows.
 *
 * Then it writes MCPS_XAMPP_DESIGNER.sql: the Designer's saved positions,
 * one per table, taken from the ERD's own layout. Importing it (after the
 * schema) makes Designer open with the tables where the ERD has them, so a
 * screenshot of Designer and the figure in the paper are the same picture.
 * With --apply it is also imported into this machine's XAMPP straight away.
 *
 * With --export (Apache running too) it asks phpMyAdmin itself for the
 * relational schema — the same "Export schema" Designer offers — laid out
 * at those positions, and saves it as public/diagrams/erd-phpmyadmin.svg,
 * with a PNG and a PDF rendered from it. That is the ERD as XAMPP draws it,
 * as files that can be sent. phpMyAdmin's own PDF export is not used: it
 * shrinks 23 tables onto one sheet until the column names cannot be read.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { TABLES, RELATIONSHIPS, LAYOUT } from "./erd";

const DB = "mcps_consulting";
const MYSQL = process.env.MYSQL_BIN ?? "C:/xampp/mysql/bin/mysql.exe";

function query(sql: string): string[][] {
  const out = execFileSync(MYSQL, ["-u", "root", "-N", "-B", "-e", sql], { encoding: "utf8" });
  return out
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => l.split("\t"));
}

const problems: string[] = [];

/* ─── Tables and columns ─────────────────────────────────────────────── */

const liveCols = query(
  `SELECT TABLE_NAME, COLUMN_NAME, IS_NULLABLE, COLUMN_KEY
     FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = '${DB}' AND TABLE_NAME IN
          (SELECT TABLE_NAME FROM information_schema.TABLES
            WHERE TABLE_SCHEMA = '${DB}' AND TABLE_TYPE = 'BASE TABLE')
    ORDER BY TABLE_NAME, ORDINAL_POSITION`,
);

const live = new Map<string, { name: string; nullable: boolean; pk: boolean }[]>();
for (const [t, c, n, k] of liveCols) {
  if (!live.has(t)) live.set(t, []);
  live.get(t)!.push({ name: c, nullable: n === "YES", pk: k === "PRI" });
}

for (const t of TABLES) {
  const cols = live.get(t.name);
  if (!cols) {
    problems.push(`${t.name} is on the ERD but not in the database`);
    continue;
  }
  const drawn = t.columns.map((c) => c.name).join(", ");
  const held = cols.map((c) => c.name).join(", ");
  if (drawn !== held) {
    problems.push(`${t.name} columns differ\n      ERD:      ${drawn}\n      database: ${held}`);
    continue;
  }
  t.columns.forEach((c, i) => {
    if (c.nullable !== cols[i].nullable)
      problems.push(`${t.name}.${c.name} is ${c.nullable ? "NULL" : "NOT NULL"} on the ERD, ${cols[i].nullable ? "NULL" : "NOT NULL"} in the database`);
    if (c.pk !== cols[i].pk) problems.push(`${t.name}.${c.name} primary key differs`);
  });
}
for (const t of live.keys()) {
  if (!TABLES.some((x) => x.name === t)) problems.push(`${t} is in the database but not on the ERD`);
}

/* ─── Foreign keys ───────────────────────────────────────────────────── */

const liveFks = query(
  `SELECT k.TABLE_NAME, k.COLUMN_NAME, k.REFERENCED_TABLE_NAME, k.REFERENCED_COLUMN_NAME, r.DELETE_RULE
     FROM information_schema.KEY_COLUMN_USAGE k
     JOIN information_schema.REFERENTIAL_CONSTRAINTS r
       ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
    WHERE k.TABLE_SCHEMA = '${DB}' AND k.REFERENCED_TABLE_NAME IS NOT NULL`,
).map(([from, column, to, toColumn, onDelete]) => `${from}.${column} -> ${to}.${toColumn} ON DELETE ${onDelete}`);

const drawnFks = RELATIONSHIPS.map(
  (r) => `${r.from}.${r.column} -> ${r.to}.${r.toColumn} ON DELETE ${r.onDelete}`,
);
for (const f of drawnFks) if (!liveFks.includes(f)) problems.push(`on the ERD, not in the database: ${f}`);
for (const f of liveFks) if (!drawnFks.includes(f)) problems.push(`in the database, not on the ERD: ${f}`);

for (const p of problems) console.log(`  x ${p}`);
const colCount = TABLES.reduce((n, t) => n + t.columns.length, 0);
console.log(
  problems.length === 0
    ? `the ERD matches XAMPP: ${TABLES.length} tables, ${colCount} columns, ${RELATIONSHIPS.length} foreign keys`
    : `\n${problems.length} difference(s) between the ERD and the database`,
);
if (problems.length) process.exit(1);

/* ─── Designer layout ────────────────────────────────────────────────── */

/* Same columns and the same order down each column as the ERD, but not the
   same coordinates. Designer prints every column as "name : full type", so
   an ENUM spells out all its values and tbl_appointment comes out nearly
   twice as wide as its box on the ERD; its rows are taller too. Each
   Designer column is as wide as its widest table, measured from the types
   the database reports, so no table is drawn on top of its neighbour. */
const PX_PER_CHAR = 6;
const ROW_H = 23;
const HEAD_H = 26;
const GAP_X = 70;
const GAP_Y = 36;

const widest = new Map<string, number>();
for (const [t, c, type] of query(
  `SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = '${DB}'`,
)) {
  widest.set(t, Math.max(widest.get(t) ?? 0, `${c} : ${type}`.length));
}
const designerW = (t: string) =>
  Math.max(widest.get(t) ?? 0, `${DB} ${t}`.length) * PX_PER_CHAR + 50;

const colsUsed = [...new Set(TABLES.map((t) => LAYOUT[t.name].col))].sort((a, b) => a - b);
const colX = new Map<number, number>();
let sheetW = 20;
for (const c of colsUsed) {
  colX.set(c, sheetW);
  sheetW +=
    Math.max(...TABLES.filter((t) => LAYOUT[t.name].col === c).map((t) => designerW(t.name))) + GAP_X;
}

const positions: { table: string; x: number; y: number }[] = [];
for (const c of colsUsed) {
  let y = 20;
  for (const t of TABLES.filter((q) => LAYOUT[q.name].col === c).sort(
    (a, b) => LAYOUT[a.name].order - LAYOUT[b.name].order,
  )) {
    positions.push({ table: t.name, x: colX.get(c)!, y });
    y += HEAD_H + t.columns.length * ROW_H + GAP_Y;
  }
}

/* Designer keeps positions per "page"; the page whose description is the
   database's own name is the one it opens by default. */
const rows = positions.map((p) => `  ('${DB}', '${p.table}', @page, ${p.x}, ${p.y})`).join(",\n");

const designer = `-- ============================================================================
--  MCPS Consulting — phpMyAdmin Designer layout
--
--  Import this AFTER MCPS_XAMPP_SCHEMA.sql. It does not touch the
--  mcps_consulting database: it only saves where each table sits in
--  phpMyAdmin's Designer, taken from the ERD's layout, so Designer opens
--  with the tables arranged the way the ERD draws them.
--
--  phpMyAdmin → Import → choose this file → Go
--  then  mcps_consulting → Designer
--
--  Generated by scripts/diagrams/erd-xampp.ts. Safe to import again.
-- ============================================================================

DELETE FROM phpmyadmin.pma__table_coords WHERE db_name = '${DB}';
DELETE FROM phpmyadmin.pma__pdf_pages    WHERE db_name = '${DB}';

INSERT INTO phpmyadmin.pma__pdf_pages (db_name, page_descr) VALUES ('${DB}', '${DB}');
SET @page := LAST_INSERT_ID();

INSERT INTO phpmyadmin.pma__table_coords (db_name, table_name, pdf_page_number, x, y)
VALUES
${rows};

-- phpMyAdmin reads and saves Designer layouts through its control user,
-- 'pma'. Some XAMPP installs create that user with no access to the
-- phpmyadmin database, and then Designer cannot open a saved layout at all:
-- it shows "Untitled" and stacks the tables in a pile. This is the grant the
-- phpMyAdmin documentation gives for it, limited to phpMyAdmin's own tables.
-- It is last so the layout above is saved even if this line is refused.
GRANT SELECT, INSERT, UPDATE, DELETE ON phpmyadmin.* TO 'pma'@'localhost';
`;

const out = path.join(process.cwd(), "MCPS_XAMPP_DESIGNER.sql");
fs.writeFileSync(out, designer);
console.log(`${out}  ${positions.length} table positions, ${sheetW - GAP_X + 20}px wide`);

if (process.argv.includes("--apply")) {
  let refused = "";
  try {
    execFileSync(MYSQL, ["-u", "root"], { input: designer, stdio: ["pipe", "pipe", "pipe"] });
  } catch (e) {
    refused = String((e as { stderr?: Buffer }).stderr ?? e).trim();
  }
  const [[n]] = query(`SELECT COUNT(*) FROM phpmyadmin.pma__table_coords WHERE db_name = '${DB}'`);
  console.log(`applied to this XAMPP: ${n} positions saved for Designer`);
  if (refused) {
    console.log(`  but the server refused part of it:\n  ${refused}`);
    process.exit(2);
  }
}

/* ─── phpMyAdmin's own export ────────────────────────────────────────── */

const PMA = process.env.PMA_URL ?? "http://localhost/phpmyadmin";
const CHROME = process.env.CHROME_BIN ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

async function exportFromPhpMyAdmin(): Promise<void> {
  /* Every POST to phpMyAdmin carries the session's token, so open a
     session first and read the token off the page. */
  const first = await fetch(`${PMA}/index.php?route=/database/designer&db=${DB}`);
  const cookie = first.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const token = /name="token" value="([^"]+)"/.exec(await first.text())?.[1];
  if (!token) throw new Error("phpMyAdmin gave no token — is Apache running?");

  /* offline_export: take the positions from this request, the way Designer
     does when it cannot reach its own storage, rather than from a saved
     page. So the export works on this XAMPP as it is. */
  const form = new URLSearchParams({
    token,
    server: "1",
    db: DB,
    export_type: "svg",
    page_number: "-1",
    offline_export: "true",
  });
  positions.forEach((p, i) => {
    const k = i + 1;
    form.append(`t_tbl[${k}]`, p.table);
    form.append(`t_db[${k}]`, DB);
    form.append(`t_x[${k}]`, String(p.x));
    form.append(`t_y[${k}]`, String(p.y));
    form.append(`t_h[${k}]`, "1");
    form.append(`t_v[${k}]`, "1");
  });

  const res = await fetch(`${PMA}/index.php?route=/schema-export`, {
    method: "POST",
    headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const svg = await res.text();
  if (!res.ok || !svg.includes("<svg")) throw new Error(`phpMyAdmin did not return an SVG (${res.status})`);
  /* A table's title is written with a leading space: "> tbl_course<". */
  const drawn = TABLES.filter((t) => new RegExp(`>\\s*${t.name}<`).test(svg)).length;
  if (drawn !== TABLES.length) throw new Error(`the export shows ${drawn} of ${TABLES.length} tables`);

  const dir = path.join(process.cwd(), "public", "diagrams");
  const svgPath = path.join(dir, "erd-phpmyadmin.svg");
  fs.writeFileSync(svgPath, svg);

  const vb = /viewBox="([\d.\s-]+)"/.exec(svg)?.[1].split(/\s+/).map(Number) ?? [0, 0, 2000, 1200];
  const [w, h] = [Math.ceil(vb[2]), Math.ceil(vb[3])];
  console.log(`phpMyAdmin export: ${drawn} tables, ${w} x ${h}  ${svgPath}`);

  if (!fs.existsSync(CHROME)) {
    console.log("  (Chrome not found — PNG and PDF skipped)");
    return;
  }
  /* White behind it, and a page exactly the drawing's size, so the PDF is
     one sheet with nothing cropped and nothing shrunk. */
  const wrapper = path.join(dir, "erd-phpmyadmin.print.html");
  fs.writeFileSync(
    wrapper,
    `<!doctype html><style>@page{size:${w}px ${h}px;margin:0}html,body{margin:0;background:#fff}svg{display:block;width:${w}px;height:${h}px}</style>${svg.replace(/^[\s\S]*?(<svg)/, "$1")}`,
  );
  const url = `file:///${wrapper.split(path.sep).join("/")}`;
  const base = ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-pdf-header-footer"];
  execFileSync(CHROME, [...base, `--window-size=${w},${h}`, "--force-device-scale-factor=2",
    `--screenshot=${path.join(dir, "erd-phpmyadmin.png")}`, url], { stdio: "ignore" });
  execFileSync(CHROME, [...base, `--print-to-pdf=${path.join(dir, "erd-phpmyadmin.pdf")}`, url], { stdio: "ignore" });
  fs.unlinkSync(wrapper);
  console.log(`  + erd-phpmyadmin.png (2x) and erd-phpmyadmin.pdf`);
}

if (process.argv.includes("--export")) {
  exportFromPhpMyAdmin().catch((e) => {
    console.error(`  x ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  });
}
