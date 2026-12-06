/**
 * The context diagram and the level-1 DFD for the paper, in the team's own
 * context-diagram format (Sya, 6 December 2026: "fix the level 1 and
 * everything with that format, no overlapping, make it more proper").
 *
 *   npx tsx scripts/diagrams/dfd-paper.ts [outDir]
 *
 * The two levels are balanced by construction: the context diagram's flows
 * are level 1's entity flows with duplicates removed, so every flow that
 * crosses the system boundary on one sheet crosses it on the other.
 *
 * The flows follow the team's own context diagram and keep its names; what
 * changed, and why, is listed in PAPER_NOTES at the bottom so the artifact
 * can explain it.
 */

import fs from "node:fs";
import path from "node:path";
import { layoutSheet, layoutContext, type Flow, type Sheet, type Entity, type Store, type Proc } from "./dfd-paper-engine";

export const ENTITIES: Entity[] = [
  { id: "customer", name: "Customer", side: "L" },
  { id: "accountant", name: "Accountant", side: "R" },
  { id: "consultant", name: "Consultant", side: "R" },
];

export const STORES: Store[] = [
  { id: "D1", name: "User Records" },
  { id: "D2", name: "Content Records" },
  { id: "D3", name: "Inquiry Records" },
  { id: "D4", name: "Enrollment and Event Records" },
  { id: "D5", name: "Payment Records" },
  { id: "D6", name: "Appointment Records" },
  { id: "D7", name: "Project Records" },
  { id: "D8", name: "Invoice Records" },
];

export const PROCS: Array<Proc & { what: string }> = [
  // `what` names stores by name, not number: the numbers follow the drawing order.
  { num: "2.0", name: "Log In", col: "A", what: "Checks the email address and password against User Records, asks for the Terms, and opens the Home page (customer) or the console (staff). A blocked or deactivated account is refused." },
  { num: "1.0", name: "Register", col: "A", what: "Checks that the email address is not used yet and saves the new customer account in User Records." },
  { num: "3.0", name: "View Services Content", col: "A", what: "Shows the published newsletters, events and courses from Content Records, and saves a newsletter subscription." },
  { num: "4.0", name: "Submit Feedback", col: "A", what: "Saves the customer's comment on a newsletter article in Content Records." },
  { num: "5.0", name: "Utilize AI Assistance and Send Inquiry", col: "A", what: "Clairéa answers the question; when it can't, the customer sends an inquiry, saved in Inquiry Records with the chat attached." },
  { num: "6.0", name: "Register Event", col: "A", what: "Reads the event from Content Records and saves the customer's registration in Enrollment and Event Records." },
  { num: "7.0", name: "Enroll Course", col: "A", what: "Opens a course shared through the customer's project (Project Records); a synchronous course needs the session code, which records attendance there. Lessons done are saved in Enrollment and Event Records, and a finished course gives the e-certificate." },
  { num: "8.0", name: "Send Invoice Payment", col: "A", what: "Shows an issued invoice from Invoice Records and records the online (Xendit) payment in Payment Records." },
  { num: "9.0", name: "Book an Appointment", col: "A", what: "Shows the free dates and times from Appointment Records and saves the request with three times and its topics; the customer follows its status here." },
  { num: "17.0", name: "Manage Profile", col: "B", what: "Every role sees its own profile and changes its password (User Records). The customer also sees their appointments, events and courses (Appointment Records, Enrollment and Event Records)." },
  { num: "15.0", name: "Manage Invoice and Payment", col: "B", what: "The accountant issues invoices (Invoice Records), records cash and bank payments (Payment Records) and reads the payment list." },
  { num: "16.0", name: "Generate Sales Report", col: "B", what: "Builds the sales report for a year from Payment Records and Invoice Records and exports it as CSV." },
  { num: "11.0", name: "Manage User Account", col: "B", what: "The consultant lists the accounts, adds accountants, edits accounts, blocks or unblocks customers, and deactivates or activates staff (User Records)." },
  { num: "12.0", name: "Manage Services Content", col: "B", what: "The consultant posts newsletters, events and courses (Content Records), reads subscribers, feedback and registrants, and shares courses with projects (Project Records)." },
  { num: "13.0", name: "Manage Inquiry", col: "B", what: "Lists the inquiries from Inquiry Records for the consultant to read; the reply is written in Gmail." },
  { num: "14.0", name: "Manage Appointment", col: "B", what: "The consultant approves or rejects requests and blocks dates or times; the decision is saved in Appointment Records." },
  { num: "10.0", name: "Manage Project Progress", col: "B", what: "The consultant creates the project from its contract, picks the customer from User Records, sets the meeting plan and roster, records attendance and minutes and connects courses (Project Records). The customer follows the project; the accountant reads the contract." },
];

const F = (proc: string, other: string, dir: "in" | "out", label: string, via?: "top" | "bottom"): Flow => ({ proc, other, dir, label, via });

export const FLOWS: Flow[] = [
  // 2.0 Log In
  F("2.0", "customer", "in", "Login Credentials"),
  F("2.0", "customer", "out", "Login Status"),
  F("2.0", "accountant", "in", "Login Credentials"),
  F("2.0", "accountant", "out", "Login Status"),
  F("2.0", "consultant", "in", "Login Credentials"),
  F("2.0", "consultant", "out", "Login Status"),
  F("2.0", "D1", "in", "Account Details"),
  // 1.0 Register
  F("1.0", "customer", "in", "Registration Details"),
  F("1.0", "D1", "in", "Registered Emails"),
  F("1.0", "D1", "out", "New Account"),
  // 3.0 View Services Content
  F("3.0", "customer", "out", "Content List"),
  F("3.0", "customer", "in", "Subscription Details"),
  F("3.0", "D2", "in", "Published Content"),
  F("3.0", "D2", "out", "Subscriber Details"),
  // 4.0 Submit Feedback
  F("4.0", "customer", "in", "Feedback Details"),
  F("4.0", "D2", "out", "Feedback Record"),
  // 5.0 AI and inquiry
  F("5.0", "customer", "in", "Inquiry Request"),
  F("5.0", "customer", "out", "Inquiry Response"),
  F("5.0", "D3", "out", "Inquiry Details"),
  // 6.0 Register Event
  F("6.0", "customer", "in", "Event Registration"),
  F("6.0", "customer", "out", "Event Confirmation"),
  F("6.0", "D2", "in", "Event Details"),
  F("6.0", "D4", "out", "Registration Record"),
  // 7.0 Enroll Course
  F("7.0", "customer", "out", "Course Details"),
  F("7.0", "customer", "in", "Session Code"),
  F("7.0", "customer", "in", "Lesson Completion"),
  F("7.0", "customer", "out", "Course Progress"),
  F("7.0", "customer", "out", "E-Certificate"),
  F("7.0", "D2", "in", "Course Content"),
  F("7.0", "D4", "in", "Enrollment Record"),
  F("7.0", "D4", "out", "Lesson Progress"),
  F("7.0", "D7", "in", "Shared Courses and Codes"),
  F("7.0", "D7", "out", "Attendance Check-In"),
  // 8.0 Send Invoice Payment
  F("8.0", "customer", "out", "Issued Invoice"),
  F("8.0", "customer", "in", "Payment Details"),
  F("8.0", "customer", "out", "Payment Confirmation"),
  F("8.0", "D5", "out", "Payment Record"),
  F("8.0", "D8", "in", "Invoice Details"),
  // 9.0 Book an Appointment
  F("9.0", "customer", "in", "Appointment Request"),
  F("9.0", "customer", "out", "Appointment Status"),
  F("9.0", "D6", "in", "Schedule and Status"),
  F("9.0", "D6", "out", "Booking Request"),
  // 17.0 Manage Profile
  F("17.0", "customer", "out", "Profile and Progress Details"),
  F("17.0", "customer", "in", "Profile Updates"),
  F("17.0", "accountant", "out", "Profile Details"),
  F("17.0", "accountant", "in", "Profile Updates"),
  F("17.0", "consultant", "out", "Profile Details"),
  F("17.0", "consultant", "in", "Profile Updates"),
  F("17.0", "D1", "in", "Profile Record"),
  F("17.0", "D1", "out", "Updated Profile"),
  F("17.0", "D4", "in", "Events and Courses"),
  F("17.0", "D6", "in", "Appointments"),
  // 15.0 Manage Invoice and Payment
  F("15.0", "accountant", "in", "Encoded Invoice"),
  F("15.0", "accountant", "in", "Cash Payment Details"),
  F("15.0", "accountant", "out", "Payment List"),
  F("15.0", "D5", "in", "Payment Records"),
  F("15.0", "D5", "out", "Cash Payment Record"),
  F("15.0", "D8", "out", "Invoice Record"),
  // 16.0 Generate Sales Report
  F("16.0", "accountant", "in", "Report Specification"),
  F("16.0", "accountant", "out", "Sales Report"),
  F("16.0", "D5", "in", "Payment Records"),
  F("16.0", "D8", "in", "Invoice Records"),
  // 11.0 Manage User Account
  F("11.0", "consultant", "out", "User Account List"),
  F("11.0", "consultant", "in", "Account Creation/Modification"),
  F("11.0", "D1", "in", "User Accounts"),
  F("11.0", "D1", "out", "Account Changes"),
  // 12.0 Manage Services Content
  F("12.0", "consultant", "in", "New Content Details"),
  F("12.0", "consultant", "out", "Subscriber List"),
  F("12.0", "consultant", "out", "Feedback List"),
  F("12.0", "consultant", "out", "Registrant List"),
  F("12.0", "consultant", "in", "Course Access Grant"),
  F("12.0", "D2", "in", "Subscribers and Feedback"),
  F("12.0", "D2", "out", "Content Details"),
  F("12.0", "D4", "in", "Event Registrants"),
  F("12.0", "D7", "out", "Shared Course"),
  // 13.0 Manage Inquiry
  F("13.0", "consultant", "out", "Inquiry List"),
  F("13.0", "consultant", "in", "Selected Inquiry"),
  F("13.0", "consultant", "out", "Inquiry Details"),
  F("13.0", "D3", "in", "Inquiry Records"),
  // 14.0 Manage Appointment
  F("14.0", "consultant", "out", "Appointment List"),
  F("14.0", "consultant", "in", "Appointment Decision"),
  F("14.0", "consultant", "in", "Blocked Schedule"),
  F("14.0", "D6", "in", "Booking Requests"),
  F("14.0", "D6", "out", "Updated Schedule"),
  // 10.0 Manage Project Progress
  F("10.0", "customer", "in", "Selected Project"),
  F("10.0", "customer", "out", "Project Progress"),
  F("10.0", "customer", "out", "Shared Project Document"),
  F("10.0", "accountant", "out", "Shared Project Document"),
  F("10.0", "consultant", "in", "New Project Details"),
  F("10.0", "consultant", "out", "Customer List"),
  F("10.0", "consultant", "in", "Meeting Plan"),
  F("10.0", "consultant", "in", "Attendance Record"),
  F("10.0", "consultant", "in", "Minutes/No-Show Report"),
  F("10.0", "consultant", "in", "Connected Course Selection"),
  F("10.0", "consultant", "out", "Course Code"),
  F("10.0", "D1", "in", "Registered Customers"),
  F("10.0", "D7", "in", "Project Records"),
  F("10.0", "D7", "out", "Project Details"),
];

export type Config = {
  /** Process numbers top to bottom, column A then column B. */
  a: string[];
  b: string[];
  /** Right-hand entities top to bottom. */
  right: string[];
  /** Entity flows sent round the top or bottom: "proc>entity" → where. */
  via: Record<string, "top" | "bottom">;
  stores?: string[];
};
export const CONFIGS: Record<string, Config> = {
  c1: { a: ["2.0", "1.0", "3.0", "4.0", "5.0", "6.0", "7.0", "8.0", "9.0"], b: ["17.0", "15.0", "16.0", "11.0", "12.0", "13.0", "14.0", "10.0"], right: ["accountant", "consultant"], via: { "17.0>consultant": "top", "10.0>accountant": "bottom" } },
  c2: { a: ["2.0", "1.0", "3.0", "4.0", "5.0", "6.0", "7.0", "8.0", "9.0"], b: ["10.0", "11.0", "12.0", "13.0", "14.0", "15.0", "16.0", "17.0"], right: ["consultant", "accountant"], via: { "10.0>accountant": "top", "17.0>consultant": "bottom" } },
  c4: { a: ["2.0", "1.0", "3.0", "4.0", "5.0", "6.0", "7.0", "9.0", "8.0"], b: ["10.0", "11.0", "12.0", "13.0", "14.0", "15.0", "16.0", "17.0"], right: ["consultant", "accountant"], via: { "10.0>accountant": "top", "17.0>consultant": "bottom" }, stores: ["D1", "D2", "D3", "D4", "D7", "D6", "D5", "D8"] },
  c5: { a: ["17.0", "1.0", "3.0", "4.0", "5.0", "6.0", "7.0", "8.0", "9.0"], b: ["2.0", "15.0", "16.0", "11.0", "12.0", "13.0", "14.0", "10.0"], right: ["accountant", "consultant"], via: { "2.0>consultant": "top", "10.0>accountant": "bottom" } },
  c3: { a: ["1.0", "3.0", "4.0", "5.0", "6.0", "7.0", "8.0", "9.0", "2.0"], b: ["10.0", "11.0", "12.0", "13.0", "14.0", "15.0", "16.0", "17.0"], right: ["consultant", "accountant"], via: { "10.0>accountant": "top", "17.0>consultant": "bottom" } },
};
// The search's best (74 hops): Log In tops the staff column, Manage Profile the customer one.
CONFIGS.final = {
  ...CONFIGS.c5,
  a: ["17.0", "1.0", "8.0", "3.0", "4.0", "6.0", "7.0", "5.0", "9.0"],
  stores: ["D5", "D1", "D8", "D2", "D4", "D7", "D3", "D6"],
};
export const CHOSEN = "final";

export function level1(cfg: Config = CONFIGS[CHOSEN]): Sheet {
  const byNum = new Map(PROCS.map((p) => [p.num, p]));
  const procs: Proc[] = [
    ...cfg.a.map((n) => ({ ...byNum.get(n)!, col: "A" as const })),
    ...cfg.b.map((n) => ({ ...byNum.get(n)!, col: "B" as const })),
  ];
  const entities = [ENTITIES[0], ...cfg.right.map((id) => ENTITIES.find((e) => e.id === id)!)];
  const stores = cfg.stores ? cfg.stores.map((id) => STORES.find((s) => s.id === id)!) : STORES;
  const flows = FLOWS.map((f) => ({ ...f, via: cfg.via[`${f.proc}>${f.other}`] }));
  return numberStores({ entities, stores, procs, flows }, cfg);
}

/** Level 0: one process, level 1's entity flows with duplicates removed. */
export function context(): Sheet {
  const seen = new Set<string>();
  const flows: Flow[] = [];
  const order = (f: Flow) => PROCS.findIndex((p) => p.num === f.proc);
  for (const f of [...FLOWS].sort((a, b) => Number(a.proc) - Number(b.proc) || order(a) - order(b))) {
    if (f.other.startsWith("D")) continue;
    const k = `${f.other}|${f.dir}|${f.label}`;
    if (seen.has(k)) continue;
    seen.add(k);
    flows.push({ proc: "0.0", other: f.other, dir: f.dir, label: f.label, group: f.proc });
  }
  return {
    entities: ENTITIES,
    stores: [],
    procs: [{ num: "0.0", name: "An AI-Powered Web-Based Client Engagements and Service Management System for MCPS Consulting", col: "M" }],
    flows,
  };
}


/**
 * Hill-climb the vertical order of the stores and of the processes inside
 * each column (the ends stay where the channels need them) to the fewest
 * hops. The numbers stay as they are; only positions change.
 */
export function searchLevel1(log = (s: string) => console.log(s), cfg: Config = CONFIGS[CHOSEN]) {
  const base = level1(cfg);
  const score = (sh: Sheet) => {
    const l = layoutSheet(sh);
    return l.hops + l.problems.length * 1000;
  };
  let stores = [...base.stores];
  let procs = [...base.procs];
  const make = (st: Store[], pr: Proc[]): Sheet => ({ ...base, stores: st, procs: pr });
  let best = score(make(stores, procs));
  log(`start ${best}`);
  const colIdx = (col: string) => procs.map((p, i) => [p, i] as const).filter(([p]) => p.col === col).map(([, i]) => i);
  for (let pass = 0; pass < 3; pass++) {
    let improved = false;
    // Stores.
    for (let i = 0; i < stores.length; i++)
      for (let j = i + 1; j < stores.length; j++) {
        const st = [...stores];
        [st[i], st[j]] = [st[j], st[i]];
        const s = score(make(st, procs));
        if (s < best) { best = s; stores = st; improved = true; log(`stores ${st.map((x) => x.id).join(" ")} -> ${s}`); }
      }
    // Processes, keeping the first and last of each column.
    for (const col of ["A", "B"]) {
      const idx = colIdx(col).slice(1, -1);
      for (let a = 0; a < idx.length; a++)
        for (let b = a + 1; b < idx.length; b++) {
          const pr = [...procs];
          [pr[idx[a]], pr[idx[b]]] = [pr[idx[b]], pr[idx[a]]];
          const s = score(make(stores, pr));
          if (s < best) { best = s; procs = pr; improved = true; log(`col ${col} ${pr.filter((p) => p.col === col).map((p) => p.num).join(" ")} -> ${s}`); }
        }
    }
    if (!improved) break;
  }
  log(`best ${best}`);
  log(`STORES ${JSON.stringify(stores.map((s) => s.id))}`);
  log(`PROCS ${JSON.stringify(procs.map((p) => p.num))}`);
}


// ── Store numbers ────────────────────────────────────────────────────
/** The stores are numbered D1, D2, … top to bottom as level 1 draws them. */
export function storeIdMap(cfg: Config = CONFIGS[CHOSEN]): Map<string, string> {
  const order = cfg.stores ?? STORES.map((s) => s.id);
  return new Map(order.map((k, i) => [k, `D${i + 1}`]));
}
/** Rename the store ids of a sheet to their level-1 numbers, in level-1 order. */
export function numberStores(sheet: Sheet, cfg: Config = CONFIGS[CHOSEN]): Sheet {
  const ids = storeIdMap(cfg);
  const order = cfg.stores ?? STORES.map((s) => s.id);
  const used = new Set(sheet.flows.map((f) => f.other));
  const stores = order.filter((k) => used.has(k)).map((k) => ({ id: ids.get(k)!, name: STORES.find((s) => s.id === k)!.name }));
  const flows = sheet.flows.map((f) => (ids.has(f.other) ? { ...f, other: ids.get(f.other)! } : f));
  return { ...sheet, stores, flows };
}

// ── Level 2 ──────────────────────────────────────────────────────────
const CUSTOMER_L: Entity = { id: "customer", name: "Customer", side: "L" };
const CONSULTANT_L: Entity = { id: "consultant", name: "Consultant", side: "L" };
const ACCOUNTANT_L: Entity = { id: "accountant", name: "Accountant", side: "L" };
const CONSULTANT_R: Entity = { id: "consultant", name: "Consultant", side: "R" };
const ACCOUNTANT_R: Entity = { id: "accountant", name: "Accountant", side: "R" };
const CUSTOMER_R: Entity = { id: "customer", name: "Customer", side: "R" };

export type Level2 = {
  parent: string;
  entities: Entity[];
  procs: Array<Proc & { what: string }>;
  flows: Flow[];
};
const P = (num: string, name: string, what: string, col: "A" | "B" = "A") => ({ num, name, col, what });

export const LEVEL2: Level2[] = [
  {
    parent: "1.0",
    entities: [CUSTOMER_L],
    procs: [
      P("1.1", "Fill Out Registration Form", "The customer enters their name, email address, country, company and password."),
      P("1.2", "Validate Registration Details", "Checks the required fields and refuses an email address already in User Records."),
      P("1.3", "Create Customer Account", "Saves the new customer account; it is active once the emailed link is confirmed."),
    ],
    flows: [
      F("1.1", "customer", "in", "Registration Details"),
      F("1.1", "1.2", "out", "Entered Details"),
      F("1.2", "D1", "in", "Registered Emails"),
      F("1.2", "1.3", "out", "Valid Details"),
      F("1.3", "D1", "out", "New Account"),
    ],
  },
  {
    parent: "2.0",
    entities: [CUSTOMER_L, CONSULTANT_R, ACCOUNTANT_R],
    procs: [
      P("2.1", "Enter Login Credentials", "Any user enters their email address and password."),
      P("2.2", "Verify Account", "Checks the credentials against User Records and refuses a blocked, deactivated or unconfirmed account."),
      P("2.3", "Open Role Dashboard", "Shows the Terms to accept, then opens the Home page for a customer or the console for the Consultant and the Accountant."),
    ],
    flows: [
      F("2.1", "customer", "in", "Login Credentials"),
      F("2.1", "consultant", "in", "Login Credentials"),
      F("2.1", "accountant", "in", "Login Credentials"),
      F("2.1", "2.2", "out", "Credentials"),
      F("2.2", "D1", "in", "Account Details"),
      F("2.2", "2.3", "out", "Verified Account"),
      F("2.3", "customer", "out", "Login Status"),
      F("2.3", "consultant", "out", "Login Status"),
      F("2.3", "accountant", "out", "Login Status"),
    ],
  },
  {
    parent: "3.0",
    entities: [CUSTOMER_L],
    procs: [
      P("3.1", "Browse Website Sections", "Shows the home, about, services and credentials pages and the published newsletters, events and courses."),
      P("3.2", "Subscribe to Updates", "Records a logged-in customer's subscription."),
    ],
    flows: [
      F("3.1", "D2", "in", "Published Content"),
      F("3.1", "customer", "out", "Content List"),
      F("3.1", "3.2", "out", "Selected Content"),
      F("3.2", "customer", "in", "Subscription Details"),
      F("3.2", "D2", "out", "Subscriber Details"),
    ],
  },
  {
    parent: "4.0",
    entities: [CUSTOMER_L],
    procs: [
      P("4.1", "Write Feedback", "A logged-in customer writes a comment under a newsletter article."),
      P("4.2", "Save Feedback", "Saves the comment with the customer and the article, where the Consultant can read it."),
    ],
    flows: [
      F("4.1", "customer", "in", "Feedback Details"),
      F("4.1", "4.2", "out", "Feedback Entry"),
      F("4.2", "D2", "out", "Feedback Record"),
    ],
  },
  {
    parent: "5.0",
    entities: [CUSTOMER_L],
    procs: [
      P("5.1", "Ask Clairéa", "The customer types a question in the chat."),
      P("5.2", "Generate Response", "Clairéa answers greetings and common questions and points to the right page."),
      P("5.3", "Submit Inquiry", "When Clairéa cannot answer, the inquiry form opens with the chat attached and the inquiry is saved."),
    ],
    flows: [
      F("5.1", "customer", "in", "Inquiry Request"),
      F("5.1", "5.2", "out", "Question"),
      F("5.2", "customer", "out", "Inquiry Response"),
      F("5.2", "5.3", "out", "Unanswered Question"),
      F("5.3", "D3", "out", "Inquiry Details"),
    ],
  },
  {
    parent: "6.0",
    entities: [CUSTOMER_L],
    procs: [
      P("6.1", "View Event Details", "Shows an upcoming event's date, time and description."),
      P("6.2", "Register for Event", "Saves the logged-in customer's registration and confirms it on screen."),
    ],
    flows: [
      F("6.1", "D2", "in", "Event Details"),
      F("6.1", "6.2", "out", "Selected Event"),
      F("6.2", "customer", "in", "Event Registration"),
      F("6.2", "customer", "out", "Event Confirmation"),
      F("6.2", "D4", "out", "Registration Record"),
    ],
  },
  {
    parent: "7.0",
    entities: [CUSTOMER_L],
    procs: [
      P("7.1", "View Shared Courses", "Lists the courses connected to the customer's active project, each asynchronous or synchronous."),
      P("7.2", "Enter Session Code", "A synchronous course opens with the code of that day's session, which also records attendance."),
      P("7.3", "Complete Lessons", "The customer marks lessons done and the course progress is saved."),
      P("7.4", "Issue E-Certificate", "A finished course gives an e-certificate to view or download as a PDF."),
    ],
    flows: [
      F("7.1", "D7", "in", "Shared Courses and Codes"),
      F("7.1", "customer", "out", "Course Details"),
      F("7.1", "7.2", "out", "Selected Course"),
      F("7.2", "customer", "in", "Session Code"),
      F("7.2", "D7", "out", "Attendance Check-In"),
      F("7.2", "7.3", "out", "Opened Course"),
      F("7.3", "D2", "in", "Course Content"),
      F("7.3", "customer", "in", "Lesson Completion"),
      F("7.3", "D4", "out", "Lesson Progress"),
      F("7.3", "customer", "out", "Course Progress"),
      F("7.3", "7.4", "out", "Finished Course"),
      F("7.4", "D4", "in", "Enrollment Record"),
      F("7.4", "customer", "out", "E-Certificate"),
    ],
  },
  {
    parent: "8.0",
    entities: [CUSTOMER_L],
    procs: [
      P("8.1", "View Issued Invoice", "Shows an invoice issued on the customer's project with the amount due and balance."),
      P("8.2", "Pay Online", "The customer pays through GCash or Maya on the Xendit payment page."),
      P("8.3", "Record Payment", "Once Xendit confirms it, the payment is recorded against the invoice and a receipt is made."),
    ],
    flows: [
      F("8.1", "D8", "in", "Invoice Details"),
      F("8.1", "customer", "out", "Issued Invoice"),
      F("8.1", "8.2", "out", "Amount Due"),
      F("8.2", "customer", "in", "Payment Details"),
      F("8.2", "8.3", "out", "Confirmed Payment"),
      F("8.3", "D5", "out", "Payment Record"),
      F("8.3", "customer", "out", "Payment Confirmation"),
    ],
  },
  {
    parent: "9.0",
    entities: [CUSTOMER_L],
    procs: [
      P("9.1", "View Available Schedule", "Shows the dates and times still free; past, taken and blocked ones cannot be picked."),
      P("9.2", "Submit Booking Request", "The customer picks a date, three times and the topics, and the request is saved as pending."),
      P("9.3", "Track Booking Status", "Shows whether the request is pending, approved with its link, or rejected with its reason."),
    ],
    flows: [
      F("9.1", "D6", "in", "Schedule and Status"),
      F("9.1", "9.2", "out", "Free Dates and Times"),
      F("9.2", "customer", "in", "Appointment Request"),
      F("9.2", "D6", "out", "Booking Request"),
      F("9.2", "9.3", "out", "Pending Request"),
      F("9.3", "customer", "out", "Appointment Status"),
    ],
  },
  {
    parent: "10.0",
    entities: [CONSULTANT_L, CUSTOMER_R, ACCOUNTANT_R],
    procs: [
      P("10.1", "Create Project from Contract", "The contract is read, the customer picked from the registered users, and the project saved."),
      P("10.2", "Set Meeting Plan and Roster", "The Consultant sets the sessions, adds employees and connects courses."),
      P("10.3", "Record Session", "A held session gets attendance, minutes and a course code; a missed one a no-show report and a new date."),
      P("10.4", "Show Project Progress", "The customer follows the progress and shared documents; the accountant reads the contract.", "B"),
    ],
    flows: [
      F("10.1", "consultant", "in", "New Project Details"),
      F("10.1", "consultant", "out", "Customer List"),
      F("10.1", "D1", "in", "Registered Customers"),
      F("10.1", "D7", "out", "Project Details"),
      F("10.1", "10.2", "out", "New Project"),
      F("10.2", "consultant", "in", "Meeting Plan"),
      F("10.2", "consultant", "in", "Connected Course Selection"),
      F("10.2", "D7", "out", "Project Details"),
      F("10.2", "10.3", "out", "Scheduled Sessions"),
      F("10.3", "consultant", "in", "Attendance Record"),
      F("10.3", "consultant", "in", "Minutes/No-Show Report"),
      F("10.3", "consultant", "out", "Course Code"),
      F("10.3", "D7", "out", "Project Details"),
      F("10.4", "D7", "in", "Project Records"),
      F("10.4", "customer", "in", "Selected Project"),
      F("10.4", "customer", "out", "Project Progress"),
      F("10.4", "customer", "out", "Shared Project Document"),
      F("10.4", "accountant", "out", "Shared Project Document"),
    ],
  },
  {
    parent: "11.0",
    entities: [CONSULTANT_L],
    procs: [
      P("11.1", "View User Accounts", "Lists the customer and staff accounts apart, with the accounts customers deleted."),
      P("11.2", "Add Accountant Account", "Creates an accountant's account with a temporary password."),
      P("11.3", "Edit or Deactivate Account", "Saves changed details, blocks or unblocks a customer, and deactivates or activates staff."),
    ],
    flows: [
      F("11.1", "D1", "in", "User Accounts"),
      F("11.1", "consultant", "out", "User Account List"),
      F("11.1", "11.2", "out", "Account List"),
      F("11.2", "consultant", "in", "Account Creation/Modification"),
      F("11.2", "D1", "out", "Account Changes"),
      F("11.2", "11.3", "out", "Saved Account"),
      F("11.3", "consultant", "in", "Account Creation/Modification"),
      F("11.3", "D1", "out", "Account Changes"),
    ],
  },
  {
    parent: "12.0",
    entities: [CONSULTANT_L],
    procs: [
      P("12.1", "Post Content", "Publishes a newsletter or event, or saves a course as a draft until it is published."),
      P("12.2", "Share Course with Projects", "Connects a course to client companies' active projects."),
      P("12.3", "View Subscribers and Feedback", "Lists the subscribers and the feedback on published content."),
      P("12.4", "View Event Registrants", "Lists who registered for each event."),
    ],
    flows: [
      F("12.1", "consultant", "in", "New Content Details"),
      F("12.1", "D2", "out", "Content Details"),
      F("12.2", "consultant", "in", "Course Access Grant"),
      F("12.2", "D7", "out", "Shared Course"),
      F("12.3", "D2", "in", "Subscribers and Feedback"),
      F("12.3", "consultant", "out", "Subscriber List"),
      F("12.3", "consultant", "out", "Feedback List"),
      F("12.4", "D4", "in", "Event Registrants"),
      F("12.4", "consultant", "out", "Registrant List"),
    ],
  },
  {
    parent: "13.0",
    entities: [CONSULTANT_L],
    procs: [
      P("13.1", "View Inquiry List", "Lists the inquiries, an escalated one tagged as escalated from Clairéa."),
      P("13.2", "Open Inquiry", "Shows the inquiry with its Clairéa chat; the reply is written in the Consultant's Gmail."),
    ],
    flows: [
      F("13.1", "D3", "in", "Inquiry Records"),
      F("13.1", "consultant", "out", "Inquiry List"),
      F("13.1", "13.2", "out", "Listed Inquiries"),
      F("13.2", "consultant", "in", "Selected Inquiry"),
      F("13.2", "consultant", "out", "Inquiry Details"),
    ],
  },
  {
    parent: "14.0",
    entities: [CONSULTANT_L],
    procs: [
      P("14.1", "View Booking Requests", "Shows a date's requests on the calendar."),
      P("14.2", "Approve or Reject Request", "Fixes an approved request to one of its three times with a meeting link, or records the rejection reason."),
      P("14.3", "Block Schedule", "Closes a whole day or certain times to customers, or reopens them."),
    ],
    flows: [
      F("14.1", "D6", "in", "Booking Requests"),
      F("14.1", "consultant", "out", "Appointment List"),
      F("14.1", "14.2", "out", "Selected Request"),
      F("14.2", "consultant", "in", "Appointment Decision"),
      F("14.2", "D6", "out", "Updated Schedule"),
      F("14.3", "consultant", "in", "Blocked Schedule"),
      F("14.3", "D6", "out", "Updated Schedule"),
    ],
  },
  {
    parent: "15.0",
    entities: [ACCOUNTANT_L],
    procs: [
      P("15.1", "Encode and Issue Invoice", "The accountant encodes an invoice against the contract, sets the payment plan and issues it."),
      P("15.2", "Record Cash or Bank Payment", "Records a cash payment, with the OR number the system makes, or a bank deposit."),
      P("15.3", "View Payment List", "Lists every payment, including the online ones made through Xendit."),
    ],
    flows: [
      F("15.1", "accountant", "in", "Encoded Invoice"),
      F("15.1", "D8", "out", "Invoice Record"),
      F("15.2", "accountant", "in", "Cash Payment Details"),
      F("15.2", "D5", "out", "Cash Payment Record"),
      F("15.3", "D5", "in", "Payment Records"),
      F("15.3", "accountant", "out", "Payment List"),
    ],
  },
  {
    parent: "16.0",
    entities: [ACCOUNTANT_L],
    procs: [
      P("16.1", "Select Report Period", "The accountant picks the year."),
      P("16.2", "Compile Sales Figures", "Totals the payments and invoices of the year, month by month."),
      P("16.3", "Export Sales Report", "Shows the report and exports it as a CSV file."),
    ],
    flows: [
      F("16.1", "accountant", "in", "Report Specification"),
      F("16.1", "16.2", "out", "Report Period"),
      F("16.2", "D5", "in", "Payment Records"),
      F("16.2", "D8", "in", "Invoice Records"),
      F("16.2", "16.3", "out", "Sales Figures"),
      F("16.3", "accountant", "out", "Sales Report"),
    ],
  },
  {
    parent: "17.0",
    entities: [CUSTOMER_L, ACCOUNTANT_R, CONSULTANT_R],
    procs: [
      P("17.1", "Update Profile", "Any user changes their password; a customer also adds their company, changes the subscription or deletes the account."),
      P("17.2", "View Customer Progress", "Shows the customer's details with their appointments, events and courses."),
      P("17.3", "View Profile", "Shows the Consultant's or the Accountant's name and email address.", "B"),
    ],
    flows: [
      F("17.1", "customer", "in", "Profile Updates"),
      F("17.1", "accountant", "in", "Profile Updates"),
      F("17.1", "consultant", "in", "Profile Updates"),
      F("17.1", "D1", "out", "Updated Profile"),
      F("17.2", "D1", "in", "Profile Record"),
      F("17.2", "D4", "in", "Events and Courses"),
      F("17.2", "D6", "in", "Appointments"),
      F("17.2", "customer", "out", "Profile and Progress Details"),
      F("17.3", "D1", "in", "Profile Record"),
      F("17.3", "accountant", "out", "Profile Details"),
      F("17.3", "consultant", "out", "Profile Details"),
    ],
  },
];

export function level2Sheet(l2: Level2): Sheet {
  return numberStores({ entities: l2.entities, stores: STORES, procs: l2.procs, flows: l2.flows });
}

/** Level 2 must carry exactly the parent's level-1 flows across its edge. */
export function checkBalance(): string[] {
  const out: string[] = [];
  const key = (f: Flow) => `${f.other} ${f.dir} ${f.label}`;
  for (const l2 of LEVEL2) {
    const procNums = new Set(l2.procs.map((p) => p.num));
    const child = new Set(l2.flows.filter((f) => !procNums.has(f.other)).map(key));
    const parent = new Set(FLOWS.filter((f) => f.proc === l2.parent).map(key));
    for (const k of parent) if (!child.has(k)) out.push(`${l2.parent}: level 2 is missing "${k}"`);
    for (const k of child) if (!parent.has(k)) out.push(`${l2.parent}: level 2 adds "${k}"`);
  }
  for (const p of PROCS) if (!LEVEL2.some((l) => l.parent === p.num)) out.push(`${p.num} has no level 2`);
  return out;
}

if (process.argv[1] && /dfd-paper.ts$/.test(process.argv[1]) && !process.argv.includes("--search")) {
  const outDir = process.argv[2] ?? path.join(process.cwd(), "public", "diagrams", "paper");
  fs.mkdirSync(outDir, { recursive: true });
  let bad = 0;
  const balance = checkBalance();
  for (const b of balance) console.log("   x " + b);
  bad += balance.length;
  const sheets: Array<[string, Sheet]> = [
    ["context", context()],
    ["level1", level1()],
    ...LEVEL2.map((l) => [`level2-${l.parent.replace(".0", "")}`, level2Sheet(l)] as [string, Sheet]),
  ];
  for (const [name, sheet] of sheets) {
    const l = name === "context" ? layoutContext(sheet) : layoutSheet(sheet);
    fs.writeFileSync(path.join(outDir, `dfd-${name}.svg`), l.svg);
    console.log(`${name}: ${l.width} x ${l.height}, ${sheet.flows.length} flows, ${l.hops} hops, ${l.problems.length} problems`);
    for (const p of l.problems.slice(0, 40)) console.log("   x " + p);
    bad += l.problems.length;
  }
  process.exit(bad ? 1 : 0);
}

if (process.argv[1] && /dfd-paper\.ts$/.test(process.argv[1]) && process.argv.includes("--search")) {
  const name = process.argv[process.argv.indexOf("--search") + 1];
  console.log("config", name);
  searchLevel1(undefined, CONFIGS[name]);
}
