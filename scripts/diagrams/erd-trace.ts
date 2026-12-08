/**
 * Does the ERD match the DFD and the sequence diagrams?
 *
 * Read straight from the three sources, so the answer can't go stale:
 *
 *   team-erd-schema.json   the ERD's 30 tables
 *   dfd-paper.ts           the paper's level-1 DFD: 8 data stores and every
 *                          flow between a process and a store
 *   major.ts               every message a sequence diagram sends to
 *                          ": Database"
 *
 * Two hand-written lists join them: which tables make up each data store,
 * and which tables each database message reads or writes. Everything else
 * is worked out: whether every table belongs to exactly one store, whether
 * every table is used by some message, and, for each process, whether the
 * stores its sequence diagram reads and writes are the stores its DFD
 * flows read and write.
 *
 *   npx tsx scripts/diagrams/erd-trace.ts    prints the result
 */

import fs from "node:fs";
import path from "node:path";
import { MAJORS } from "./major";
import { STORES, FLOWS, PROCS, storeIdMap } from "./dfd-paper";

type Schema = { tables: { name: string; columns: { name: string; fk?: unknown }[] }[] };
const schema: Schema = JSON.parse(fs.readFileSync(path.join(process.cwd(), "scripts", "diagrams", "team-erd-schema.json"), "utf8"));

/** The tables each data store holds (store ids as in dfd-paper.ts STORES). */
export const STORE_TABLES: Record<string, string[]> = {
  D1: ["tbl_user"],
  D2: [
    "tbl_newsletter", "tbl_category", "tbl_content", "tbl_contenttag", "tbl_feedback", "tbl_subscriber", "tbl_event",
    "tbl_course", "tbl_courselesson", "tbl_coursesection", "tbl_sectionoption", "tbl_courserating",
  ],
  D3: ["tbl_inquiry"],
  D4: ["tbl_eventregistration", "tbl_enrollment", "tbl_lessonprogress"],
  D5: ["tbl_payment", "tbl_paymentchannel"],
  D6: ["tbl_appointment", "tbl_blockedschedule"],
  D7: ["tbl_project", "tbl_projectparticipant", "tbl_projectcourse", "tbl_meeting", "tbl_projectdocument", "tbl_sessioncheckin"],
  D8: ["tbl_invoice", "tbl_invoiceitem", "tbl_installment"],
};

/** What each database message touches: r reads, w writes. Keyed by the name before "(". */
const CONTENT_TABLES = ["tbl_newsletter", "tbl_content", "tbl_contenttag", "tbl_event", "tbl_course", "tbl_courselesson", "tbl_coursesection", "tbl_sectionoption"];
export const MESSAGE_TABLES: Record<string, { r?: string[]; w?: string[] }> = {
  readStoredUserRecords: { r: ["tbl_user"] },
  createCustomerAccount: { w: ["tbl_user"] },
  activateCustomerAccount: { w: ["tbl_user"] },
  validateCredentials: { r: ["tbl_user"] },
  checkEmail: { r: ["tbl_user"] },
  updateUserRecord: { w: ["tbl_user"] },
  readPublishedContent: { r: ["tbl_newsletter", "tbl_category", "tbl_content", "tbl_contenttag", "tbl_event", "tbl_course"] },
  writeSubscriber: { w: ["tbl_subscriber"] },
  saveFeedback: { w: ["tbl_feedback"] },
  saveCourseRating: { w: ["tbl_courserating"] },
  recordInquiryDetails: { w: ["tbl_inquiry"] },
  readInquiries: { r: ["tbl_inquiry"] },
  readInquiryDetails: { r: ["tbl_inquiry"] },
  readOpenEvents: { r: ["tbl_event"] },
  saveEventRegistrantDetails: { w: ["tbl_eventregistration"] },
  readEventRegistrants: { r: ["tbl_eventregistration"] },
  readSharedCourses: { r: ["tbl_projectparticipant", "tbl_projectcourse", "tbl_course"] },
  readHeldSessionCodes: { r: ["tbl_meeting"] },
  recordSessionAttendance: { w: ["tbl_sessioncheckin"] },
  saveEnrolleeDetails: { w: ["tbl_enrollment"] },
  saveLessonProgress: { w: ["tbl_lessonprogress", "tbl_enrollment"] },
  readInvoiceBalance: { r: ["tbl_invoice", "tbl_installment"] },
  readPaymentChannels: { r: ["tbl_paymentchannel"] },
  recordCustomerPayment: { w: ["tbl_payment"] },
  generateReceipt: { w: ["tbl_payment"] },
  readBookedAndBlockedTimes: { r: ["tbl_appointment", "tbl_blockedschedule"] },
  saveBookingRequestAsPending: { w: ["tbl_appointment"] },
  readAppointmentStatus: { r: ["tbl_appointment"] },
  readSavedBookingDetails: { r: ["tbl_appointment"] },
  readRegisteredUsers: { r: ["tbl_user"] },
  saveProjectAndContract: { w: ["tbl_project", "tbl_projectdocument"] },
  saveRosterAndConnectedCourses: { w: ["tbl_projectparticipant", "tbl_projectcourse"] },
  saveMeetingPlan: { w: ["tbl_meeting"] },
  saveSessionSchedule: { w: ["tbl_meeting"] },
  updateProjectProgress: { w: ["tbl_project", "tbl_meeting"] },
  issueCourseCode: { w: ["tbl_meeting"] },
  readSessionCheckIns: { r: ["tbl_sessioncheckin"] },
  saveDocumentAndMinutes: { w: ["tbl_projectdocument", "tbl_meeting"] },
  saveRescheduleAndReport: { w: ["tbl_meeting"] },
  readRosterProgress: { r: ["tbl_projectparticipant", "tbl_enrollment", "tbl_lessonprogress"] },
  readProjectList: { r: ["tbl_project"] },
  readResponses: { r: ["tbl_enrollment", "tbl_subscriber", "tbl_feedback", "tbl_eventregistration"] },
  publishToPublicSite: { w: CONTENT_TABLES },
  saveAsDraft: { w: CONTENT_TABLES },
  saveEventChanges: { w: ["tbl_event"] },
  readActiveProjects: { r: ["tbl_project"] },
  saveConnectedCourses: { w: ["tbl_projectcourse"] },
  readUserAccounts: { r: ["tbl_user"] },
  saveToUserRecords: { w: ["tbl_user"] },
  createAccountantAccount: { w: ["tbl_user"] },
  readProjectDocument: { r: ["tbl_projectdocument"] },
  saveInvoice: { w: ["tbl_invoice", "tbl_invoiceitem", "tbl_installment"] },
  readPayments: { r: ["tbl_payment"] },
  savePaymentChannels: { w: ["tbl_paymentchannel"] },
  markInvoiceAsPaid: { w: ["tbl_invoice"] },
  updateRemainingBalance: { w: ["tbl_invoice", "tbl_installment"] },
  readSalesRecords: { r: ["tbl_payment", "tbl_invoice"] },
  readProfileDetails: { r: ["tbl_user"] },
  readProgressRecords: { r: ["tbl_appointment", "tbl_eventregistration", "tbl_enrollment", "tbl_invoice", "tbl_payment"] },
  saveCompany: { w: ["tbl_user"] },
  validateCurrentPassword: { r: ["tbl_user"] },
  updatePassword: { w: ["tbl_user"] },
  archiveAccount: { w: ["tbl_user"] },
  readBookingsAndBlockedTimes: { r: ["tbl_appointment", "tbl_blockedschedule"] },
  saveApprovedAppointment: { w: ["tbl_appointment"] },
  saveRejectedRequest: { w: ["tbl_appointment"] },
  saveBlockedSchedule: { w: ["tbl_blockedschedule"] },
};

/**
 * What to say, and what to add, where a process's DFD and sequence diagram
 * use different stores. Keyed by the process number(s) as trace() names
 * them; the build fails if a process differs and has no entry here, or has
 * one and no longer differs.
 */
export const EXPLAIN: Record<string, { why: string; add: string }> = {
  "2.0": {
    why: "The sequence diagram's password reset saves the new password in User Records (updateUserRecord). The DFD's 2.0 only reads User Records.",
    add: "DFD: a flow from 2.0 Log In to User Records, “New Password”.",
  },
  "6.0": {
    why: "MP-05 ends with the consultant reading the registrant list (readEventRegistrants). The DFD draws that same read under 12.0 Manage Services Content, as “Event Registrants”.",
    add: "Nothing has to change: say the registrant list is read under 12.0 in the DFD. To make them identical, add “Event Registrants” from Enrollment and Event Records to 6.0.",
  },
  "7.0": {
    why: "The DFD's 7.0 reads the learner's enrollment (“Enrollment Record”) to show their progress. The sequence diagram saves the enrollment and the lessons done but never reads them back.",
    add: "Sequence: readEnrollment(email) and its reply “Enrollment Record” in MP-06, before the lessons.",
  },
  "10.0": {
    why: "MP-09 reads the team's course progress (readRosterProgress: tbl_enrollment and tbl_lessonprogress), which is Enrollment and Event Records. The DFD's 10.0 has no flow from that store.",
    add: "DFD: a flow from Enrollment and Event Records to 10.0, “Team Course Progress”.",
  },
  "12.0": {
    why: "MP-10 reads the active projects (readActiveProjects) before sharing a course with them. The DFD's 12.0 only writes to Project Records (“Shared Course”).",
    add: "DFD: a flow from Project Records to 12.0, “Active Projects”.",
  },
  "15.0": {
    why: "MP-12 reads the project's contract (readProjectDocument) before issuing the invoice. The DFD gives the accountant the contract through 10.0 (“Shared Project Document”) instead.",
    add: "DFD: a flow from Project Records to 15.0, “Project Contract”; or say the contract reaches the accountant through 10.0.",
  },
  "17.0": {
    why: "MP-14's progress read includes the customer's billing: invoices and payments. The DFD's 17.0 reads appointments, events and courses only.",
    add: "DFD: flows from Invoice Records (“Invoices”) and Payment Records (“Payments”) to 17.0.",
  },
};
/** What to say about tables no sequence message names. */
export const UNUSED_EXPLAIN: Record<string, { why: string; add: string }> = {
  tbl_courserating: {
    why: "The learner's rating of a finished course. It is in the DFD (Content Records, with the other feedback) but no sequence message names it.",
    add: "Sequence: saveCourseRating() in MP-06, after the last lesson.",
  },
  tbl_paymentchannel: {
    why: "The GCash and Maya accounts customers pay to. It is in the DFD (Payment Records) but no sequence message names it.",
    add: "Sequence: readPaymentChannels() in MP-07 before the customer pays, and savePaymentChannels() in MP-12 for the accountant.",
  },
};

export type TraceProcess = {
  num: string;
  name: string;
  mp: string;
  dfd: { store: string; dir: "in" | "out"; label: string }[];
  messages: { text: string; r: string[]; w: string[] }[];
  /** "D2 read": in the sequence diagram but no DFD flow of this process. */
  seqOnly: string[];
  /** In the DFD but no database message of the sequence diagram. */
  dfdOnly: string[];
};

export function trace() {
  const shown = storeIdMap(); // dfd-paper ids → the numbers drawn on the paper
  const storeName = new Map(STORES.map((s) => [s.id, s.name]));
  const tableStore = new Map<string, string>();
  const problems: string[] = [];
  for (const [store, ts] of Object.entries(STORE_TABLES))
    for (const t of ts) {
      if (tableStore.has(t)) problems.push(`${t} is in two data stores`);
      tableStore.set(t, store);
    }
  const tableNames = schema.tables.map((t) => t.name);
  for (const t of tableNames) if (!tableStore.has(t)) problems.push(`${t} is in no data store`);
  for (const t of tableStore.keys()) if (!tableNames.includes(t)) problems.push(`${t} is not in the ERD`);

  const used = new Map<string, Set<string>>(); // table → messages
  const procs: TraceProcess[] = [];
  const procByNum = new Map(PROCS.map((p) => [p.num, p]));
  for (const m of MAJORS) {
    const messages = m.sequence.messages
      .filter((x) => x.to === "db" && x.kind === "call")
      .map((x) => {
        const key = x.text.replace(/\(.*$/s, "").trim();
        const map = MESSAGE_TABLES[key];
        if (!map) problems.push(`${m.num}: no tables listed for ${key}`);
        for (const t of [...(map?.r ?? []), ...(map?.w ?? [])]) {
          if (!tableNames.includes(t)) problems.push(`${key} names ${t}, which is not in the ERD`);
          used.set(t, (used.get(t) ?? new Set()).add(`${m.num} ${key}`));
        }
        return { text: x.text.replace(/\n/g, " "), r: map?.r ?? [], w: map?.w ?? [] };
      });
    const dfd = FLOWS.filter((f) => m.covers.includes(f.proc) && STORE_TABLES[f.other]).map((f) => ({
      store: f.other,
      dir: f.dir,
      label: f.label,
    }));
    const seqUse = new Set<string>();
    for (const msg of messages) {
      for (const t of msg.r) seqUse.add(`${tableStore.get(t)}|in`);
      for (const t of msg.w) seqUse.add(`${tableStore.get(t)}|out`);
    }
    const dfdUse = new Set(dfd.map((f) => `${f.store}|${f.dir}`));
    const say = (k: string) => {
      const [s, d] = k.split("|");
      return `${shown.get(s)} ${storeName.get(s)} (${d === "in" ? "read" : "written"})`;
    };
    procs.push({
      num: m.covers.join(" + "),
      name: m.covers.map((c) => procByNum.get(c)?.name ?? c).join(" + "),
      mp: `${m.num} ${m.name}`,
      dfd: dfd.map((f) => ({ ...f, store: `${shown.get(f.store)} ${storeName.get(f.store)}` })),
      messages,
      seqOnly: [...seqUse].filter((k) => !dfdUse.has(k)).map(say),
      dfdOnly: [...dfdUse].filter((k) => !seqUse.has(k)).map(say),
    });
  }
  const unused = tableNames.filter((t) => !used.has(t));
  for (const p of procs) {
    const differs = p.seqOnly.length + p.dfdOnly.length > 0;
    if (differs && !EXPLAIN[p.num]) problems.push(`${p.num} differs and EXPLAIN says nothing about it`);
    if (!differs && EXPLAIN[p.num]) problems.push(`${p.num} matches now: take it out of EXPLAIN`);
  }
  for (const t of unused) if (!UNUSED_EXPLAIN[t]) problems.push(`${t} is unused and UNUSED_EXPLAIN says nothing about it`);
  for (const t of Object.keys(UNUSED_EXPLAIN)) if (!unused.includes(t)) problems.push(`${t} is used now: take it out of UNUSED_EXPLAIN`);
  const stores = Object.entries(STORE_TABLES)
    .map(([id, ts]) => ({ id, shown: shown.get(id)!, name: storeName.get(id)!, tables: ts }))
    .sort((a, b) => Number(a.shown.slice(1)) - Number(b.shown.slice(1)));
  return { stores, procs, unused, used, problems, tableCount: tableNames.length };
}

if (process.argv[1] && /erd-trace\.ts$/.test(process.argv[1])) {
  const r = trace();
  for (const s of r.stores) console.log(`${s.shown} ${s.name}: ${s.tables.join(", ")}`);
  for (const p of r.procs) {
    const ok = !p.seqOnly.length && !p.dfdOnly.length;
    console.log(`\n${p.num} ${p.name}  (${p.mp})  ${ok ? "matches" : ""}`);
    for (const x of p.seqOnly) console.log(`   sequence only: ${x}`);
    for (const x of p.dfdOnly) console.log(`   DFD only:      ${x}`);
  }
  console.log(`\ntables no sequence message uses: ${r.unused.join(", ") || "none"}`);
  for (const p of r.problems) console.log(`  x ${p}`);
}
