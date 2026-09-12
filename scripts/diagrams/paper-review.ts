/**
 * Build the review page for the paper itself.
 *
 *   npx tsx scripts/diagrams/paper-review.ts
 *
 * Sya asked for four tables to be checked against each other and against
 * the revised diagrams, the gap analysis to be derived from the product
 * backlog rather than written beside it, the proposed half of the
 * project context updated, and the executive summary polished. The
 * figures are deliberately not reviewed — the new diagrams are not in
 * the document yet.
 *
 * Two rules from her brief are load-bearing here. Keep the paper's own
 * terms: Customer, Admin, Accountant, project lead, engagement, meeting
 * plan, Learning Hub, Clairéa, Newsletter and Event Registration
 * Dashboard. And add or remove a thought rather than rewriting a
 * sentence that already works.
 */

import fs from "node:fs";
import path from "node:path";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type Finding = {
  /** Row or field the finding sits on. */
  where: string;
  /** Quoted from the paper. */
  says: string;
  /** What to do about it. */
  fix: string;
  /** "hard" breaks something; "soft" is wording. */
  kind: "hard" | "soft";
};

/* ─── 4.1 Product Backlog ────────────────────────────────────────────── */

const BACKLOG: Finding[] = [
  {
    kind: "hard",
    where: "PB003",
    says: "Status and Sprint are both blank.",
    fix: "Every other row carries a status. Submit Feedback is built, so it reads the same as PB002.",
  },
  {
    kind: "hard",
    where: "Sprint column, PB003 to PB015",
    says: "The cells say Sprint with no number.",
    fix: "Only PB001 and PB002 say Sprint 1. Either number the rest or drop the column — a column that is blank on thirteen of fifteen rows is answering nothing.",
  },
  {
    kind: "hard",
    where: "PB007, PB014, PB015",
    says: "submits it for verification; verify submitted payments; upon payment verification; derived directly from verified payments.",
    fix: "The Accountant does not verify payments any more. The payment is recorded already confirmed by Send Payment, and 14.4 View Payment List is what is left of the old verification step. Replace verified with recorded throughout.",
  },
  {
    kind: "hard",
    where: "PB001, PB005, PB010, PB011, PB012",
    says: "sends a confirmation email; through the external email service; sends the meeting link.",
    fix: "Email Service is no longer an entity, and Send Meeting Link was deleted from Manage Services Content. Only PB012 still sends anything, and it is now 12.3 Send Response inside the system rather than an outside service.",
  },
  {
    kind: "hard",
    where: "PB011",
    says: "The customer is notified of the decision through the external email service.",
    fix: "The Customer reads the decision through Book an Appointment, which is why Manage Appointment has no arrow to the Customer on the revised sheet.",
  },
  {
    kind: "soft",
    where: "PB013",
    says: "make session minutes; creates session minutes.",
    fix: "There is no minutes step on the Manage Project Lead level-2 sheet — 9.4 is Record Meeting Attendance. Either add the step to the diagram or fold minutes into the attendance record in the backlog. The two have to agree before the defence.",
  },
  {
    kind: "soft",
    where: "PB013",
    says: "view all shared documents and customer files.",
    fix: "The Accountant now receives the contract only, not the whole document library. Narrow it to the contract and the engagement record.",
  },
  {
    kind: "soft",
    where: "PB005",
    says: "Priority: Could.",
    fix: "It is the only Could in the backlog, yet events are named as a headline feature in both the executive summary and the project context. Raise it to Should, or stop describing it as central.",
  },
  {
    kind: "soft",
    where: "Status column",
    says: "In Progress and In progress both appear.",
    fix: "Pick one. In Progress reads better beside Finished.",
  },
  {
    kind: "soft",
    where: "PB007",
    says: "pay through Gcash or Maya.",
    fix: "GCash, capital C.",
  },
];

/* ─── 4.2 Event Table ────────────────────────────────────────────────── */

const EVENTS: Finding[] = [
  {
    kind: "hard",
    where: "Row 1, Register",
    says: "Use Case: Register.",
    fix: "Register is an <<extend>> of Log In now, not a use case of its own. Either fold the row into Log In or keep it and mark it as the extension, the way the use case diagram does.",
  },
  {
    kind: "hard",
    where: "Enroll Course, Send Payment, Manage Invoice and Payments",
    says: "granted access once the payment is verified; submitted for verification; after payment verification.",
    fix: "Same verification problem as the backlog. The payment arrives confirmed.",
  },
  {
    kind: "hard",
    where: "Manage Services Content",
    says: "meeting links are sent to registered participants.",
    fix: "Send Meeting Link is gone from the level-2 sheet. Destination becomes Admin only unless something else on that row reaches the Customer.",
  },
  {
    kind: "hard",
    where: "Manage Appointment",
    says: "the customer is notified of the decision. Destination: Admin, Customer.",
    fix: "The decision reaches the Customer through Book an Appointment, so the destination on this row is Admin.",
  },
  {
    kind: "soft",
    where: "Register, Register Event",
    says: "sends a confirmation through the external email service; a confirmation is sent.",
    fix: "Say where it is shown instead, or drop the clause. Nothing on the diagrams sends mail from these two.",
  },
  {
    kind: "soft",
    where: "Manage Invoice and Payments",
    says: "Manage Invoice and Payments.",
    fix: "Singular on level 1 and in Table 4.17. Make the three match.",
  },
  {
    kind: "soft",
    where: "The table as a whole",
    says: "No ID column.",
    fix: "Every other table in the chapter is keyed. Numbering the rows ET001 and up lets the gap analysis and the use cases point at a row instead of quoting it.",
  },
];

/* ─── 4.1.4 Use Case Full Descriptions ───────────────────────────────── */

const USECASES: Finding[] = [
  {
    kind: "hard",
    where: "Table 4.17 Manage Invoice and Payment",
    says: "Flow of Activities: Admin or Accountant logs in and navigates to the Project Leads page. Admin clicks Add Project Lead. Customer navigates to the Track Progress section. Customer downloads shared documents.",
    fix: "This is Manage Project Lead's flow pasted into the invoice use case. Actors says Accountant alone, and the flow has the Admin and the Customer acting. Only steps 4 and 5 belong here. Rewrite the flow as encode, set instalments, issue, read the payment list, update the balance.",
  },
  {
    kind: "hard",
    where: "Table 4.15 Manage Appointment",
    says: "The actor column starts at step 2.",
    fix: "There is no step 1, so every actor step is paired with the system step belonging to the one before it. Renumber from 1, or add the missing first step.",
  },
  {
    kind: "hard",
    where: "Table 4.14 Manage Inquiry",
    says: "Actor 1 Logs into the system, paired with System 1.1 Displays the list of customer inquiries.",
    fix: "Off by one the whole way down. Logging in does not display the inquiries — navigating to the dashboard does.",
  },
  {
    kind: "hard",
    where: "Table 4.10 Send Payment",
    says: "Related Use Case: Verify Payment, Manage Invoice.",
    fix: "Verify Payment no longer exists; the panel merged it into Manage Invoice and Payment. Point at the merged name.",
  },
  {
    kind: "hard",
    where: "Table 4.10 Send Payment",
    says: "Actor steps 3 and 4 both begin Selects a payment. Step 3 reads Selects a payment instructions.",
    fix: "Two steps for one act, and the first is not a sentence. Step 3 was meant to be reviewing the payment instructions.",
  },
  {
    kind: "hard",
    where: "Table 4.10 Send Payment",
    says: "3.1 Validates the records the submitted payment information.",
    fix: "Validates and records.",
  },
  {
    kind: "soft",
    where: "Table 4.10 Send Payment",
    says: "Actors: Customer, Accountant. Scenario names only the premium course.",
    fix: "The Accountant is not in Send Payment any more. And the backlog and event table both say the payment can settle an engagement invoice, so the scenario is narrower than the rest of the paper.",
  },
  {
    kind: "soft",
    where: "Table 4.14 Manage Inquiry",
    says: "Actors: Customer, Admin. Stakeholders lists Admin only.",
    fix: "Pick one. The use case diagram links Manage Inquiry to the Admin, so the Customer is at most a secondary actor and should appear in both lists or neither.",
  },
  {
    kind: "soft",
    where: "Tables 4.3, 4.14, 4.15, 4.17",
    says: "external email service; sends a verification email; the customer receives the admin reply external email service.",
    fix: "The last one is also missing a word. Same removal as the backlog, and Manage Inquiry becomes 12.3 Send Response.",
  },
  {
    kind: "soft",
    where: "Table 4.3 Register",
    says: "The user clicks the Sign Up button.",
    fix: "The event table says the Register button. One name for one button.",
  },
  {
    kind: "soft",
    where: "Table 4.4 Log In",
    says: "This use case allowed registered users to surely login into the system.",
    fix: "allows registered users to log in to the system.",
  },
  {
    kind: "soft",
    where: "Captions 4.4 and 4.5",
    says: "Log In use case full case description; View Services Content case full case description.",
    fix: "use case full description, both times. 4.5 is also missing the word use.",
  },
  {
    kind: "soft",
    where: "Table 4.16 Manage Project Lead",
    says: "System rules automatically calculate progress, fix attendance records.",
    fix: "fix reads as repair. It means the record is locked once taken, which is what the postcondition says two lines later.",
  },
  {
    kind: "soft",
    where: "Table 4.17 Manage Invoice and Payment",
    says: "The accountant is logged in into the system; the system prevent invoice creation; navigates to the Project Leads page..",
    fix: "logged in to; prevents; one full stop.",
  },
  {
    kind: "soft",
    where: "Table 4.15 Manage Appointment",
    says: "displays all pending and processed appointment request; The system updated the booking status to approve; preferred time slot's.",
    fix: "requests; updates the booking status to approved; time slots, no apostrophe.",
  },
  {
    kind: "soft",
    where: "Table 4.18 Generate Sales Report",
    says: "accesses the Transaction dashboard,selects the desired report type.",
    fix: "Missing space after the comma.",
  },
  {
    kind: "soft",
    where: "Table numbering",
    says: "The use case tables end at 4.18 and the gap analysis is 4.20.",
    fix: "There is no Table 4.19. The gap analysis is 4.19.",
  },
];

/* ─── 4.2 Gap Analysis ───────────────────────────────────────────────── */

const GAP: Finding[] = [
  {
    kind: "hard",
    where: "Impact column",
    says: "PB003 Should to Mid, PB004 Should to Mid, PB015 Should to Mid, but PB008 Should to High. PB005 is Could and maps to Mid.",
    fix: "This is the one you asked about. Impact is not derived from the backlog: the same priority produces two different impacts, and no row is ever Low even though the backlog has a Could. Either map Must to High, Should to Mid and Could to Low and let the table follow, or say in the paragraph above it why impact is judged separately.",
  },
  {
    kind: "hard",
    where: "PB015",
    says: "filter transaction records by date, client, or status, then generate and export reports, as well as print or download receipts.",
    fix: "The backlog for PB015 says select a year or report period and export, with a summary, a monthly breakdown and itemized transactions. Client and status filters are not in the backlog, and receipts appear nowhere else in the paper. The gap analysis is promising more than the backlog asks for.",
  },
  {
    kind: "hard",
    where: "PB0144",
    says: "PB0144.",
    fix: "PB014. Four digits where every other row has three.",
  },
  {
    kind: "hard",
    where: "PB006, PB007, PB014",
    says: "released once payment is verified; submitted for verification; verifies submitted payments.",
    fix: "Same verification removal as the backlog and the event table. PB014 becomes reviews the recorded payments against the invoice.",
  },
  {
    kind: "soft",
    where: "PB001 Impact",
    says: "HIgh.",
    fix: "High.",
  },
  {
    kind: "soft",
    where: "PB001, PB005",
    says: "confirm it through email; receives an email confirmation, and later receives the meeting link.",
    fix: "Email Service and Send Meeting Link are both gone.",
  },
  {
    kind: "soft",
    where: "PB011",
    says: "view, approve, reject or reschedule requests ... and have the customer notified automatically.",
    fix: "The level-2 sheet has approve or reject and block schedule. There is no reschedule step, and the notification reaches the Customer through Book an Appointment.",
  },
  {
    kind: "soft",
    where: "PB013",
    says: "records attendance once, creates session minutes.",
    fix: "Minutes again. Whatever you decide in the backlog has to be the same here.",
  },
];

/* ─── Things outside the four tables ─────────────────────────────────── */

const ELSEWHERE: Finding[] = [
  {
    kind: "hard",
    where: "Executive Summary, page i",
    says: "(Refer to the following when writing this part of your paper: How to Write an Executive Summary for Your Proposal ...)",
    fix: "The template instruction is still printed in the document, above the summary itself. Delete it.",
  },
  {
    kind: "hard",
    where: "List of Tables, page iii",
    says: "The heading, and nothing under it.",
    fix: "Twenty tables and the list is empty.",
  },
  {
    kind: "hard",
    where: "Body section numbering",
    says: "5.1 System Analysis and Design; 5.1.1 Context Diagram; II. Results and Discussion.",
    fix: "The table of contents has these as 4.3 and 4.3.1, and Results and Discussion is chapter V. The body and the contents page disagree.",
  },
  {
    kind: "soft",
    where: "List of Figures, page ii",
    says: "Four entries, ending at Figure 4.2.",
    fix: "The body runs to Figure 4.19.",
  },
  {
    kind: "soft",
    where: "Executive Summary, first line",
    says: "the development of a A Web-Based Consultancy Management System.",
    fix: "Two articles. Also the title here carries featuring AI-Assisted Client and Project Operations while the cover page does not — the cover, the summary and the context diagram should all use the same one.",
  },
  {
    kind: "soft",
    where: "3.1.3 Software",
    says: "Youtube; two separate Google Calendar; excel; Google forms; Google Drive stores presentations, contracts, worksheets, and documentaries.",
    fix: "YouTube; Google Calendars; Excel; Google Forms. And documentaries is almost certainly documents.",
  },
  {
    kind: "soft",
    where: "3.1.4 Network",
    says: "password protection, for Google accounts; work from places.",
    fix: "Stray comma; and from different places, or from anywhere.",
  },
  {
    kind: "soft",
    where: "3.2 Proposed System",
    says: "3.2.1 names the Admin and the Accountant as system users.",
    fix: "The Customer is a role in the system too, and is the only one of the three who appears on every level-2 sheet. 3.2.3 also stays generic where 3.1.3 names real tools, so the before is concrete and the after is not.",
  },
];

/* ─── The two rewrites ───────────────────────────────────────────────── */

const EXEC = [
  "This project document outlines the development of A Web-Based Consultancy Management System featuring AI-Assisted Client and Project Operations for MCPS Consulting, a consulting firm specializing in Human Resources (HR) and Organizational Development (OD). The project provides the organization with a centralized digital platform where the firm can present its services, interact with customers, manage its engagements, and expand its online offerings through a single platform.",
  "MCPS Consulting currently relies on separate platforms: social media, email, spreadsheets, cloud storage, Notion, and two separate calendar accounts. Information is scattered across them, records are difficult to retrieve, schedules are unsynchronized, and inquiries and project progress cannot be monitored in one place. The proposed system addresses these problems by consolidating the firm's business processes into a single web-based platform.",
  "The system provides functionality for three roles. Customers can view the firm's services, credentials, portfolio, newsletters, events, and courses without an account, and once registered can subscribe for updates, submit feedback, register for events, enroll in courses, send payments, book appointments, and follow their own engagements. Admins manage user accounts, services content, appointments, inquiries, and project leads, where a lead is opened against a signed contract, a meeting plan records the sessions contracted, and progress is calculated from attendance rather than entered by hand. Accountants encode and issue invoices against those contracts, set instalment schedules, review the payments recorded against them, and generate sales reports for a selected period.",
  "An AI assistant, Clairéa, is integrated to help users navigate the platform, answer questions from published MCPS Consulting content, help them find relevant services, events, and courses, and carry the conversation into a formal inquiry when a question needs human assistance.",
  "Through the implementation of this system, MCPS Consulting is expected to achieve improved operational efficiency, organized information management, enhanced customer accessibility, and a stronger digital presence. The Learning Hub gives the firm a channel to distribute and monetize educational content. Overall, the project supports the firm's digital transformation by establishing a unified and scalable platform that contributes to improved service delivery and long-term organizational growth.",
];

const EXEC_NOTES = [
  "The template instruction box above it goes.",
  "a A becomes A, and the title matches the cover page and the context diagram.",
  "can result in scattered information becomes a statement. The Statement of the Problem asserts these as facts two pages later, so hedging here reads as uncertainty about your own findings.",
  "The old third paragraph listed features in one run-on sentence and never named the Accountant. It is now one sentence per role, which is also the order the chapters use.",
  "Project progress from attendance is in. It is the largest thing in the system and the summary did not mention it.",
  "events, webinars dropped to events — a webinar is an event, and the rest of the paper treats them as one.",
  "monitor, and access loses its stray comma. may also provide opportunities becomes gives, because a summary that hedges its own benefit invites the panel to ask whether it happens at all.",
];

const CONTEXT = [
  "The goal of this project is to design and develop a centralized web-based platform that consolidates the core needs of the business into one digital ecosystem. The public-facing website will serve as the professional home of MCPS Consulting, showcasing its credentials, services, and client portfolio, while allowing potential customers to book appointments directly through an integrated scheduling system. Central to this experience is Clairéa, an AI chatbot assistant named after the concept of clarity. Clairéa functions not as a scripted decision tree but as an intelligent language module capable of understanding what a Customer needs, navigating them to the right section of the platform, and answering questions in real time from the content MCPS Consulting has published. When a question goes beyond what has been published, Clairéa carries the same conversation into a formal inquiry, so the Customer does not have to start again somewhere else.",
  "The internal system will function as a lightweight CRM where the team can log inquiries, manage project leads, and store files in an organized manner, replacing the current fragmented Excel and Notion setup. A project lead is opened against a signed contract, and the meeting plan drawn from that contract records how many sessions were agreed. Attendance is recorded once per session, and the system calculates progress as delivered sessions against contracted sessions, so the Customer and the team read the same figure without either having to ask the other.",
  "The Learning Hub will offer courses organized by topic, with free courses opening immediately and premium courses opening once the payment has been recorded. Content is organized into browsable categories for users who prefer to discover rather than search.",
  "To simplify event management and audience engagement, the system will include a Newsletter and Event Registration Dashboard. This feature allows MCPS Consulting to announce upcoming webinars, workshops, and training sessions directly through the platform. Customers can register for an event in a single step, and the firm gets a centralized dashboard showing registration numbers and attendee details, replacing the manual tracking of attendees through social media and spreadsheets.",
  "The platform also gives the outsourced accountants a place to work. Invoices are encoded against the contract the engagement was opened on, instalment schedules are set where required, payments recorded through the platform appear against the invoice they settle, and sales reports for a selected period are generated from those records rather than compiled by hand from separate files.",
  "Together, these components will enable MCPS Consulting to reach a wider audience, serve customers more efficiently, and transition from a personal-brand-driven model into a scalable, sustainable consulting enterprise.",
];

const CONTEXT_NOTES = [
  "four core needs becomes the core needs. There are five components now that the accountant's side is written in, and a reader who counts will find four described and five listed.",
  "A fifth paragraph is added for invoicing and sales reporting. The Accountant is an actor on the use case diagram, owns two of the fifteen processes, and did not appear anywhere in the project context.",
  "The meeting plan, attendance and derived progress are added to the CRM paragraph. monitor project statuses undersold the part of the system that took the most work.",
  "automatically send email confirmations and reminders to their registered Gmail accounts is removed. Email Service is no longer an entity on any diagram, and Gmail was too specific in any case.",
  "track RSVPs and send automated follow-up communications are removed. Neither is in the backlog, and the rest of the paper says registrants, not RSVPs.",
  "paid masterclass-style courses for passive income generation through subscriptions becomes premium courses opening once the payment has been recorded. The system charges once per course; there is no subscription anywhere in the backlog or the diagrams.",
  "The AI-powered search bar analyzing video transcripts and content metadata is removed, along with aggregating Mrs. Tina's social media content. Neither has a backlog item or a process, and a feature described in the context but missing from the backlog is the easiest question a panel can ask.",
  "Clairéa now says what happens when it cannot answer, which is the merge the panel asked for in Utilize AI Assistance and Send Inquiry.",
];

/* ─── The page ───────────────────────────────────────────────────────── */

const section = (rows: Finding[]) => `
  <div class="scroller">
    <table class="wide">
      <thead><tr><th></th><th>Where</th><th>What it says</th><th>What to do</th></tr></thead>
      <tbody>
        ${rows.map((f) => `
        <tr>
          <td><span class="tag ${f.kind}">${f.kind === "hard" ? "fix" : "polish"}</span></td>
          <td class="num">${esc(f.where)}</td>
          <td class="says">${esc(f.says)}</td>
          <td>${esc(f.fix)}</td>
        </tr>`).join("")}
      </tbody>
    </table>
  </div>`;

const all = [...BACKLOG, ...EVENTS, ...USECASES, ...GAP, ...ELSEWHERE];
const hard = all.filter((f) => f.kind === "hard").length;

const html = `<title>MCPS Paper Review</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">

<style>
  :root {
    --ground:#f6f2ea; --surface:#fffdf9; --ink:#241a12; --ink-soft:#5c4d3c;
    --ink-faint:#8a7862; --rule:#e2d8c6; --rule-soft:#efe8da;
    --maroon:#7c1d2e; --gold:#8a6416; --green:#2f6146;
    --shadow:0 1px 2px rgba(60,44,26,.05), 0 10px 30px -18px rgba(60,44,26,.28);
    --display:"Newsreader", Georgia, "Times New Roman", serif;
    --body:"IBM Plex Sans", ui-sans-serif, system-ui, sans-serif;
    --mono:"IBM Plex Mono", ui-monospace, "Cascadia Code", monospace;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) {
      --ground:#14100b; --surface:#1c1710; --ink:#f0e7d7; --ink-soft:#c0ae92;
      --ink-faint:#8e7d64; --rule:#3a2f20; --rule-soft:#2a2217;
      --maroon:#e29aab; --gold:#d7ae5f; --green:#8fc9a8;
      --shadow:0 1px 2px rgba(0,0,0,.5), 0 10px 34px -18px rgba(0,0,0,.85);
    }
  }
  :root[data-theme="dark"] {
    --ground:#14100b; --surface:#1c1710; --ink:#f0e7d7; --ink-soft:#c0ae92;
    --ink-faint:#8e7d64; --rule:#3a2f20; --rule-soft:#2a2217;
    --maroon:#e29aab; --gold:#d7ae5f; --green:#8fc9a8;
    --shadow:0 1px 2px rgba(0,0,0,.5), 0 10px 34px -18px rgba(0,0,0,.85);
  }

  * { box-sizing:border-box; }
  body {
    margin:0; background:var(--ground); color:var(--ink);
    font-family:var(--body); font-size:15px; line-height:1.62;
    -webkit-font-smoothing:antialiased;
  }
  .wrap { max-width:74rem; margin:0 auto; padding:3rem 1.5rem 5rem; }

  .mast { border-bottom:2px solid var(--ink); padding-bottom:1.5rem; }
  .eyebrow {
    font-family:var(--mono); font-size:.7rem; letter-spacing:.18em;
    text-transform:uppercase; color:var(--maroon); margin:0 0 .6rem;
  }
  h1 {
    font-family:var(--display); font-weight:600;
    font-size:clamp(2rem,4.6vw,3.1rem); line-height:1.08;
    letter-spacing:-.015em; margin:0; text-wrap:balance;
  }
  h1 em { font-style:italic; font-weight:400; color:var(--maroon); }
  .standfirst { margin:.9rem 0 0; max-width:62ch; font-size:1.06rem; color:var(--ink-soft); }

  .facts {
    display:flex; flex-wrap:wrap; gap:0 2.4rem; margin-top:1.6rem;
    padding-top:1.1rem; border-top:1px solid var(--rule-soft);
  }
  .fact { display:flex; flex-direction:column; gap:.1rem; }
  .fact dt {
    font-family:var(--mono); font-size:.66rem; letter-spacing:.14em;
    text-transform:uppercase; color:var(--ink-faint);
  }
  .fact dd { margin:0; font-family:var(--display); font-size:1.5rem; font-variant-numeric:tabular-nums; }

  section { margin-top:3.4rem; }
  h2 {
    font-family:var(--display); font-weight:600; font-size:1.6rem;
    letter-spacing:-.01em; margin:0 0 .35rem;
  }
  h3 {
    font-family:var(--display); font-weight:600; font-size:1.15rem;
    margin:2.4rem 0 .4rem;
  }
  .lede { margin:0 0 1.4rem; max-width:66ch; color:var(--ink-soft); }
  p { max-width:68ch; }

  .scroller { overflow-x:auto; }
  table { border-collapse:collapse; width:100%; font-size:.87rem; }
  th, td { text-align:left; vertical-align:top; padding:.6rem .8rem; border-bottom:1px solid var(--rule-soft); }
  th {
    font-family:var(--mono); font-size:.66rem; letter-spacing:.14em;
    text-transform:uppercase; color:var(--ink-faint); font-weight:500;
    border-bottom:1px solid var(--rule);
  }
  td.num { font-family:var(--mono); font-size:.76rem; color:var(--maroon); width:11rem; }
  td.says { color:var(--ink-faint); font-style:italic; }
  .wide { min-width:50rem; }

  .tag {
    display:inline-block; padding:.05rem .45rem;
    font-family:var(--mono); font-size:.6rem; letter-spacing:.1em;
    text-transform:uppercase; border-radius:2px;
    border:1px solid var(--rule); color:var(--ink-faint);
  }
  .tag.hard { color:var(--maroon); border-color:var(--maroon); }
  .tag.soft { color:var(--gold); border-color:var(--gold); }

  /* The replacement prose is the deliverable, so it is set as a document
     rather than as a quotation — it is meant to be read, and then copied
     into the paper as it stands. */
  .draft {
    background:var(--surface); border:1px solid var(--rule);
    border-left:3px solid var(--maroon); border-radius:3px;
    padding:1.6rem 1.8rem; box-shadow:var(--shadow); margin-top:1.2rem;
  }
  .draft p {
    margin:0 0 1rem; font-family:var(--display); font-size:1.02rem;
    line-height:1.62; max-width:72ch;
  }
  .draft p:last-child { margin:0; }
  .changes { margin-top:1.4rem; }
  .changes summary {
    font-family:var(--mono); font-size:.7rem; letter-spacing:.14em;
    text-transform:uppercase; color:var(--maroon); cursor:pointer;
  }
  .changes ul { margin:.8rem 0 0; padding-left:1.1rem; color:var(--ink-soft); font-size:.9rem; }
  .changes li { margin:.35rem 0; max-width:70ch; }

  .callout {
    margin:1.4rem 0 0; padding:1.1rem 1.3rem; background:var(--surface);
    border:1px solid var(--rule-soft); border-left:3px solid var(--gold);
    border-radius:3px;
  }
  .callout p { margin:0 0 .6rem; }
  .callout p:last-child { margin:0; }

  footer {
    margin-top:4rem; padding-top:1.5rem; border-top:1px solid var(--rule);
    font-size:.88rem; color:var(--ink-faint);
  }
  code {
    font-family:var(--mono); font-size:.85em; background:var(--surface);
    border:1px solid var(--rule-soft); border-radius:2px; padding:.05em .3em;
  }
</style>

<div class="wrap">

  <header class="mast">
    <p class="eyebrow">MCPS Consulting &middot; paper review &middot; MSYADD1</p>
    <h1>Four tables, checked <em>against each other</em>.</h1>
    <p class="standfirst">
      The product backlog, the event table, the use case descriptions and the
      gap analysis, read against one another and against the revised diagrams.
      Plus the executive summary and the proposed half of the project context,
      rewritten in full and ready to paste. Figures are left alone &mdash; the
      new diagrams are not in the document yet.
    </p>
    <dl class="facts">
      <div class="fact"><dt>Findings</dt><dd>${all.length}</dd></div>
      <div class="fact"><dt>Must fix</dt><dd>${hard}</dd></div>
      <div class="fact"><dt>Backlog</dt><dd>${BACKLOG.length}</dd></div>
      <div class="fact"><dt>Event table</dt><dd>${EVENTS.length}</dd></div>
      <div class="fact"><dt>Use cases</dt><dd>${USECASES.length}</dd></div>
      <div class="fact"><dt>Gap analysis</dt><dd>${GAP.length}</dd></div>
    </dl>
  </header>

  <section>
    <h2>Read this first</h2>
    <p class="lede">Three problems account for most of the list.</p>
    <div class="callout">
      <p>
        <b>Payment verification is still everywhere.</b> The Accountant stopped
        verifying payments when the panel merged Verify Payment into Manage
        Invoice and Payment. The payment is recorded already confirmed, and
        14.4 View Payment List is what is left of the old step. The word
        <i>verified</i> still appears in PB007, PB014 and PB015, in three rows
        of the event table, in three gap analysis rows, and in three use case
        descriptions. Every one of them has to change, and a panel that finds
        one will look for the rest.
      </p>
      <p>
        <b>The external email service is still everywhere.</b> It was dropped
        as an entity because email is a channel, not a party to the system. It
        survives in five backlog rows, two event rows, two gap rows and four
        use case descriptions. Only one of those genuinely sends anything now
        &mdash; Manage Inquiry &mdash; and it does it through 12.3 Send
        Response, inside the system.
      </p>
      <p>
        <b>Table 4.17's flow of activities belongs to a different use case.</b>
        It is Manage Project Lead's, pasted in. Actors says Accountant, and the
        steps have the Admin adding project leads and the Customer downloading
        documents. This is the single clearest thing on the list and it needs
        rewriting rather than editing.
      </p>
    </div>
  </section>

  <section>
    <h2>Executive Summary, rewritten</h2>
    <p class="lede">
      Same shape, same vocabulary, same five paragraphs. What changed is
      listed underneath.
    </p>
    <div class="draft">
      ${EXEC.map((p) => `<p>${esc(p)}</p>`).join("")}
    </div>
    <details class="changes" open>
      <summary>What changed and why</summary>
      <ul>${EXEC_NOTES.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
    </details>
  </section>

  <section>
    <h2>Project Context, the proposed half</h2>
    <p class="lede">
      The current-state paragraphs and Figure 1.1 are untouched, as you asked.
      This replaces everything from <i>The goal of this project is to design
      and develop&hellip;</i> to the end of the section.
    </p>
    <div class="draft">
      ${CONTEXT.map((p) => `<p>${esc(p)}</p>`).join("")}
    </div>
    <details class="changes" open>
      <summary>What changed and why</summary>
      <ul>${CONTEXT_NOTES.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
    </details>
  </section>

  <section>
    <h2>Gap analysis against the product backlog</h2>
    <p class="lede">
      You asked specifically whether the gap analysis follows the backlog. It
      mostly does, and where it does not, it is the Impact column.
    </p>
    ${section(GAP)}
  </section>

  <section>
    <h2>Table 4.1 &middot; Product Backlog</h2>
    ${section(BACKLOG)}
  </section>

  <section>
    <h2>Table 4.2 &middot; Event Table</h2>
    ${section(EVENTS)}
  </section>

  <section>
    <h2>Tables 4.3 to 4.18 &middot; Use Case Full Descriptions</h2>
    <p class="lede">
      All sixteen exist and all fifteen level-1 processes are covered, plus
      Register. The mapping is complete &mdash; what is wrong is inside the
      tables.
    </p>
    ${section(USECASES)}
  </section>

  <section>
    <h2>Outside the four tables</h2>
    <p class="lede">
      Noticed while reading across. Not what you asked for, but they are the
      kind of thing a panel opens the document and sees.
    </p>
    ${section(ELSEWHERE)}
  </section>

  <footer>
    <p>
      Figures and diagrams are not reviewed here. The revised context diagram,
      data flow diagrams, use case diagram and ERD are not in the document
      yet, so every figure caption from 4.3 onwards still names the old
      process set &mdash; Register, View Project Lead, Manage Invoice, and
      Figure 4.16 Manage Inquiry. Those captions all change when the new
      sheets go in, and checking them before that is checking something that
      is about to be replaced.
    </p>
  </footer>

</div>
`;

const out = path.join(process.cwd(), "public", "diagrams", "paper-review.html");
fs.writeFileSync(out, html);
console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB   ${all.length} findings (${hard} must fix)`);
