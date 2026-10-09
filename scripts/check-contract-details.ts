/**
 * Harness for reading who a contract is with (extractContractDetails).
 *
 *   npx tsx scripts/check-contract-details.ts
 *
 * The New Project form fills its details from these; a wrong read here
 * would put a project on the wrong company, so each written form is pinned.
 */
import { extractContractDetails, extractSignedDate } from "../lib/clairea/documents";

const cases: Array<{ name: string; text: string; org: string | null; title?: string | null; emails?: string[] }> = [
  {
    name: "by and between, MCPS first",
    text: `THIS AGREEMENT is entered into by and between MCPS Human Resource
      Consulting Services and Acme Corp. WHEREAS the Client wishes to engage`,
    org: "Acme Corp",
  },
  {
    name: "named as the Client",
    text: `This Consulting Agreement is made this 12th day of June, 2026 by and between
MCPS Consulting, a sole proprietorship with office at Quezon City (the "Consultant"),
and Mariposa Group, Inc., a corporation (the "Client").
Program: Leadership Academy Rollout
Contact: hr.head@mariposa.ph / tina@mcpsconsulting.com`,
    org: "Mariposa Group, Inc.",
    title: "Leadership Academy Rollout",
    emails: ["hr.head@mariposa.ph", "tina@mcpsconsulting.com"],
  },
  {
    name: "labelled client line",
    text: `CONSULTING SERVICES CONTRACT
Client: Tessera Tech Solutions
Project Title: Culture and Engagement Survey
Email: people@tessera.tech`,
    org: "Tessera Tech Solutions",
    title: "Culture and Engagement Survey",
    emails: ["people@tessera.tech"],
  },
  {
    name: "client first in between",
    text: `entered into by and between Aboitiz Power Corporation, represented by its HR Director, and MCPS Consulting. WHEREAS`,
    org: "Aboitiz Power Corporation",
  },
  {
    name: "nothing to read",
    text: `Minutes of the meeting. Attendees: Tina. Agenda.`,
    org: null,
    title: null,
    emails: [],
  },
];

let bad = 0;
for (const c of cases) {
  const d = extractContractDetails(c.text);
  const org = d.organization?.value ?? null;
  const okOrg = org === c.org;
  const okTitle = c.title === undefined || (d.title?.value ?? null) === c.title;
  const okEmails = c.emails === undefined || JSON.stringify(d.emails) === JSON.stringify(c.emails);
  const ok = okOrg && okTitle && okEmails;
  if (!ok) bad++;
  console.log(ok ? "PASS" : "FAIL", c.name, "→", JSON.stringify({ org, title: d.title?.value ?? null, emails: d.emails, ev: d.organization?.evidence }));
}
// "made this 12th day of June, 2026" is a signing date too.
const signed = extractSignedDate(cases[1].text);
if (signed?.date !== "2026-06-12") {
  bad++;
  console.log("FAIL", "signed date from made this …", "→", JSON.stringify(signed));
} else console.log("PASS", "signed date from made this …");

console.log(bad ? `\n${bad} case(s) failed.` : "\nAll cases passed.");
process.exit(bad ? 1 : 0);
