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

import { classifyByRules } from "../lib/clairea/documents";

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

for (const c of cases) {
  const a = classifyByRules({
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

console.log(failures === 0 ? "All cases passed." : `${failures} failed.`);
process.exit(failures === 0 ? 0 : 1);
