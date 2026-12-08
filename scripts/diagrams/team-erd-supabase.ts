/**
 * The team's ERD, built in Supabase.
 *
 *   npx tsx scripts/diagrams/team-erd-supabase.ts
 *
 * Reads the team's phpMyAdmin export of their XAMPP database
 * (team-erd-xampp.sql: the 24-table mcps_consulting design they present)
 * and writes the same tables, columns, keys and links as PostgreSQL, in a
 * schema of their own named mcps_consulting:
 *
 *   lib/db/migrations/022_team_erd_schema.sql
 *
 * Run once in the Supabase SQL editor, it gives Supabase's Schema
 * Visualizer the team's ERD to draw. The website never reads this schema:
 * it keeps using its own tables in public, and the file creates things
 * only inside mcps_consulting. The checks at the bottom fail the build if
 * the output would reach anywhere else, change or delete anything, or
 * leave out a table, column, key or link that is in the export.
 *
 * MySQL types become their PostgreSQL equivalents, since PostgreSQL has
 * no display widths and no tinyint or datetime:
 *   int(n) → integer          tinyint(1) → boolean
 *   datetime → timestamp      decimal(p,s) → numeric(p,s)
 *   enum(...) → an enum type named "enum" (plus trailing spaces), so the Visualizer says enum
 *   varchar(n), char(n), text, date and time stay as they are.
 */

import fs from "node:fs";
import path from "node:path";

type Col = { name: string; mysql: string; pg: string; notNull: boolean; enumValues?: string[]; enumKey?: string };
type Table = { name: string; cols: Col[]; pk: string[]; keys: { name: string; cols: string[]; unique: boolean }[] };
type Fk = { table: string; name: string; cols: string[]; refTable: string; refCols: string[]; onDelete?: string; onUpdate?: string };

const SCHEMA = "mcps_consulting";
const root = process.cwd();
const SOURCE = path.join(root, "scripts", "diagrams", "team-erd-xampp.sql");
const OUT = path.join(root, "lib", "db", "migrations", "022_team_erd_schema.sql");

const problems: string[] = [];

/* ─── Reading the export ─────────────────────────────────────────────── */

const raw = fs
  .readFileSync(SOURCE, "utf8")
  .replace(/\r\n/g, "\n")
  .replace(/\/\*![\s\S]*?\*\/;?/g, "")
  .split("\n")
  .filter((l) => !/^\s*--/.test(l))
  .join("\n");

const tables = new Map<string, Table>();
const fks: Fk[] = [];

const ident = (s: string) => s.replace(/`/g, "").trim();
const colList = (s: string) => s.split(",").map(ident);

for (const m of raw.matchAll(/CREATE TABLE `(\w+)` \(([\s\S]*?)\n\)[^;]*;/g)) {
  const t: Table = { name: m[1], cols: [], pk: [], keys: [] };
  for (const line of m[2].split("\n").map((l) => l.trim().replace(/,$/, "")).filter(Boolean)) {
    const c = /^`(\w+)`\s+(enum\((?:'[^']*'(?:,'[^']*')*)\)|[a-z]+(?:\(\d+(?:,\d+)?\))?)\s*(.*)$/i.exec(line);
    if (!c) {
      problems.push(`${t.name}: cannot read the line "${line}"`);
      continue;
    }
    const [, name, type, rest] = c;
    const mods = rest.trim().toUpperCase();
    if (mods !== "NOT NULL" && mods !== "DEFAULT NULL" && mods !== "NULL" && mods !== "") {
      problems.push(`${t.name}.${name}: "${rest}" is not handled`);
    }
    t.cols.push({ name, mysql: type, pg: "", notNull: mods === "NOT NULL" });
  }
  tables.set(t.name, t);
}

for (const m of raw.matchAll(/ALTER TABLE `(\w+)`\s+([\s\S]*?);/g)) {
  const t = tables.get(m[1]);
  if (!t) {
    problems.push(`ALTER TABLE ${m[1]}, which the export never creates`);
    continue;
  }
  for (const clause of m[2].split(/,\s*\n/).map((s) => s.trim())) {
    let x: RegExpExecArray | null;
    if ((x = /^ADD PRIMARY KEY \(([^)]+)\)$/.exec(clause))) t.pk = colList(x[1]);
    else if ((x = /^ADD (UNIQUE )?KEY `(\w+)` \(([^)]+)\)$/.exec(clause)))
      t.keys.push({ name: x[2], cols: colList(x[3]), unique: Boolean(x[1]) });
    else if (
      (x = /^ADD CONSTRAINT `(\w+)` FOREIGN KEY \(([^)]+)\) REFERENCES `(\w+)` \(([^)]+)\)(?: ON DELETE (CASCADE|SET NULL|RESTRICT|NO ACTION))?(?: ON UPDATE (CASCADE|SET NULL|RESTRICT|NO ACTION))?$/.exec(
        clause,
      ))
    )
      fks.push({ table: t.name, name: x[1], cols: colList(x[2]), refTable: x[3], refCols: colList(x[4]), onDelete: x[5], onUpdate: x[6] });
    else problems.push(`${t.name}: cannot read "${clause}"`);
  }
}

/* ─── Translating ───────────────────────────────────────────────────── */

/** The type name each enum column gets: "enum", "enum ", "enum  ", … */
const enumName = new Map<string, string>();

/** Quote a name only when PostgreSQL would otherwise fold it to lower case. */
const q = (s: string) => (/^[a-z_][a-z0-9_]*$/.test(s) ? s : `"${s}"`);
const qualified = (s: string) => `${SCHEMA}.${q(s)}`;

const enums = new Map<string, string[]>();
for (const t of tables.values()) {
  for (const c of t.cols) {
    const e = /^enum\((.*)\)$/i.exec(c.mysql);
    const d = /^(decimal|numeric)\((\d+),(\d+)\)$/i.exec(c.mysql);
    const v = /^(varchar|char)\((\d+)\)$/i.exec(c.mysql);
    const base = c.mysql.replace(/\(.*$/, "").toLowerCase();
    if (e) {
      const values = [...e[1].matchAll(/'([^']*)'/g)].map((x) => x[1]);
      const typeName = `${t.name}.${c.name}`;
      const seen = enums.get(typeName);
      if (seen && seen.join("|") !== values.join("|")) problems.push(`two different enums would both be named ${typeName}`);
      enums.set(typeName, values);
      c.enumValues = values;
      c.enumKey = typeName;
    } else if (base === "tinyint" && /\(1\)/.test(c.mysql)) c.pg = "boolean";
    else if (base === "int" || base === "integer" || base === "mediumint") c.pg = "integer";
    else if (base === "smallint" || base === "tinyint") c.pg = "smallint";
    else if (base === "bigint") c.pg = "bigint";
    else if (base === "datetime" || base === "timestamp") c.pg = "timestamp";
    else if (base === "date" || base === "time" || base === "text") c.pg = base;
    else if (d) c.pg = `numeric(${d[2]},${d[3]})`;
    else if (v) c.pg = `${v[1].toLowerCase()}(${v[2]})`;
    else problems.push(`${t.name}.${c.name}: no PostgreSQL type for ${c.mysql}`);
  }
}

/* Supabase's Schema Visualizer prints a column's type by its name, and the
   team wants every ENUM to read just "enum" (15 October 2026). Two types
   cannot share a name, so each is "enum" with its own number of trailing
   spaces, which no screen shows; a comment on each names its column. */
[...enums.keys()].forEach((key, i) => enumName.set(key, `enum${" ".repeat(i)}`));
for (const t of tables.values()) {
  for (const c of t.cols) if (c.enumKey) c.pg = qualified(enumName.get(c.enumKey)!);
}

/* ─── Writing ───────────────────────────────────────────────────────── */

const L: string[] = [];
const all = [...tables.values()];
const sqlString = (s: string) => `'${s.replace(/'/g, "''")}'`;

L.push(
  `-- ============================================================================`,
  `--  022 — The team's ERD, built in Supabase`,
  `--`,
  `--  Generated by scripts/diagrams/team-erd-supabase.ts from the team's XAMPP`,
  `--  export (scripts/diagrams/team-erd-xampp.sql). Do not edit by hand.`,
  `--`,
  `--  Creates the ${all.length} tables of the mcps_consulting ERD, with their keys and`,
  `--  their ${fks.length} relationships, in a schema of their own: ${SCHEMA}. Supabase's`,
  `--  Schema Visualizer then draws the ERD (Database → Schema Visualizer →`,
  `--  choose ${SCHEMA}).`,
  `--`,
  `--  The website is not affected. It keeps using its own tables and never reads`,
  `--  this schema. Nothing here changes or deletes anything that already exists,`,
  `--  and the website's keys are given no access to these tables.`,
  `--`,
  `--  MySQL types are written as their PostgreSQL equivalents: int(n) as integer,`,
  `--  tinyint(1) as boolean, datetime as timestamp, decimal as numeric, and each`,
  `--  enum as an enum type named after its column.`,
  `--`,
  `--  Run it once. To remove it again:  drop schema ${SCHEMA} cascade;`,
  `-- ============================================================================`,
  ``,
  `begin;`,
  ``,
  `-- Stop, having changed nothing, if the schema is already here.`,
  `do $$`,
  `begin`,
  `  if exists (select 1 from pg_namespace where nspname = ${sqlString(SCHEMA)}) then`,
  `    raise exception ${sqlString(`The schema ${SCHEMA} is already in this database, so nothing was changed. To build it again, first run: drop schema ${SCHEMA} cascade;`)};`,
  `  end if;`,
  `end $$;`,
  ``,
  `create schema ${SCHEMA};`,
  `comment on schema ${SCHEMA} is ${sqlString("The team's ERD (the XAMPP mcps_consulting design). The website does not use this schema.")};`,
  ``,
  `-- Enum types, one per enum column`,
);
for (const [key, values] of enums) {
  const name = enumName.get(key)!;
  L.push(`create type ${qualified(name)} as enum (${values.map(sqlString).join(", ")});`);
  L.push(`comment on type ${qualified(name)} is ${sqlString(key)};`);
}
L.push(``);

for (const t of all) {
  L.push(`create table ${qualified(t.name)} (`);
  const lines = t.cols.map((c) => `  ${q(c.name).padEnd(24)} ${c.pg}${c.notNull ? " not null" : ""}`);
  if (t.pk.length) lines.push(`  primary key (${t.pk.map(q).join(", ")})`);
  L.push(lines.join(",\n"), `);`, ``);
}

L.push(`-- Indexes, as the export has them`);
for (const t of all) {
  for (const k of t.keys) {
    L.push(`create ${k.unique ? "unique " : ""}index ${q(k.name)} on ${qualified(t.name)} (${k.cols.map(q).join(", ")});`);
  }
}
L.push(``, `-- Relationships`);
for (const f of fks) {
  L.push(
    `alter table ${qualified(f.table)} add constraint ${q(f.name)} foreign key (${f.cols.map(q).join(", ")}) references ${qualified(f.refTable)} (${f.refCols.map(q).join(", ")})` +
      `${f.onDelete ? ` on delete ${f.onDelete.toLowerCase()}` : ""}${f.onUpdate ? ` on update ${f.onUpdate.toLowerCase()}` : ""};`,
  );
}

L.push(
  ``,
  `-- Closed to the website's keys: row level security on every table, and no`,
  `-- privileges for the roles the website's API uses.`,
);
for (const t of all) L.push(`alter table ${qualified(t.name)} enable row level security;`);
L.push(
  `do $$`,
  `declare r text;`,
  `begin`,
  `  foreach r in array array['anon', 'authenticated', 'service_role'] loop`,
  `    if exists (select 1 from pg_roles where rolname = r) then`,
  `      execute format('revoke all on schema ${SCHEMA} from %I', r);`,
  `      execute format('revoke all on all tables in schema ${SCHEMA} from %I', r);`,
  `    end if;`,
  `  end loop;`,
  `end $$;`,
  ``,
  `commit;`,
  ``,
  `-- What was built`,
  `select`,
  `  (select count(*) from information_schema.tables`,
  `     where table_schema = ${sqlString(SCHEMA)} and table_type = 'BASE TABLE') as tables,`,
  `  (select count(*) from information_schema.table_constraints`,
  `     where table_schema = ${sqlString(SCHEMA)} and constraint_type = 'FOREIGN KEY') as relationships;`,
  ``,
);

const sql = L.join("\n");

/* ─── Checks ─────────────────────────────────────────────────────────── */

// Everything the export has is here.
if (all.length === 0) problems.push("the export has no tables");
for (const t of all) {
  if (!t.pk.length) problems.push(`${t.name} has no primary key`);
  for (const c of t.pk) if (!t.cols.some((x) => x.name === c)) problems.push(`${t.name}: primary key column ${c} does not exist`);
  for (const k of t.keys) for (const c of k.cols) if (!t.cols.some((x) => x.name === c)) problems.push(`${t.name}: index ${k.name} names ${c}, which does not exist`);
  if (!new RegExp(`create table ${qualified(t.name).replace(/\./g, "\\.")} \\(`).test(sql)) problems.push(`${t.name} is missing from the output`);
}
for (const f of fks) {
  const ref = tables.get(f.refTable);
  if (!ref) problems.push(`${f.name} points at ${f.refTable}, which is not in the export`);
  else for (const c of f.refCols) if (!ref.cols.some((x) => x.name === c)) problems.push(`${f.name} points at ${f.refTable}.${c}, which does not exist`);
  const own = tables.get(f.table)!;
  for (const c of f.cols) if (!own.cols.some((x) => x.name === c)) problems.push(`${f.name} starts at ${f.table}.${c}, which does not exist`);
}

// Nothing reaches outside the schema, and nothing already there is changed.
const code = sql
  .split("\n")
  .filter((l) => !/^\s*--/.test(l))
  .join("\n")
  // the two messages written for people, not run
  .replace(/raise exception '(?:[^']|'')*'/g, "")
  .replace(/comment on schema \w+ is '(?:[^']|'')*'/g, "");
for (const bad of [/\bpublic\./i, /\bauth\./i, /\bstorage\./i, /^\s*(drop|truncate|delete|update|insert|grant)\b/im, /\brename\b/i]) {
  if (bad.test(code)) problems.push(`the output matches ${bad}, which must not happen`);
}
for (const stmt of code.split(";").map((s) => s.trim()).filter(Boolean)) {
  const head = stmt.split("\n")[0];
  if (/^(create|alter|comment)\b/i.test(stmt) && !stmt.includes(`${SCHEMA}.`) && !/^create schema /i.test(stmt)) {
    problems.push(`"${head}" does not name ${SCHEMA}`);
  }
}

if (problems.length) {
  for (const p of problems) console.log(`  x ${p}`);
  console.log(`\n${problems.length} problem(s); nothing written`);
  process.exit(1);
}

fs.writeFileSync(OUT, sql);

/* 028: the same build, for a database where 022 has already run. The
   design changed on 7 October 2026 (registration, account status, the
   team roster, connected courses, lesson progress; no course prices) and
   on 9 October (the booking topic, why a session didn't push through) and
   10 October (the contract's details, session codes and check-ins), and
   the schema only exists for the Schema Visualizer to draw — it holds no
   data — so it is rebuilt rather than altered: altering would put the new
   user columns at the end of the table instead of where the design has
   them. It stops, having changed nothing, if any table holds a row. */
const OUT_UPDATE = path.join(root, "lib", "db", "migrations", "028_team_erd_update.sql");
const guardStart = sql.indexOf("-- Stop, having changed nothing, if the schema is already here.");
const guardEnd = sql.indexOf(`create schema ${SCHEMA};`);
if (guardStart < 0 || guardEnd < 0) throw new Error("022's guard was not found");
const update = [
  `-- ============================================================================`,
  `--  028 — The team's ERD in Supabase, rebuilt for the October and 9 December 2026 changes`,
  `--`,
  `--  Generated by scripts/diagrams/team-erd-supabase.ts. Do not edit by hand.`,
  `--`,
  `--  For a database where 022 has already run. Rebuilds the ${SCHEMA} schema`,
  `--  as the updated design: ${all.length} tables and ${fks.length} relationships. What changed:`,
  `--    tbl_user          user_country, user_company, user_deactivatedat,`,
  `--                      user_deletedat; user_status can be 'deleted', and since`,
  `--                      13 October 'blocked' (a customer the consultant blocked);`,
  `--                      user_role reads 'consultant' for 'admin' (13 October)`,
  `--    tbl_course        no course_type (free/premium), no course_price;`,
  `--                      course_delivery, async or sync (13 October)`,
  `--    tbl_inquiry       inq_conversation, the Clairéa chat an escalated inquiry`,
  `--                      carries; inq_reason and inq_status as the contact form`,
  `--                      and the inquiry list have them (15 October)`,
  `--    tbl_project       proj_status draft, active or archived (15 October)`,
  `--    every ENUM      named "enum", so Supabase's Schema Visualizer shows just`,
  `--                      enum; the names differ only by trailing spaces, and a`,
  `--                      comment on each type names its column`,
  `--    tbl_enrollment    enroll_progress in place of enroll_accessgranted`,
  `--    tbl_payment       no enroll_id: payments settle invoices only`,
  `--    tbl_lessonprogress, tbl_projectcourse, tbl_projectparticipant: new`,
  `--    tbl_appointment   app_topic, app_description (9 October: what the`,
  `--                      customer wants to discuss)`,
  `--    tbl_meeting       mee_missedreason (9 October: why a session didn't`,
  `--                      push through); mee_accesscode, course_id (10 October:`,
  `--                      the code a held session gives and the course it opens)`,
  `--    tbl_project       proj_contactperson, proj_contactposition,`,
  `--                      proj_companyaddress, proj_proposaldate, proj_investment,`,
  `--                      proj_paymentterms (10 October: the contract's details)`,
  `--    tbl_sessioncheckin  new (10 October: who typed a session's code)`,
  `--    tbl_enrollment    enroll_completedat (9 December: the date and time on`,
  `--                      the e-certificate)`,
  `--    tbl_event         event_pubmat (9 December: the image posted with it)`,
  `--    tbl_payment       pay_referencenumber up to 40 characters: a GCash or Maya`,
  `--                      reference, a Xendit payment ID or a cash OR number`,
  `--    tbl_courserating  new (9 December: a learner's stars, recommendation and`,
  `--                      comment on a course, one per learner per course)`,
  `--    tbl_paymentchannel  new (9 December: the GCash and Maya accounts and QR`,
  `--                      codes the accountant manages)`,
  `--`,
  `--  The website is not affected: it never reads ${SCHEMA}. The schema only`,
  `--  exists for Database → Schema Visualizer, and it holds no data, so it is`,
  `--  dropped and built again. If any of its tables holds a row, this stops`,
  `--  without changing anything.`,
  `-- ============================================================================`,
  ``,
  `begin;`,
  ``,
  `-- Stop, having changed nothing, if any table in the schema holds data.`,
  `do $$`,
  `declare t text; n bigint;`,
  `begin`,
  `  for t in select table_name from information_schema.tables`,
  `           where table_schema = ${sqlString(SCHEMA)} and table_type = 'BASE TABLE' loop`,
  `    execute format('select count(*) from ${SCHEMA}.%I', t) into n;`,
  `    if n > 0 then`,
  `      raise exception '${SCHEMA}.% holds % row(s), so nothing was changed.', t, n;`,
  `    end if;`,
  `  end loop;`,
  `end $$;`,
  ``,
  `drop schema if exists ${SCHEMA} cascade;`,
  ``,
].join("\n");
fs.writeFileSync(OUT_UPDATE, update + sql.slice(guardEnd));

/* The same design as data, for erd-team.ts to draw: each column with the
   type name Supabase's Schema Visualizer shows for it (type), and the type
   as the team's design declares it, written the way the paper's ERD shows
   it (paper): INT(15), VARCHAR(60), DECIMAL(10,2), ENUM, DATETIME. */
const paperType = (c: Col) => (c.enumValues ? "ENUM" : c.mysql.replace(/\s+/g, "").toUpperCase());
const shown = (c: Col) =>
  c.enumValues
    ? "enum"
    : ({ integer: "int4", boolean: "bool", smallint: "int2", bigint: "int8" } as Record<string, string>)[c.pg] ??
      c.pg.replace(/\(.*$/, "").replace(/^char$/, "bpchar");
const fkOf = new Map(fks.map((f) => [`${f.table}.${f.cols[0]}`, f]));
fs.writeFileSync(
  path.join(root, "scripts", "diagrams", "team-erd-schema.json"),
  JSON.stringify(
    {
      source: "scripts/diagrams/team-erd-xampp.sql",
      schema: SCHEMA,
      tables: all.map((t) => ({
        name: t.name,
        columns: t.cols.map((c) => {
          const f = fkOf.get(`${t.name}.${c.name}`);
          return { name: c.name, type: shown(c), paper: paperType(c), ...(c.enumValues ? { values: c.enumValues } : {}), pk: t.pk.includes(c.name), ...(f ? { fk: { table: f.refTable, column: f.refCols[0] } } : {}) };
        }),
      })),
    },
    null,
    2,
  ) + "\n",
);
const cols = all.reduce((n, t) => n + t.cols.length, 0);
const keys = all.reduce((n, t) => n + t.keys.length, 0);
console.log(`${path.relative(root, OUT)}`);
console.log(`${all.length} tables  ${cols} columns  ${fks.length} relationships  ${keys} indexes  ${enums.size} enum types`);
console.log(`everything in the export is here; nothing outside ${SCHEMA} is touched`);
