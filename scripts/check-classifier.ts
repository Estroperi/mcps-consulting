/**
 * Quick harness for the document classifier.
 *
 * Exists because the rule layer is the whole feature and it can be
 * exercised without a database, a key, or a running server — which
 * matters right now, since the Supabase project is empty and the admin
 * console can't be clicked through yet.
 *
 *   npx tsx scripts/check-classifier.ts
 */

import fs from "node:fs";
import {
  classifyByRules,
  extractMeetingCount,
  extractText,
} from "../lib/clairea/documents";

type Case = {
  name: string;
  filename: string;
  mime: string;
  body: string;
  declared?: "contract" | "invoice" | "receipt" | "proposal" | "brief" | "other";
  expect: string;
  expectMismatch?: boolean;
};

const cases: Case[] = [
  {
    name: "Real contract, correctly filed",
    filename: "MCPS-Engagement-Signed.txt",
    mime: "text/plain",
    body: `THIS AGREEMENT is entered into by and between MCPS Human Resource
      Consulting Services and Acme Corp. WHEREAS the Client wishes to engage
      the Consultant; the parties hereby agree to the following terms and
      conditions. Scope of Services. Governing Law. IN WITNESS WHEREOF.`,
    declared: "contract",
    expect: "contract",
  },
  {
    name: "Meeting notes filed as a contract — should warn",
    filename: "Kickoff.txt",
    mime: "text/plain",
    body: `Minutes of the meeting held 12 March. Attendees: Tina, Wesly, HR
      team. Agenda: onboarding review. Discussion points captured below.
      Action items and next steps agreed. Follow-up scheduled.`,
    declared: "contract",
    expect: "brief",
    expectMismatch: true,
  },
  {
    name: "Invoice, unlabelled",
    filename: "doc-004.txt",
    mime: "text/plain",
    body: `INVOICE NO. INV-2026-0004. Billed to: Acme Corp. Due date:
      30 April 2026. Subtotal 50,000. VAT 12%. Total amount due 56,000.
      Payable to MCPS.`,
    expect: "invoice",
  },
  {
    name: "Unreadable Office file — filename only",
    filename: "Signed Contract Acme.docx",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    body: "PK\x03\x04 binary zip payload that cannot be read",
    declared: "contract",
    expect: "contract",
  },
  {
    name: "Nothing recognisable",
    filename: "scan001.txt",
    mime: "text/plain",
    body: "aaa bbb ccc ddd",
    expect: "other",
  },
];

let failures = 0;

async function main() {
for (const c of cases) {
  const a = await classifyByRules({
    filename: c.filename,
    mimeType: c.mime,
    buffer: Buffer.from(c.body, "utf8"),
    declared: c.declared,
  });

  const labelOk = a.label === c.expect;
  const mismatchOk = Boolean(a.mismatch) === Boolean(c.expectMismatch);
  const ok = labelOk && mismatchOk;
  if (!ok) failures++;

  console.log(`${ok ? "PASS" : "FAIL"}  ${c.name}`);
  console.log(
    `      → ${a.label} (${a.confidence}, read=${a.read}) ${
      a.mismatch ? "[WARNED]" : ""
    }`,
  );
  if (!labelOk) console.log(`      expected label ${c.expect}`);
  if (!mismatchOk) {
    console.log(`      expected mismatch=${Boolean(c.expectMismatch)}`);
  }
  console.log(`      ${a.reasons.join(" · ")}`);
  if (a.mismatch) console.log(`      "${a.mismatch.message}"`);
  console.log();
}

/* ─── Reading the session count out of a contract ────────────────────── */

console.log("── contract session count ──\n");

const countCases: Array<{ text: string; expect: number | null }> = [
  {
    text: "The Consultant shall deliver ten (10) coaching sessions to the Client.",
    expect: 10,
  },
  { text: "This engagement comprises 6 half-day workshops for senior managers.", expect: 6 },
  { text: "The parties agree to a total of 12 sessions across two quarters.", expect: 12 },
  { text: "The programme consists of twelve coaching sessions.", expect: 12 },
  { text: "The parties agree to eight (8) modules of leadership training.", expect: 8 },
  // Prose cadence is not something regexes should guess at — the console
  // must ask rather than invent a denominator.
  { text: "Delivery shall be fortnightly across two quarters.", expect: null },
  { text: "Payment of 50,000 pesos is due within 30 days of invoice.", expect: null },
];

for (const c of countCases) {
  const got = extractMeetingCount(c.text);
  const n = got?.count ?? null;
  const ok = n === c.expect;
  if (!ok) failures++;
  console.log(
    `${ok ? "PASS" : "FAIL"}  ${String(n ?? "none").padEnd(5)} ${c.text.slice(0, 58)}`,
  );
  if (!ok) console.log(`      expected ${c.expect ?? "none"}`);
  else if (got) console.log(`      from “${got.evidence}” (${got.confidence})`);
}

/* ─── A real PDF must actually be readable ───────────────────────────── */

// The regression that motivated this: extraction used to scan raw bytes
// for parenthesised text, which works only on uncompressed streams. Every
// PDF a real tool produces is FlateDecode-compressed, so this returned a
// few bytes of noise and the classifier quietly fell back to the
// filename — reading documents in name only. Asserted against a PDF in
// the repo rather than a hand-built one, because the hand-built ones are
// exactly the case that used to pass.

console.log("\n── real PDF extraction ──\n");

const realPdf = "docs/DEFENCE_SCRIPT.pdf";
if (!fs.existsSync(realPdf)) {
  console.log(`SKIP  ${realPdf} not in the repo`);
} else {
  const r = await extractText(
    fs.readFileSync(realPdf),
    "application/pdf",
    realPdf,
  );
  // A few hundred characters would mean the parser ran but found almost
  // nothing, which is the failure mode worth catching.
  const ok = r.read === "full" && r.text.length > 2000;
  if (!ok) failures++;
  console.log(
    `${ok ? "PASS" : "FAIL"}  read=${r.read} chars=${r.text.length}`,
  );
  if (!ok) console.log(`      expected read=full and >2000 chars`);
}

console.log(
  failures === 0 ? "\nAll cases passed." : `\n${failures} failed.`,
);
process.exit(failures === 0 ? 0 : 1);
}

main();
