/**
 * Harness for the contract-format gate (lib/clairea/contract-format.ts).
 *
 *   npx tsx scripts/check-contract-format.ts <file.pdf|file.docx> ...
 *
 * Prints each file's similarity to MCPS's proposal-letter format and the
 * verdict, then runs the built-in variants: the Twinbee letter reworded,
 * misspelt and trimmed, which must still pass, and look-alikes that must
 * not. Nothing is uploaded anywhere; files are read locally.
 */
import fs from "fs";
import path from "path";
import { extractText } from "@/lib/clairea/documents";
import { checkContractFormat } from "@/lib/clairea/contract-format";

function show(name: string, text: string, expect?: boolean) {
  const r = checkContractFormat(text);
  const parts = r.parts.map((p) => `${p.id}:${p.found}`).join(" ");
  const mark = expect === undefined ? "" : r.ok === expect ? "  ✓" : "  ✗ UNEXPECTED";
  console.log(`${r.ok ? "PASS" : "FAIL"} ${String(r.similarity).padStart(3)}%  ${name}${mark}`);
  console.log(`         ${parts}`);
  if (r.reason) console.log(`         ${r.reason}`);
  return r.ok === expect;
}

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

(async () => {
  let twinbee = "";
  for (const file of process.argv.slice(2)) {
    const buf = fs.readFileSync(file);
    const { text } = await extractText(buf, MIME[path.extname(file).toLowerCase()] ?? "", path.basename(file));
    if (/twinbee/i.test(file)) twinbee = text;
    show(path.basename(file), text);
  }
  if (!twinbee) return;

  console.log("\n— variants of the Twinbee letter (must pass) —");
  const letterOnly = twinbee.split(/MCPS Human Resource Consulting Services\s+Made for/i)[0]!;
  const variants: Array<[string, string, boolean]> = [
    ["letter pages only (no MCPS profile)", letterOnly, true],
    [
      "typos: Terms of Paymnet, Agred and Aproved, interventons",
      letterOnly
        .replace(/Terms of Payment/g, "Terms of Paymnet")
        .replace(/Agreed and Approved/g, "Agred and Aproved")
        .replace(/Interventions/g, "Interventons"),
      true,
    ],
    [
      "reworded: Professional Fee / Payment Terms / Conforme",
      letterOnly
        .replace(/investment cost/gi, "professional fee")
        .replace(/Terms of Payment will be/gi, "Payment terms")
        .replace(/Agreed and Approved by/gi, "Conforme:"),
      true,
    ],
    [
      "no date, no 'Dear' line",
      letterOnly.replace(/January 01, 2025/, "").replace(/Dear Sir Jay,/, ""),
      true,
    ],
    [
      "another client, short letter in the same shape",
      `March 3, 2026
Ms. Ana Reyes
HR Director
Bluepeak Foods Inc.
Pasig City
Dear Ms. Ana,
Thank you for meeting with us. Here is how we propose to partner with Bluepeak:
A. Design and delivery of 4 half-day leadership coaching sessions
B. 2 HR mentoring sessions
For the above engagement the investment is PHP 180,000.00, taxes not included.
Terms of payment: 50% upon contract signing, 50% after the last session.
Ma. Cristina Palmario – Sioson
MCPS Consulting
Agreed and Approved by:   Date: ________
Ms. Ana Reyes`,
      true,
    ],
  ];
  const lookalikes: Array<[string, string, boolean]> = [
    ["letter with no fee and no sign-off", letterOnly.split(/For the above engagement/i)[0]!, false],
    ["MCPS profile pages only", twinbee.slice(twinbee.search(/MCPS Human Resource Consulting Services\s+Made for/i)), false],
    ["empty (a scan)", "", false],
  ];
  let all = true;
  for (const [n, t, e] of variants) all = show(n, t, e) && all;
  console.log("\n— look-alikes (must fail) —");
  for (const [n, t, e] of lookalikes) all = show(n, t, e) && all;
  console.log(all ? "\nall variants as expected" : "\nSOME VARIANTS UNEXPECTED");
})();
