/**
 * Read the live Supabase schema into supabase-schema.json. Read-only.
 *
 *   npx tsx scripts/diagrams/supabase-snapshot.ts
 *
 * The tables, their columns and the foreign keys between them come from
 * the database itself, through the OpenAPI description PostgREST serves
 * with the service key. Two things that description cannot show are read
 * from the SQL the project ran instead:
 *
 *   - links to auth.users, Supabase's own sign-in table, which lives
 *     outside the public schema the API describes
 *   - which names are views, which the API lists beside the tables
 *
 * Nothing is written to the database. The snapshot is what erd-supabase.ts
 * draws from, so the drawing can be rebuilt without a connection.
 */

import fs from "node:fs";
import path from "node:path";

type Col = { name: string; type: string; pk: boolean; fk?: { table: string; column: string } };
type Snapshot = {
  takenAt: string;
  tables: { name: string; columns: Col[] }[];
  views: string[];
};

const root = process.cwd();
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(root, ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error(".env.local has no Supabase URL or service key");

/** Postgres type names, written the short way the dashboard writes them. */
function shortType(format = "", type = ""): string {
  const f = format || type;
  const map: Record<string, string> = {
    "timestamp with time zone": "timestamptz",
    "timestamp without time zone": "timestamp",
    "time without time zone": "time",
    "character varying": "varchar",
    "double precision": "float8",
    "text[]": "text[]",
    boolean: "bool",
    integer: "int4",
    bigint: "int8",
  };
  return map[f] ?? f;
}

async function main() {
  const res = await fetch(`${url}/rest/v1/`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/openapi+json" },
  });
  if (!res.ok) throw new Error(`Supabase answered ${res.status}`);
  const spec = (await res.json()) as {
    definitions: Record<string, { properties?: Record<string, { format?: string; type?: string; description?: string }> }>;
  };

  /* The SQL the project ran: SUPABASE_SETUP.sql and every migration. */
  const sqlFiles = [
    path.join(root, "SUPABASE_SETUP.sql"),
    ...fs
      .readdirSync(path.join(root, "lib", "db", "migrations"))
      .filter((f) => f.endsWith(".sql"))
      .map((f) => path.join(root, "lib", "db", "migrations", f)),
  ];
  const sql = sqlFiles.map((f) => fs.readFileSync(f, "utf8")).join("\n").replace(/--.*$/gm, "");

  const views = [...sql.matchAll(/create\s+(?:or\s+replace\s+)?view\s+public\.(\w+)/gi)].map((m) => m[1]);

  /* column → auth.users, from CREATE TABLE bodies and ALTER TABLE ... ADD. */
  const authLinks = new Set<string>();
  for (const m of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?public\.(\w+)\s*\(([\s\S]*?)\n\);/gi)) {
    for (const line of m[2].split("\n")) {
      const c = /^\s*(\w+)\s+uuid\b[^,]*references\s+auth\.users/i.exec(line);
      if (c) authLinks.add(`${m[1]}.${c[1]}`);
    }
  }
  for (const m of sql.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?public\.(\w+)\s+add\s+column\s+(?:if\s+not\s+exists\s+)?(\w+)\s+uuid\b[^;]*?references\s+auth\.users/gi)) {
    authLinks.add(`${m[1]}.${m[2]}`);
  }

  const snap: Snapshot = { takenAt: new Date().toISOString(), tables: [], views: [] };
  for (const [name, def] of Object.entries(spec.definitions ?? {})) {
    if (views.includes(name)) {
      snap.views.push(name);
      continue;
    }
    const columns: Col[] = Object.entries(def.properties ?? {}).map(([col, p]) => {
      const d = p.description ?? "";
      const fk = /Foreign Key to `([\w]+)\.([\w]+)`/.exec(d);
      const c: Col = { name: col, type: shortType(p.format, p.type), pk: /Primary Key/.test(d) };
      if (fk) c.fk = { table: fk[1], column: fk[2] };
      else if (authLinks.has(`${name}.${col}`)) c.fk = { table: "auth.users", column: "id" };
      return c;
    });
    snap.tables.push({ name, columns });
  }
  snap.tables.sort((a, b) => a.name.localeCompare(b.name));

  const out = path.join(root, "scripts", "diagrams", "supabase-schema.json");
  fs.writeFileSync(out, JSON.stringify(snap, null, 2) + "\n");
  const fks = snap.tables.reduce((n, t) => n + t.columns.filter((c) => c.fk).length, 0);
  console.log(`${snap.tables.length} tables, ${fks} foreign keys (auth.users links: ${[...authLinks].filter((l) => snap.tables.some((t) => l.startsWith(t.name + "."))).length}), views: ${snap.views.join(", ") || "none"}`);
  console.log(out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
