/**
 * The entity relationship diagram, read out of the XAMPP schema.
 *
 * Nothing here is typed in by hand. The tables, their columns, their keys
 * and every relationship are parsed from MCPS_XAMPP_SCHEMA.sql — the same
 * file that gets imported into phpMyAdmin — so the ERD cannot say one
 * thing while the database says another. That is the failure mode of a
 * drawing made in a design tool: it is right the day it is drawn and
 * quietly wrong a fortnight later.
 *
 * What is authored here is the arrangement: which column of the page each
 * table sits in, and in what order. That is a composition decision and
 * there is nothing in the SQL to derive it from.
 */

import fs from "node:fs";
import path from "node:path";

export type Column = {
  name: string;
  type: string;
  pk: boolean;
  fk: boolean;
  nullable: boolean;
};

export type Table = { name: string; columns: Column[] };

export type Relationship = {
  from: string;
  column: string;
  to: string;
  toColumn: string;
  /** Whether the child row can exist without a parent. */
  optional: boolean;
  onDelete: string;
};

const sqlPath = path.join(process.cwd(), "MCPS_XAMPP_SCHEMA.sql");
const sql = fs.readFileSync(sqlPath, "utf8");

/* A column added with ALTER TABLE would be in the database and missing
   from the drawing, because only CREATE TABLE bodies are read for columns.
   That is how the meeting count and the course status once went missing
   from the ERD while phpMyAdmin showed them, so it is refused outright:
   every table in the file is created whole. */
if (/ALTERs+TABLE[sS]*?ADDs+(COLUMNs+)?w+s+(INT|VARCHAR|CHAR|TEXT|DATE|TIME|DATETIME|DECIMAL|ENUM|TINYINT)/i.test(
  sql.replace(/--.*$/gm, ""),
)) {
  throw new Error(
    "MCPS_XAMPP_SCHEMA.sql adds a column with ALTER TABLE. Put it in the CREATE TABLE instead, or the ERD will not show it.",
  );
}

/** Strip comments so a `--` line can never be read as a column. */
const clean = sql
  .split(/\r?\n/)
  .map((l) => l.replace(/--.*$/, ""))
  .join("\n");

/** Split a CREATE TABLE body on commas that are not inside brackets. */
function topLevelParts(body: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of body) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean);
}

/** INT(15) reads as INT; an ENUM's members belong in the data dictionary. */
function shortType(raw: string): string {
  const t = raw.trim();
  if (/^enum/i.test(t)) return "ENUM";
  if (/^(tiny|small|medium|big)?int\b/i.test(t)) return t.replace(/\s*\(\d+\)/, "").toUpperCase();
  return t.replace(/\s+/g, "").toUpperCase();
}

const TABLES: Table[] = [];
const RELATIONSHIPS: Relationship[] = [];

for (const m of clean.matchAll(/CREATE TABLE (\w+)\s*\(([\s\S]*?)\n\)\s*ENGINE/gi)) {
  const name = m[1];
  const parts = topLevelParts(m[2]);
  const columns: Column[] = [];
  const pks = new Set<string>();
  const fks = new Set<string>();

  for (const part of parts) {
    const pk = /^PRIMARY KEY\s*\(([^)]+)\)/i.exec(part);
    if (pk) {
      for (const c of pk[1].split(",")) pks.add(c.trim());
      continue;
    }
    const fk = /FOREIGN KEY\s*\((\w+)\)\s*REFERENCES\s+(\w+)\s*\((\w+)\)(.*)$/i.exec(part);
    if (fk) {
      fks.add(fk[1]);
      RELATIONSHIPS.push({
        from: name,
        column: fk[1],
        to: fk[2],
        toColumn: fk[3],
        optional: false,
        onDelete: (/ON DELETE (SET NULL|SET DEFAULT|NO ACTION|CASCADE|RESTRICT)\b/i.exec(fk[4])?.[1] ?? "RESTRICT").toUpperCase(),
      });
      continue;
    }
    if (/^(UNIQUE\s+)?KEY\b|^INDEX\b|^CONSTRAINT\b|^FULLTEXT\b/i.test(part)) continue;

    const col = /^(\w+)\s+(.*)$/.exec(part);
    if (!col) continue;
    const rest = col[2];
    const typeEnd = rest.search(/\s+(NOT NULL|NULL|DEFAULT|AUTO_INCREMENT|COMMENT|UNSIGNED)\b/i);
    columns.push({
      name: col[1],
      type: shortType(typeEnd === -1 ? rest : rest.slice(0, typeEnd)),
      pk: false,
      fk: false,
      nullable: !/\bNOT NULL\b/i.test(rest),
    });
  }

  for (const c of columns) {
    c.pk = pks.has(c.name);
    c.fk = fks.has(c.name);
  }
  TABLES.push({ name, columns });
}

/* Relationships added after the fact, where two tables reference each
   other and one constraint has to wait for the other table to exist. */
for (const m of clean.matchAll(
  /ALTER TABLE\s+(\w+)[\s\S]*?ADD CONSTRAINT \w+ FOREIGN KEY\s*\((\w+)\)\s*REFERENCES\s+(\w+)\s*\((\w+)\)([^;]*)/gi,
)) {
  RELATIONSHIPS.push({
    from: m[1],
    column: m[2],
    to: m[3],
    toColumn: m[4],
    optional: false,
    onDelete: (/ON DELETE (SET NULL|SET DEFAULT|NO ACTION|CASCADE|RESTRICT)\b/i.exec(m[5])?.[1] ?? "RESTRICT").toUpperCase(),
  });
  const t = TABLES.find((x) => x.name === m[1]);
  const c = t?.columns.find((x) => x.name === m[2]);
  if (c) c.fk = true;
}

/* A child whose foreign key can be NULL may exist without a parent, which
   is the difference between a circle and a bar on the parent's end. */
for (const r of RELATIONSHIPS) {
  const col = TABLES.find((t) => t.name === r.from)?.columns.find((c) => c.name === r.column);
  r.optional = col?.nullable ?? false;
}

export { TABLES, RELATIONSHIPS };

/* ─── Where each table sits ──────────────────────────────────────────── */

export type Group = { id: string; name: string; note: string };

export const GROUPS: Group[] = [
  { id: "learning", name: "Learning Hub", note: "The course catalogue and what a course is made of." },
  { id: "public", name: "Public site", note: "What the newsletter shows, and who responded to it." },
  { id: "people", name: "People and scheduling", note: "Everyone with credentials, and the consultation calendar." },
  { id: "projects", name: "Engagements", note: "A signed project, the meetings it is delivered through, and the documents shared at them." },
  { id: "money", name: "Billing and payments", note: "What an engagement was billed, line by line and instalment by instalment, and the money that came in." },
];

/**
 * Column, then order down that column. tbl_user sits at the top of the
 * middle column because almost everything points at it; putting it at
 * one edge would drag every relationship across the whole sheet.
 */
export const LAYOUT: Record<string, { group: string; col: number; order: number }> = {
  tbl_category: { group: "learning", col: 0, order: 0 },
  tbl_course: { group: "learning", col: 0, order: 1 },
  tbl_courselesson: { group: "learning", col: 0, order: 2 },
  tbl_coursesection: { group: "learning", col: 0, order: 3 },
  tbl_sectionoption: { group: "learning", col: 0, order: 4 },

  tbl_content: { group: "public", col: 1, order: 0 },
  tbl_contenttag: { group: "public", col: 1, order: 1 },
  tbl_feedback: { group: "public", col: 1, order: 2 },
  tbl_subscriber: { group: "public", col: 1, order: 3 },
  tbl_event: { group: "public", col: 1, order: 4 },
  tbl_eventregistration: { group: "public", col: 1, order: 5 },
  tbl_enrollment: { group: "public", col: 1, order: 6 },

  tbl_user: { group: "people", col: 2, order: 0 },
  tbl_appointment: { group: "people", col: 2, order: 1 },
  tbl_blockedschedule: { group: "people", col: 2, order: 2 },
  tbl_inquiry: { group: "people", col: 2, order: 3 },
  tbl_setting: { group: "people", col: 2, order: 4 },

  tbl_project: { group: "projects", col: 3, order: 0 },
  tbl_meeting: { group: "projects", col: 3, order: 1 },
  tbl_projectdocument: { group: "projects", col: 3, order: 2 },

  tbl_invoice: { group: "money", col: 4, order: 0 },
  tbl_invoiceitem: { group: "money", col: 4, order: 1 },
  tbl_installment: { group: "money", col: 4, order: 2 },
  tbl_payment: { group: "money", col: 4, order: 3 },
};

/** One line each, for the page. Plain words, not a restatement of the name. */
export const WHAT: Record<string, string> = {
  tbl_user: "Everyone who can sign in, their role, and whether the account is still active",
  tbl_category: "Categories for content and courses",
  tbl_content: "Newsletter posts, drafts until they are published",
  tbl_contenttag: "A topic tag on a newsletter post",
  tbl_event: "Free webinars, open until they start or fill",
  tbl_course: "The Learning Hub catalogue",
  tbl_courselesson: "A lesson inside a course",
  tbl_coursesection: "A section inside a lesson",
  tbl_sectionoption: "An answer option in a section",
  tbl_feedback: "A comment under a newsletter post",
  tbl_subscriber: "The newsletter list, one signed-in account each",
  tbl_eventregistration: "One seat at one event",
  tbl_enrollment: "One customer on one course",
  tbl_appointment: "A consultation request and what was decided",
  tbl_blockedschedule: "A slot nobody can book",
  tbl_inquiry: "A question the assistant could not answer",
  tbl_project: "A signed engagement",
  tbl_meeting: "One session of an engagement",
  tbl_projectdocument: "A contract or a document from a session",
  tbl_invoice: "What an engagement was billed, against its contract",
  tbl_invoiceitem: "One line of an invoice",
  tbl_installment: "One due date of an invoice's payment plan",
  tbl_payment: "Money received, against an instalment or an enrolment",
  tbl_setting: "System settings",
};
