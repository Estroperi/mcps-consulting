// The runtime check for 022_team_erd_schema.sql: runs it on an in-memory
// PostgreSQL (PGlite) set up like the live Supabase project, and checks it
// against the team's export. Nothing here touches Supabase.
//   npm i --no-save @electric-sql/pglite
//   node scripts/diagrams/team-erd-supabase.check.mjs lib/db/migrations/022_team_erd_schema.sql scripts/diagrams/team-erd-xampp.sql
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";

const sql = fs.readFileSync(process.argv[2], "utf8");
const exp = fs.readFileSync(process.argv[3], "utf8").replace(/\r\n/g, "\n");
const S = "mcps_consulting";
let failed = 0;
const check = (what, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${!ok && detail ? `\n       ${detail}` : ""}`);
  if (!ok) failed++;
};

/* The team's export, read independently of the generator. */
const want = new Map();
for (const m of exp.matchAll(/CREATE TABLE `(\w+)` \(([\s\S]*?)\n\)/g)) {
  const cols = [...m[2].matchAll(/^\s*`(\w+)`\s+([^\s,]+(?: [^\s,]+)?)/gm)].map((c) => c[1]);
  const enums = {};
  for (const e of m[2].matchAll(/^\s*`(\w+)` enum\(([^)]*)\)/gm)) enums[e[1]] = [...e[2].matchAll(/'([^']*)'/g)].map((x) => x[1]);
  want.set(m[1], { cols, enums, pk: [] });
}
for (const m of exp.matchAll(/ALTER TABLE `(\w+)`\s+ADD PRIMARY KEY \(`(\w+)`\)/g)) want.get(m[1]).pk.push(m[2]);
const wantFks = [...exp.matchAll(/ALTER TABLE `(\w+)`([\s\S]*?);/g)].flatMap((m) =>
  [...m[2].matchAll(/CONSTRAINT `(\w+)` FOREIGN KEY \(`(\w+)`\) REFERENCES `(\w+)` \(`(\w+)`\)/g)].map((f) => `${m[1]}.${f[2]} -> ${f[3]}.${f[4]}`),
).sort();

/* A stand-in for the live project: Supabase's roles, its sign-in table, and
   some of the website's tables, with rows and the grants the API relies on. */
const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  insert into auth.users values ('00000000-0000-0000-0000-000000000001', 'tina@example.test');
  create type public.payment_status as enum ('pending', 'verified');
  create table public.profiles (id uuid primary key references auth.users (id), full_name text, role text);
  create table public.courses (id text primary key, title text, price_centavos int);
  create table public.payments (id text primary key, course_id text references public.courses (id), status public.payment_status);
  insert into public.profiles values ('00000000-0000-0000-0000-000000000001', 'Tina Sioson', 'admin');
  insert into public.courses values ('c1', 'Coaching for First-Time Managers', 450000), ('c2', 'Workplace Communication Basics', 0);
  insert into public.payments values ('p1', 'c1', 'pending');
  grant usage on schema public to anon, authenticated, service_role;
  grant select on all tables in schema public to anon, authenticated;
  grant all on all tables in schema public to service_role;
  alter table public.courses enable row level security;
`);

/* Everything outside the new schema: objects, columns, types, grants, rows. */
async function outside() {
  const q = async (s) => (await db.query(s)).rows;
  return JSON.stringify({
    namespaces: await q(`select nspname, nspacl::text from pg_namespace where nspname <> '${S}' order by 1`),
    relations: await q(`select n.nspname, c.relname, c.relkind, c.relrowsecurity, c.relacl::text,
        (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull, ',' order by a.attnum)
           from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as cols
        from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname <> '${S}'
        -- PostgreSQL keeps each new table's long values in a TOAST table of its
        -- own, in pg_toast; those belong to the new tables, not to anything else.
        and not exists (select 1 from pg_class m join pg_namespace mn on mn.oid = m.relnamespace
                         where mn.nspname = '${S}'
                           and (m.reltoastrelid = c.oid
                                or m.reltoastrelid = (select i.indrelid from pg_index i where i.indexrelid = c.oid)))
        order by 1, 2`),
    types: await q(`select n.nspname, t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname <> '${S}' order by 1, 2`),
    constraints: await q(`select c.conrelid::regclass::text, c.conname, pg_get_constraintdef(c.oid) from pg_constraint c join pg_namespace n on n.oid = c.connamespace where n.nspname <> '${S}' order by 1, 2`),
    functions: await q(`select n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname <> '${S}' order by 1, 2`),
    rows: await q(`select (select json_agg(x order by id) from public.profiles x) a, (select json_agg(x order by id) from public.courses x) b,
                          (select json_agg(x order by id) from public.payments x) c, (select json_agg(x order by id) from auth.users x) d`),
  });
}

const before = await outside();

/* First run. */
let result;
try {
  const res = await db.exec(sql);
  result = res[res.length - 1].rows[0];
} catch (e) {
  check("the file runs", false, e.message);
  process.exit(1);
}
check("the file runs start to finish", true);
check(`it reports ${want.size} tables and ${wantFks.length} relationships`,
  Number(result.tables) === want.size && Number(result.relationships) === wantFks.length, JSON.stringify(result));

const after = await outside();
if (before !== after) {
  const b = JSON.parse(before);
  const a = JSON.parse(after);
  for (const k of Object.keys(b)) {
    const bs = new Set(b[k].map((x) => JSON.stringify(x)));
    const as = new Set(a[k].map((x) => JSON.stringify(x)));
    const added = [...as].filter((x) => !bs.has(x));
    const removed = [...bs].filter((x) => !as.has(x));
    if (added.length || removed.length) {
      console.log(`       ${k}: +${added.length} -${removed.length}`);
      for (const x of added.slice(0, 6)) console.log(`         + ${x.slice(0, 160)}`);
      for (const x of removed.slice(0, 6)) console.log(`         - ${x.slice(0, 160)}`);
    }
  }
}
check("nothing outside mcps_consulting changed: no table, column, type, key, grant or row", before === after);

/* Matches the export. */
const q = async (s) => (await db.query(s)).rows;
const gotTables = (await q(`select table_name from information_schema.tables where table_schema = '${S}' and table_type = 'BASE TABLE' order by 1`)).map((r) => r.table_name);
check(`the same ${want.size} tables`, JSON.stringify(gotTables) === JSON.stringify([...want.keys()].sort()), gotTables.join(", "));

let colsOk = true;
let enumsOk = true;
let pkOk = true;
for (const [t, w] of want) {
  const got = (await q(`select column_name from information_schema.columns where table_schema = '${S}' and table_name = '${t}' order by ordinal_position`)).map((r) => r.column_name);
  if (JSON.stringify(got) !== JSON.stringify(w.cols)) {
    colsOk = false;
    console.log(`       ${t}: ${got.join(",")} vs ${w.cols.join(",")}`);
  }
  for (const [c, values] of Object.entries(w.enums)) {
    const gotVals = (await q(`select e.enumlabel from pg_attribute a join pg_class k on k.oid = a.attrelid join pg_namespace n on n.oid = k.relnamespace
                                join pg_enum e on e.enumtypid = a.atttypid
                               where n.nspname = '${S}' and k.relname = '${t}' and a.attname = '${c}' order by e.enumsortorder`)).map((r) => r.enumlabel);
    if (JSON.stringify(gotVals) !== JSON.stringify(values)) {
      enumsOk = false;
      console.log(`       ${t}.${c}: ${gotVals} vs ${values}`);
    }
  }
  const gotPk = (await q(`select a.attname from pg_index i join pg_class k on k.oid = i.indrelid join pg_namespace n on n.oid = k.relnamespace
                            join pg_attribute a on a.attrelid = k.oid and a.attnum = any(i.indkey)
                           where n.nspname = '${S}' and k.relname = '${t}' and i.indisprimary`)).map((r) => r.attname);
  if (JSON.stringify(gotPk) !== JSON.stringify(w.pk)) {
    pkOk = false;
    console.log(`       ${t} primary key: ${gotPk} vs ${w.pk}`);
  }
}
check("every table has the same columns, in the same order", colsOk);
check("every enum has the same values, in the same order", enumsOk);
check("every table has the same primary key", pkOk);

const gotFks = (await q(`select k.relname || '.' || a.attname || ' -> ' || r.relname || '.' || b.attname as fk
    from pg_constraint c
    join pg_class k on k.oid = c.conrelid join pg_namespace n on n.oid = k.relnamespace
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    join pg_class r on r.oid = c.confrelid
    join pg_attribute b on b.attrelid = c.confrelid and b.attnum = c.confkey[1]
   where c.contype = 'f' and n.nspname = '${S}' order by 1`)).map((r) => r.fk);
check(`the same ${wantFks.length} relationships, each from the same column to the same column`,
  JSON.stringify(gotFks) === JSON.stringify(wantFks),
  gotFks.filter((f) => !wantFks.includes(f)).concat(wantFks.filter((f) => !gotFks.includes(f)).map((f) => `missing ${f}`)).join("; "));

/* Closed to the website's keys. */
const rls = await q(`select count(*)::int n from pg_class k join pg_namespace n on n.oid = k.relnamespace where n.nspname = '${S}' and k.relkind = 'r' and k.relrowsecurity`);
check("row level security is on for every table", rls[0].n === want.size);
const access = await q(`select r, has_schema_privilege(r, '${S}', 'USAGE') as usage,
    (select count(*)::int from information_schema.role_table_grants g where g.table_schema = '${S}' and g.grantee = r) as grants
    from unnest(array['anon', 'authenticated', 'service_role']) r`);
check("anon, authenticated and service_role cannot open the schema or any table in it",
  access.every((a) => !a.usage && a.grants === 0), JSON.stringify(access));

/* It works as a database: one engagement from customer to payment, then undone. */
try {
  await db.exec(`
    begin;
    insert into ${S}.tbl_user (user_id, user_fname, user_sname, user_email, user_role, user_isverified, user_status) values (1, 'Maria', 'Santos', 'maria@example.test', 'customer', true, 'active');
    insert into ${S}.tbl_project (proj_id, user_id, proj_title, proj_status, proj_contractmeetings, proj_datestarted) values (1, 1, 'OD Review', 'active', 4, '2026-07-15');
    insert into ${S}.tbl_meeting (mee_id, proj_id, mee_sequence, mee_attendance) values (1, 1, 1, 'no_show');
    insert into ${S}.tbl_meeting (mee_id, proj_id, mee_sequence, mee_replaced) values (2, 1, 2, 1);
    insert into ${S}.tbl_projectdocument (doc_id, proj_id, meet_id, doc_filename, doc_type) values (1, 1, 1, 'contract.pdf', 'contract');
    insert into ${S}.tbl_invoice (inv_id, proj_id, do_id, inv_totalamount, inv_status) values (1, 1, 1, 60000.00, 'sent');
    insert into ${S}.tbl_installment (inst_id, inv_id, inst_sequence, inst_amount) values (1, 1, 1, 20000.00);
    insert into ${S}.tbl_payment (pay_id, user_id, inv_id, inst_id, pay_amount, "pay_proofFilename", pay_paymentmethod, pay_status) values (1, 1, 1, 1, 20000.00, 'receipt.png', 'GCash', 'verified');
    rollback;
  `);
  check("rows go in and the relationships hold (tried inside a transaction, then undone)", true);
} catch (e) {
  await db.exec("rollback").catch(() => {});
  check("rows go in and the relationships hold", false, e.message);
}
try {
  await db.exec(`begin; insert into ${S}.tbl_meeting (mee_id, proj_id) values (9, 999); rollback;`);
  check("a meeting for a project that does not exist is refused", false);
} catch {
  await db.exec("rollback").catch(() => {});
  check("a meeting for a project that does not exist is refused", true);
}

/* Running it a second time changes nothing and says why. */
const built = await outside() + JSON.stringify(await q(`select count(*) from pg_class k join pg_namespace n on n.oid = k.relnamespace where n.nspname = '${S}'`));
try {
  await db.exec(sql);
  check("a second run is stopped", false);
} catch (e) {
  await db.exec("rollback").catch(() => {});
  check("a second run is stopped with a plain message", /already in this database/.test(e.message), e.message);
}
const again = await outside() + JSON.stringify(await q(`select count(*) from pg_class k join pg_namespace n on n.oid = k.relnamespace where n.nspname = '${S}'`));
check("and leaves everything as it was", built === again);

/* Undo. */
await db.exec(`drop schema ${S} cascade;`);
check("drop schema mcps_consulting cascade removes it and nothing else", (await outside()) === before);

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
