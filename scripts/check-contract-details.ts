/**
 * Harness for reading who a contract is with (extractContractDetails).
 *
 *   npx tsx scripts/check-contract-details.ts
 *
 * The New Project form fills its details from these; a wrong read here
 * would put a project on the wrong company, so each written form is pinned.
 */
import { describeProject, extractContractDetails, extractProposalDetails, extractSignedDate } from "../lib/clairea/documents";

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
// A proposal letter in the shape MCPS signs as its contract — invented
// names, the sample's layout (date, addressee, lettered interventions,
// investment, terms of payment, the letterhead footer between pages).
const LETTER = `March 03, 2026
Ms. Ana R. Cruz
Chief People Officer
SAMPLECO
Lot 4, Rizal Avenue,
Pasig City, Metro Manila 1600, Philippines
Dear Ms. Ana,
Thank you for meeting with us last February 10, 2026.
A. Discovery and Diagnostic Exercises (virtual)
B. Design and Delivery of the following Leadership Interventions:
a. 1-Day Strategy and alignment session in April 2026
b. 4x .5-day Team Coaching Sessions for the Key Leaders from April to
July 2026
“Made for Courageous and Purposeful Solutions”
Tina Sioson | HR Consultant
(+63) 917 000 0000
C. Design and Delivery of the following HR Interventions:
a. 1 batch of 2-days HR Team Mentoring Sessions for May 2026
These Interventions are envisioned to run face to face.
For the above engagement the investment cost will be Four Hundred Thousand
Peso only. Note: applicable taxes not included. (Php400,000.00).
Terms of Payment will be:
50% upon contract signing (Php200,000.00)
50% after the last session (Php200,000.00)
Incidentals: shall be under the accountability of the client.
Agreed and Approved by Date: __________`;
const p = extractProposalDetails(LETTER);
const expectP: Array<[string, unknown, unknown]> = [
  ["proposal date", p.proposalDate?.value, "2026-03-03"],
  ["contact person", p.contactPerson?.value, "Ms. Ana R. Cruz"],
  ["position", p.contactPosition?.value, "Chief People Officer"],
  ["company", p.company?.value, "SAMPLECO"],
  ["address", p.address?.value, "Lot 4, Rizal Avenue, Pasig City, Metro Manila 1600, Philippines"],
  ["investment", p.investment?.amount, 400000],
  ["sessions", p.sessions?.count, 1 + 4 + 2],
  ["title", p.title?.value, "SAMPLECO · Leadership and HR Interventions"],
  ["terms", p.paymentTerms?.value.split("\n").length, 2],
  ["no signing date", extractSignedDate(LETTER), null],
  // The project description, in the XYZ Company shape (11 October 2026).
  [
    "description",
    describeProject(p, LETTER)?.value,
    "Leadership and HR interventions program for SAMPLECO. The scope includes 7 sessions: " +
      "1-Day Strategy and alignment session; 4x .5-day Team Coaching Sessions for the Key Leaders; " +
      "and 1 batch of 2-days HR Team Mentoring Sessions. The project timeline runs from April 2026 to July 2026.",
  ],
];
for (const [name, got, want] of expectP) {
  const ok = got === want;
  if (!ok) bad++;
  console.log(ok ? "PASS" : "FAIL", `proposal ${name}`, ok ? "" : `→ ${JSON.stringify(got)}`);
}

// "made this 12th day of June, 2026" is a signing date too.
const signed = extractSignedDate(cases[1].text);
if (signed?.date !== "2026-06-12") {
  bad++;
  console.log("FAIL", "signed date from made this …", "→", JSON.stringify(signed));
} else console.log("PASS", "signed date from made this …");

console.log(bad ? `\n${bad} case(s) failed.` : "\nAll cases passed.");
process.exit(bad ? 1 : 0);
