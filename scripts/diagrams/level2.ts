/**
 * Level 2, as data.
 *
 * One entry per level-1 process. A process that is already primitive
 * gets `subs: []` and a reason — a level-2 diagram with one bubble in it
 * says nothing the level-1 box did not already say, and a panel will ask
 * why it is there.
 *
 * ── The user-point-of-view rule (27 September) ───────────────────────
 *
 * Every bubble is a step the customer, the consultant or the accountant
 * performs, named as it is on the activity diagrams (major.ts). What the
 * system does on the way — validating, saving, notifying, working out a
 * balance — happens inside the user's step it serves, so a sheet reads as
 * the user's side of the process. Steps that move no data ("Open the Web
 * System", "Manage Content") are not bubbles.
 *
 * ── The "major changes" revision (7 October 2026) ─────────────────────
 *
 * Numbered against the seventeen processes in model.ts, which follow the
 * team's level 1: Register is 1.0 and Log In 2.0 — two figures of their
 * own now, not two halves of one — and every process after them is one
 * higher than on the fifteen-process set. What is new or changed:
 *
 *   7.0   the Learning Hub in My profile: shared courses read through the
 *         project (D7), lessons ticked done, progress written to D4
 *   8.0   paying an issued invoice, its balance read from D8
 *   10.0  the team roster, connected courses, the team's course progress
 *   11.0  the whole sheet: account lists, adding and editing (8 October),
 *         deactivation, deleted accounts
 *   12.0  12.7: granting a course to companies
 *   16.0  reads payments and invoices only
 *   17.0  MANAGE PROFILE, new
 *
 * ── The client's list of 9 October 2026 ──────────────────────────────
 *
 *   9.0   9.3 the discussion topic, 9.4 a description for Others, 9.7
 *         booking again from the saved request
 *   10.0  renumbered in step order: the contract first (10.1), its details
 *         encoded by hand when they can't be read (10.2), the customer from
 *         the registered users (10.3, read from D1), each session's
 *         schedule (10.8), the reason a session didn't push through (10.10)
 *   14.0  14.1 opens a date; 14.3 picking a time comes before 14.4
 *         scheduling the meeting, and disables the other choices
 *
 * ── The client's list of 10 October 2026 ─────────────────────────────
 *
 *   7.0   7.3 the session code that opens a course (and records the
 *         check-in), 7.6 the certificate
 *   10.0  10.10 the course code; a session that didn't push through is
 *         rescheduled (10.13), its no-show reasons ticked (10.14), a report
 *         drafted (10.15) and shared (10.16); minutes are shared too
 *   11.0  11.3 block or unblock; 11.4 adds an accountant
 *   14.0  14.6 selects the rejection reason; 14.7 blocks or reopens
 *
 * ── The client's list of 11 October 2026 ─────────────────────────────
 *
 *   7.0   7.6 shows the e-certificate and downloads it as a PDF
 *   9.0   one or more discussion topics
 *   10.0  10.3 searches the contact person among the registered users;
 *         10.5 adds registered users to the roster (read from D1); 10.11
 *         views a held session's attendees, so 10.11–10.20 became
 *         10.12–10.21
 *   11.0  11.3 deactivates or activates
 *   11.0  (13 October 2026) 11.2 blocks or unblocks a customer; edit is
 *         11.3, deactivate 11.4, add an accountant 11.5, deleted 11.6
 *
 * Everything balances against level 1 except the password reset on 2.0,
 * which level 1 leaves off on purpose.
 *
 * Every store id below is the D-number from model.ts. Every flow that
 * crosses the process boundary — to an entity or a store — must also
 * appear on that process's level-1 box, or the two levels disagree.
 * check() in render2.ts enforces exactly that.
 */

import type { Flow } from "./model";

/** A flow from one sub-process to another inside the same parent. */
export type Internal = {
  /** Sub-process number, e.g. "1.2". */
  to: string;
  label: string;
};

export type Sub = {
  num: string;
  name: string;
  /** Flows to entities, drawn on the left. */
  left?: Flow[];
  /** Flows to stores, drawn on the right. */
  right?: Flow[];
  /** Flows to other sub-processes of the same parent. */
  down?: Internal[];
};

export type Level2 = {
  /** Parent process number in model.ts, e.g. "1.0". */
  parent: string;
  /**
   * Set when a process is drawn as more than one figure, so each figure
   * has its own name, file and walkthrough. None is, since 7 October.
   */
  key?: string;
  /** Figure caption, matching the paper's numbering style. */
  title: string;
  subs: Sub[];
  /** Set when the process is left undecomposed. Explains why. */
  primitive?: string;
  /** Shown under the figure in the review page. */
  note?: string;
};

/** A figure's name: its parent's number, or its key when the parent has more than one. */
export const figureId = (d: Level2): string => d.key ?? d.parent;

/** The SVG a figure is drawn to. */
export const figureFile = (d: Level2): string =>
  `dfd-level2-${figureId(d).replace(/\./g, "-")}.svg`;

const ALL_ROLES = ["customer", "admin", "accountant"] as const;
const each = (dir: "in" | "out", label: string): Flow[] =>
  ALL_ROLES.map((r) => ({ with: r, dir, label }));

export const LEVEL2: Level2[] = [
  /* ── 1.0 ───────────────────────────────────────────────────────── */
  {
    parent: "1.0",
    title: "Register Process",
    note:
      "The customer's two steps from MP-01 Register. The details are first " +
      "and last name, email, country or region, company (optional), and the " +
      "password twice. Checking them against the accounts already on file " +
      "and sending the confirmation email happen inside 1.1; the account is " +
      "written to User Records in 1.2, once the customer has confirmed the " +
      "address is theirs.",
    subs: [
      {
        num: "1.1",
        name: "ENTER REGISTRATION DETAILS",
        left: [
          { with: "customer", dir: "in", label: "Registration Details" },
          { with: "customer", dir: "out", label: "Account Confirmation" },
        ],
        right: [{ with: "D1", dir: "in", label: "Stored User Records" }],
        down: [{ to: "1.2", label: "Pending Account Details" }],
      },
      {
        num: "1.2",
        name: "CONFIRM EMAIL ADDRESS",
        right: [{ with: "D1", dir: "out", label: "New Account Data" }],
      },
    ],
  },

  /* ── 2.0 ───────────────────────────────────────────────────────── */
  {
    parent: "2.0",
    title: "Log In Process",
    note:
      "The user's four steps from MP-02 Login — the customer, the consultant and " +
      "the accountant all sign in through the same page. Checking the " +
      "password, refusing a deactivated account and opening the page the " +
      "role allows happen inside 2.1. The password reset (2.2–2.4) is drawn " +
      "here only: level 1 leaves the reset path off on purpose, so those " +
      "arrows are the one place the two levels do not balance.",
    subs: [
      {
        num: "2.1",
        name: "ENTER LOGIN CREDENTIALS",
        left: [...each("in", "Login Credentials"), ...each("out", "Account Confirmation")],
        right: [{ with: "D1", dir: "in", label: "Stored User Records" }],
      },
      {
        num: "2.2",
        name: "REQUEST PASSWORD RESET",
        left: [...each("in", "Reset Request"), ...each("out", "Password Reset Link")],
        right: [{ with: "D1", dir: "in", label: "Stored User Records" }],
        down: [{ to: "2.3", label: "Issued Reset Link" }],
      },
      {
        num: "2.3",
        name: "OPEN PASSWORD RESET LINK",
        left: each("in", "Password Reset Link"),
        down: [{ to: "2.4", label: "Verified Reset Request" }],
      },
      {
        num: "2.4",
        name: "SET NEW PASSWORD",
        left: each("in", "New Password"),
        right: [{ with: "D1", dir: "out", label: "Updated Password" }],
      },
    ],
  },

  /* ── 3.0 ───────────────────────────────────────────────────────── */
  {
    parent: "3.0",
    title: "View Services Content Process",
    note:
      "The customer's three steps from MP-03 View Services Content. Loading " +
      "the published content happens inside 3.1 and 3.2.",
    subs: [
      {
        num: "3.1",
        name: "BROWSE SERVICES CONTENT",
        left: [
          { with: "customer", dir: "in", label: "Page Request" },
          { with: "customer", dir: "out", label: "Content List" },
        ],
        right: [{ with: "D2", dir: "in", label: "Published Content" }],
      },
      {
        num: "3.2",
        name: "VIEW CONTENT DETAILS",
        left: [
          { with: "customer", dir: "in", label: "Page Request" },
          { with: "customer", dir: "out", label: "Content List" },
        ],
        right: [{ with: "D2", dir: "in", label: "Published Content" }],
      },
      {
        num: "3.3",
        name: "SUBSCRIBE TO UPDATES",
        left: [{ with: "customer", dir: "in", label: "Subscription Data" }],
        right: [{ with: "D2", dir: "out", label: "Subscriber Details" }],
      },
    ],
  },

  /* ── 4.0 ───────────────────────────────────────────────────────── */
  {
    parent: "4.0",
    title: "Submit Feedback Process",
    primitive:
      "The customer does one thing here, Submit Feedback. Saving it and " +
      "showing it under the post are the system's work inside that one " +
      "step, so a level 2 would be a single bubble restating the level-1 " +
      "box.",
    subs: [],
  },

  /* ── 5.0 ───────────────────────────────────────────────────────── */
  {
    parent: "5.0",
    title: "Utilize AI Assistance and Send Inquiry Process",
    note:
      "The customer's three steps from MP-04. Reading the question, " +
      "searching the published content and answering are the assistant's " +
      "work inside 5.1; recording the inquiry is the system's work inside 5.3.",
    subs: [
      {
        num: "5.1",
        name: "ASK AI ASSISTANCE",
        left: [
          { with: "customer", dir: "in", label: "Chatbot Inquiry" },
          { with: "customer", dir: "out", label: "Chatbot Recommendation" },
        ],
        right: [{ with: "D2", dir: "in", label: "Published Content" }],
        down: [{ to: "5.2", label: "Unanswered Inquiry" }],
      },
      {
        num: "5.2",
        name: "FILL IN INQUIRY FORM",
        left: [{ with: "customer", dir: "in", label: "Inquiry Message" }],
        down: [{ to: "5.3", label: "Inquiry Form Details" }],
      },
      {
        num: "5.3",
        name: "SEND INQUIRY TO CONSULTANT",
        left: [{ with: "customer", dir: "out", label: "Inquiry Confirmation" }],
        right: [{ with: "D3", dir: "out", label: "Inquiry Details" }],
      },
    ],
  },

  /* ── 6.0 ───────────────────────────────────────────────────────── */
  {
    parent: "6.0",
    title: "Register Event Process",
    note:
      "The customer's three steps from MP-05 Register Event. Validating the " +
      "registration, saving the registrant and sending the confirmation " +
      "happen inside 6.3. The consultant's two steps — viewing the registrants " +
      "and sending the meeting link — are 12.3 and 12.4.",
    subs: [
      {
        num: "6.1",
        name: "VIEW EVENTS",
        right: [{ with: "D4", dir: "in", label: "Event Details" }],
        down: [{ to: "6.2", label: "Event List" }],
      },
      {
        num: "6.2",
        name: "SELECT EVENT",
        down: [{ to: "6.3", label: "Selected Event" }],
      },
      {
        num: "6.3",
        name: "SUBMIT EVENT REGISTRATION",
        left: [
          { with: "customer", dir: "in", label: "Event Registration" },
          { with: "customer", dir: "out", label: "Registration Confirmation" },
        ],
        right: [{ with: "D4", dir: "out", label: "Event Registrant Details" }],
      },
    ],
  },

  /* ── 7.0 ───────────────────────────────────────────────────────── */
  {
    parent: "7.0",
    title: "Enroll Course Process",
    note:
      "The customer's steps from MP-06 Enroll Course, in the Learning Hub " +
      "of My profile. 7.1 lists only the courses connected to an active " +
      "project the customer is on — their company's roster, read from " +
      "Project Records. An asynchronous course opens at once; a synchronous " +
      "one (the team's paper, 13 October 2026) opens with the code the " +
      "consultant gives out at that day's session (7.3), which is checked " +
      "against Project Records and saved there as the attendee's check-in. Starting a course " +
      "saves the enrollee (7.4); ticking a lesson done saves it and works out " +
      "the percentage the consultant reads in the team roster (7.5); a finished " +
      "course gives an e-certificate (7.6), shown and downloaded as a PDF. " +
      "Nothing is paid: courses are not sold.",
    subs: [
      {
        num: "7.1",
        name: "VIEW LEARNING HUB",
        right: [
          { with: "D7", dir: "in", label: "Course Access List" },
          { with: "D4", dir: "in", label: "Course Details" },
        ],
        down: [{ to: "7.2", label: "Shared Course List" }],
      },
      {
        num: "7.2",
        name: "SELECT COURSE",
        left: [{ with: "customer", dir: "in", label: "Course Selection" }],
        down: [
          { to: "7.3", label: "Synchronous Course" },
          { to: "7.4", label: "Asynchronous Course" },
        ],
      },
      {
        num: "7.3",
        name: "ENTER SESSION CODE",
        left: [{ with: "customer", dir: "in", label: "Session Code" }],
        right: [
          { with: "D7", dir: "in", label: "Held Session Codes" },
          { with: "D7", dir: "out", label: "Session Check-In" },
        ],
        down: [{ to: "7.4", label: "Unlocked Course" }],
      },
      {
        num: "7.4",
        name: "START COURSE",
        left: [{ with: "customer", dir: "out", label: "Course Access" }],
        right: [{ with: "D4", dir: "out", label: "Enrollee Details" }],
        down: [{ to: "7.5", label: "Opened Course" }],
      },
      {
        num: "7.5",
        name: "MARK LESSON DONE",
        left: [
          { with: "customer", dir: "in", label: "Completed Lesson" },
          { with: "customer", dir: "out", label: "Course Progress" },
        ],
        right: [{ with: "D4", dir: "out", label: "Lesson Progress" }],
        down: [{ to: "7.6", label: "Finished Course" }],
      },
      {
        num: "7.6",
        name: "VIEW AND DOWNLOAD E-CERTIFICATE",
        left: [{ with: "customer", dir: "out", label: "E-Certificate" }],
      },
    ],
  },

  /* ── 8.0 ───────────────────────────────────────────────────────── */
  {
    parent: "8.0",
    title: "Send Invoice Payment Process",
    note:
      "The customer's two steps from MP-07 Send Invoice Payment — the " +
      "invoice alone since the team's paper of 13 October 2026. 8.1 opens " +
      "an invoice issued on their project, with the balance still due; if " +
      "the customer pays it online, the payment, with its GCash or Maya " +
      "reference number, is recorded inside 8.2 for the accountant to see " +
      "in 15.4.",
    subs: [
      {
        num: "8.1",
        name: "VIEW ISSUED INVOICE",
        left: [{ with: "customer", dir: "out", label: "Invoice Details" }],
        right: [{ with: "D8", dir: "in", label: "Issued Invoice" }],
        down: [{ to: "8.2", label: "Invoice Balance" }],
      },
      {
        num: "8.2",
        name: "PAY ONLINE",
        left: [
          { with: "customer", dir: "in", label: "Payment Details" },
          { with: "customer", dir: "out", label: "Payment Confirmation" },
        ],
        right: [{ with: "D5", dir: "out", label: "Customer Payment" }],
      },
    ],
  },

  /* ── 9.0 ───────────────────────────────────────────────────────── */
  {
    parent: "9.0",
    title: "Book an Appointment Process",
    note:
      "The customer's steps from MP-08 Book an Appointment. Since 9 October " +
      "2026 the request says what it's about — a topic from the list (9.3), " +
      "or Others and a description (9.4) — and a rejected request can be " +
      "booked again with its saved details, back at the calendar (9.7).",
    subs: [
      {
        num: "9.1",
        name: "CHECK AVAILABILITY",
        right: [{ with: "D6", dir: "in", label: "Available Slots" }],
        down: [{ to: "9.2", label: "Available Slots" }],
      },
      {
        num: "9.2",
        name: "SELECT DATE AND TIME",
        left: [{ with: "customer", dir: "in", label: "Preferred Slot" }],
        down: [{ to: "9.3", label: "Chosen Date and Time" }],
      },
      {
        num: "9.3",
        name: "SELECT DISCUSSION TOPIC",
        left: [{ with: "customer", dir: "in", label: "Discussion Topics" }],
        down: [{ to: "9.4", label: "Chosen Topic" }],
      },
      {
        num: "9.4",
        name: "DESCRIBE REASON FOR BOOKING",
        left: [{ with: "customer", dir: "in", label: "Booking Description" }],
        down: [{ to: "9.5", label: "Topic and Description" }],
      },
      {
        num: "9.5",
        name: "SUBMIT BOOKING REQUEST",
        right: [{ with: "D6", dir: "out", label: "Appointment Details" }],
      },
      {
        num: "9.6",
        name: "VIEW APPOINTMENT STATUS",
        left: [{ with: "customer", dir: "out", label: "Current Status" }],
        right: [{ with: "D6", dir: "in", label: "Current Status" }],
        down: [{ to: "9.7", label: "Rejected Request" }],
      },
      {
        num: "9.7",
        name: "BOOK AGAIN WITH SAVED DETAILS",
        left: [
          { with: "customer", dir: "in", label: "Rebook Request" },
          { with: "customer", dir: "out", label: "Prefilled Booking Form" },
        ],
        right: [{ with: "D6", dir: "in", label: "Saved Booking Details" }],
      },
    ],
  },

  /* ── 10.0 ──────────────────────────────────────────────────────── */
  {
    parent: "10.0",
    title: "Manage Project Progress Process",
    note:
      "The consultant's steps from MP-09 Manage Project Progress, then the " +
      "customer's, numbered in the order they happen. Since 9 October 2026 " +
      "the contract comes first (10.1): what it can't tell is encoded by " +
      "hand (10.2), and the customer is picked from the registered users " +
      "(10.3) — since 11 October the contact person is searched there and " +
      "their registered email filled in; the roster takes registered users " +
      "only (10.5). Each session gets its schedule (10.8). Since 10 October a " +
      "held session issues the course code its attendees type (10.10) — " +
      "whoever typed it is listed as its attendees (10.11) — and " +
      "its minutes are written up (10.13) with the AI's summary and " +
      "recommendations and shared with the customer. One that didn't push " +
      "through is rescheduled (10.14), its no-show reasons ticked (10.15), " +
      "and a formal report drafted from them (10.16) — the AI writes it, the " +
      "admin edits it — then shared (10.17). Reading the contract happens " +
      "inside 10.1 and updating the progress inside 10.9. The contract still " +
      "reaches the accountant from 10.1.",
    subs: [
      {
        num: "10.1",
        name: "ATTACH PROJECT CONTRACT",
        left: [
          { with: "admin", dir: "in", label: "Attached Project Document" },
          { with: "accountant", dir: "out", label: "Shared Project Document" },
        ],
        right: [{ with: "D7", dir: "out", label: "Document Details" }],
        down: [{ to: "10.2", label: "Contract Details" }],
      },
      {
        num: "10.2",
        name: "ENCODE PROJECT DETAILS",
        left: [{ with: "admin", dir: "in", label: "Encoded Project Details" }],
        down: [{ to: "10.3", label: "Project Details" }],
      },
      {
        num: "10.3",
        name: "SEARCH CONTACT PERSON IN REGISTERED USERS",
        left: [{ with: "admin", dir: "in", label: "Selected Customer" }],
        right: [{ with: "D1", dir: "in", label: "Registered Customer List" }],
        down: [{ to: "10.4", label: "Selected Customer" }],
      },
      {
        num: "10.4",
        name: "ADD NEW PROJECT",
        left: [{ with: "admin", dir: "in", label: "New Project Lead" }],
        right: [{ with: "D7", dir: "out", label: "Project Details" }],
      },
      {
        num: "10.5",
        name: "ADD REGISTERED EMPLOYEES TO TEAM ROSTER",
        left: [{ with: "admin", dir: "in", label: "Roster Member Details" }],
        right: [
          { with: "D1", dir: "in", label: "Registered Customer List" },
          { with: "D7", dir: "out", label: "Roster Details" },
        ],
      },
      {
        num: "10.6",
        name: "CONNECT COURSE TO PROJECT",
        left: [{ with: "admin", dir: "in", label: "Connected Course Selection" }],
        right: [{ with: "D7", dir: "out", label: "Connected Course Details" }],
      },
      {
        num: "10.7",
        name: "SET MEETING PLAN",
        left: [{ with: "admin", dir: "in", label: "Meeting Plan Details" }],
        right: [{ with: "D7", dir: "out", label: "Meeting Plan Records" }],
      },
      {
        num: "10.8",
        name: "SET SESSION SCHEDULE",
        left: [{ with: "admin", dir: "in", label: "Meeting Plan Details" }],
        right: [{ with: "D7", dir: "out", label: "Meeting Plan Records" }],
      },
      {
        num: "10.9",
        name: "RECORD MEETING ATTENDANCE",
        left: [{ with: "admin", dir: "in", label: "Attendance Record" }],
        right: [
          { with: "D7", dir: "out", label: "Attendance Details" },
          { with: "D7", dir: "out", label: "Updated Project Status" },
        ],
        down: [
          { to: "10.10", label: "Held Session" },
          { to: "10.14", label: "Session Not Held" },
        ],
      },
      {
        // Since the team's paper of 13 October 2026 the consultant picks
        // which connected synchronous course the session's code opens.
        num: "10.10",
        name: "SET SESSION COURSE AND ISSUE CODE",
        left: [
          { with: "admin", dir: "in", label: "Connected Course Selection" },
          { with: "admin", dir: "out", label: "Course Code" },
        ],
        right: [{ with: "D7", dir: "out", label: "Course Code Details" }],
        down: [{ to: "10.11", label: "Issued Code" }],
      },
      {
        num: "10.11",
        name: "VIEW SESSION ATTENDEES",
        left: [{ with: "admin", dir: "out", label: "Session Attendee List" }],
        right: [{ with: "D7", dir: "in", label: "Session Check-Ins" }],
      },
      {
        num: "10.12",
        name: "SHARE PROJECT DOCUMENT",
        left: [{ with: "admin", dir: "in", label: "Attached Project Document" }],
        right: [{ with: "D7", dir: "out", label: "Document Details" }],
      },
      {
        num: "10.13",
        name: "RECORD SESSION MINUTES",
        left: [
          { with: "admin", dir: "in", label: "Session Minutes" },
          { with: "customer", dir: "out", label: "Shared Minutes and Report" },
        ],
        right: [{ with: "D7", dir: "out", label: "Session Minutes Records" }],
      },
      {
        num: "10.14",
        name: "RESCHEDULE SESSION",
        left: [{ with: "admin", dir: "in", label: "Meeting Plan Details" }],
        right: [{ with: "D7", dir: "out", label: "Meeting Plan Records" }],
        down: [{ to: "10.15", label: "Rescheduled Session" }],
      },
      {
        num: "10.15",
        name: "SELECT NO-SHOW REASONS",
        left: [{ with: "admin", dir: "in", label: "No-Show Reasons" }],
        right: [{ with: "D7", dir: "out", label: "Attendance Details" }],
        down: [{ to: "10.16", label: "No-Show Reasons" }],
      },
      {
        num: "10.16",
        name: "DRAFT NO-SHOW REPORT",
        left: [
          { with: "admin", dir: "out", label: "Drafted No-Show Report" },
          { with: "admin", dir: "in", label: "Edited No-Show Report" },
        ],
        down: [{ to: "10.17", label: "No-Show Report" }],
      },
      {
        num: "10.17",
        name: "SHARE NO-SHOW REPORT",
        left: [{ with: "customer", dir: "out", label: "Shared Minutes and Report" }],
        right: [{ with: "D7", dir: "out", label: "Session Minutes Records" }],
      },
      {
        num: "10.18",
        name: "VIEW TEAM COURSE PROGRESS",
        left: [{ with: "admin", dir: "out", label: "Team Course Progress" }],
        right: [
          { with: "D7", dir: "in", label: "Stored Project Records" },
          { with: "D4", dir: "in", label: "Enrollee Progress" },
        ],
      },
      {
        num: "10.19",
        name: "VIEW PROJECT LIST",
        left: [{ with: "customer", dir: "out", label: "Project Progress" }],
        right: [{ with: "D7", dir: "in", label: "Stored Project Records" }],
        down: [{ to: "10.20", label: "Project List" }],
      },
      {
        num: "10.20",
        name: "VIEW PROJECT DOCUMENT",
        left: [
          { with: "customer", dir: "in", label: "Selected Project" },
          { with: "customer", dir: "out", label: "Document List" },
        ],
        right: [{ with: "D7", dir: "in", label: "Stored Project Records" }],
      },
      {
        num: "10.21",
        name: "VIEW ISSUED INVOICE",
        left: [{ with: "customer", dir: "out", label: "Issued Invoice" }],
        right: [{ with: "D8", dir: "in", label: "Invoice Details" }],
      },
    ],
  },

  /* ── 11.0 ──────────────────────────────────────────────────────── */
  {
    parent: "11.0",
    title: "Manage User Account Process",
    note:
      "The consultant's six steps from MP-11 Manage User Account, opened from " +
      "the consultant's profile menu. Customers and staff are listed apart in " +
      "11.1. A customer account is force-blocked or unblocked from its row, " +
      "after a confirmation (11.2, the team's paper of 13 October 2026): a " +
      "blocked customer can't sign in until unblocked. Editing a staff " +
      "account (11.3) changes the name, email and company, never the role; " +
      "Deactivate or Activate sits at the foot of the same form (11.4), never " +
      "for the consultant's own account. Refusing or restoring the sign-in " +
      "happens inside 11.2 and 11.4, and an account switched back on signs in " +
      "as before. Adding an account (11.5) makes an accountant: it checks the " +
      "details and that the email is free, and sets a temporary password the " +
      "person changes in Manage Profile. A customer who deletes their account " +
      "(17.5) rings the bell and is listed in 11.6.",
    subs: [
      {
        num: "11.1",
        name: "VIEW CUSTOMER AND STAFF ACCOUNTS",
        left: [{ with: "admin", dir: "out", label: "User Account List" }],
        right: [{ with: "D1", dir: "in", label: "User Records" }],
        down: [
          { to: "11.2", label: "Selected Customer Account" },
          { to: "11.3", label: "Selected Staff Account" },
        ],
      },
      {
        num: "11.2",
        name: "BLOCK OR UNBLOCK CUSTOMER ACCOUNT",
        left: [{ with: "admin", dir: "in", label: "Block or Unblock Request" }],
        right: [{ with: "D1", dir: "out", label: "Updated Account Status" }],
      },
      {
        num: "11.3",
        name: "EDIT ACCOUNT DETAILS",
        left: [{ with: "admin", dir: "in", label: "Account Update" }],
        right: [{ with: "D1", dir: "out", label: "Updated User Records" }],
        down: [{ to: "11.4", label: "Staff Account" }],
      },
      {
        num: "11.4",
        name: "DEACTIVATE OR ACTIVATE STAFF ACCOUNT",
        left: [
          { with: "admin", dir: "in", label: "Deactivation Request" },
          { with: "admin", dir: "in", label: "Activation Request" },
        ],
        right: [{ with: "D1", dir: "out", label: "Updated Account Status" }],
      },
      {
        num: "11.5",
        name: "ENTER ACCOUNTANT DETAILS",
        left: [{ with: "admin", dir: "in", label: "New Accountant Details" }],
        right: [
          { with: "D1", dir: "in", label: "User Records" },
          { with: "D1", dir: "out", label: "New User Account" },
        ],
      },
      {
        num: "11.6",
        name: "VIEW DELETED ACCOUNTS",
        left: [
          { with: "admin", dir: "out", label: "Account Deletion Notice" },
          { with: "admin", dir: "out", label: "Deleted Account List" },
        ],
        right: [{ with: "D1", dir: "in", label: "User Records" }],
      },
    ],
  },

  /* ── 12.0 ──────────────────────────────────────────────────────── */
  {
    parent: "12.0",
    title: "Manage Services Content Process",
    note:
      "The consultant's steps from MP-10 Manage Services Content, plus the two " +
      "from Register Event that finish a registration: viewing the " +
      "registrants (12.3) and sending them the meeting link (12.4). " +
      "Publishing, tagging a post new and saving a draft happen inside 12.5. " +
      "12.7 is the course page's Grant access to companies (3 October): it " +
      "writes the same course-to-project link as 10.9.",
    subs: [
      {
        num: "12.1",
        name: "VIEW COURSE ENROLLEE",
        left: [{ with: "admin", dir: "out", label: "Enrollee List" }],
        right: [{ with: "D4", dir: "in", label: "Enrollee Details" }],
      },
      {
        num: "12.2",
        name: "VIEW SUBSCRIBER AND FEEDBACK",
        left: [{ with: "admin", dir: "out", label: "Subscriber/Feedback List" }],
        right: [{ with: "D2", dir: "in", label: "Subscriber/Feedback Details" }],
      },
      {
        num: "12.3",
        name: "VIEW EVENT REGISTRANT",
        left: [{ with: "admin", dir: "out", label: "Registrant List" }],
        right: [{ with: "D4", dir: "in", label: "Registrant Details" }],
        down: [{ to: "12.4", label: "Registrant List" }],
      },
      {
        num: "12.4",
        name: "SEND MEETING LINK BY EMAIL",
        left: [
          { with: "admin", dir: "in", label: "Meeting Link Details" },
          { with: "customer", dir: "out", label: "Meeting Link" },
        ],
      },
      {
        num: "12.5",
        name: "COMPOSE NEWSLETTER, EVENT, OR COURSE",
        left: [{ with: "admin", dir: "in", label: "New Content Details" }],
        right: [{ with: "D2", dir: "out", label: "Content Details" }],
      },
      {
        num: "12.6",
        name: "EDIT OR DELETE EVENT",
        left: [{ with: "admin", dir: "in", label: "Selected Content" }],
        right: [{ with: "D2", dir: "out", label: "Updated Content Details" }],
      },
      {
        num: "12.7",
        name: "GRANT COURSE ACCESS TO COMPANIES",
        left: [{ with: "admin", dir: "in", label: "Course Access Grant" }],
        right: [
          { with: "D7", dir: "in", label: "Active Project List" },
          { with: "D7", dir: "out", label: "Connected Course Details" },
        ],
      },
    ],
  },

  /* ── 13.0 ──────────────────────────────────────────────────────── */
  {
    parent: "13.0",
    title: "Manage Inquiry Process",
    note:
      "The consultant's two steps from MP-04. The email response goes out inside " +
      "13.2, and that is also where the inquiry is closed.",
    subs: [
      {
        num: "13.1",
        name: "VIEW INQUIRY",
        left: [{ with: "admin", dir: "out", label: "Inquiry List" }],
        right: [{ with: "D3", dir: "in", label: "Inquiry Details" }],
        down: [{ to: "13.2", label: "Selected Inquiry" }],
      },
      {
        num: "13.2",
        name: "SEND INQUIRY RESPONSE",
        left: [
          { with: "admin", dir: "in", label: "Addressed Inquiry" },
          { with: "customer", dir: "out", label: "Inquiry Response" },
        ],
        right: [{ with: "D3", dir: "out", label: "Inquiry Response" }],
      },
    ],
  },

  /* ── 14.0 ──────────────────────────────────────────────────────── */
  {
    parent: "14.0",
    title: "Manage Appointment Process",
    note:
      "The consultant's steps from MP-15 Manage Appointment (part of MP-08 until 15 October 2026). Since 9 October " +
      "2026 the consultant opens a date and sees everything on it (14.1), and " +
      "picking a time (14.3) disables the other choices and Reject. Sending " +
      "the decision by email happens inside 14.4 and 14.6. A request whose " +
      "times have all passed is expired and can't be answered. Since 10 " +
      "October the rejection reason is picked from a list (14.6), and Block " +
      "Schedule on the opened date (14.7) blocks the whole day or certain " +
      "slots; a blocked slot or day reopens on a click, and a time someone " +
      "has asked for can't be blocked.",
    subs: [
      {
        num: "14.1",
        name: "VIEW BOOKINGS FOR SELECTED DATE",
        left: [
          { with: "admin", dir: "in", label: "Selected Date" },
          { with: "admin", dir: "out", label: "Appointment List" },
        ],
        right: [{ with: "D6", dir: "in", label: "Appointment Details" }],
        down: [
          { to: "14.2", label: "Request to Approve" },
          { to: "14.5", label: "Request to Reject" },
        ],
      },
      {
        num: "14.2",
        name: "MARK REQUEST APPROVED",
        left: [{ with: "admin", dir: "in", label: "Approval Decision" }],
        right: [{ with: "D6", dir: "out", label: "Updated Appointment Details" }],
        down: [{ to: "14.3", label: "Approved Request" }],
      },
      {
        num: "14.3",
        name: "PICK PREFERRED TIME",
        left: [{ with: "admin", dir: "in", label: "Chosen Time" }],
        down: [{ to: "14.4", label: "Chosen Time" }],
      },
      {
        num: "14.4",
        name: "SCHEDULE VIRTUAL MEETING",
        left: [
          { with: "admin", dir: "in", label: "Meeting Link Details" },
          { with: "customer", dir: "out", label: "Booking Decision" },
          { with: "customer", dir: "out", label: "Meeting Link" },
        ],
        right: [{ with: "D6", dir: "out", label: "Updated Appointment Details" }],
      },
      {
        num: "14.5",
        name: "MARK REQUEST REJECTED",
        left: [{ with: "admin", dir: "in", label: "Approval Decision" }],
        right: [{ with: "D6", dir: "out", label: "Updated Appointment Details" }],
        down: [{ to: "14.6", label: "Rejected Request" }],
      },
      {
        num: "14.6",
        name: "SELECT REJECTION REASON",
        left: [
          { with: "admin", dir: "in", label: "Rejection Reason" },
          { with: "customer", dir: "out", label: "Booking Decision" },
        ],
        right: [{ with: "D6", dir: "out", label: "Updated Appointment Details" }],
      },
      {
        num: "14.7",
        name: "BLOCK SCHEDULE",
        left: [
          { with: "admin", dir: "in", label: "Blocked Schedule" },
          { with: "admin", dir: "in", label: "Reopened Schedule" },
        ],
        right: [{ with: "D6", dir: "out", label: "Updated Appointment Details" }],
      },
    ],
  },

  /* ── 15.0 ──────────────────────────────────────────────────────── */
  {
    parent: "15.0",
    title: "Manage Invoice and Payment Process",
    note:
      "The accountant's steps from MP-12 Manage Invoice and Payment. " +
      "Notifying the customer happens inside 15.3; the receipt, marking the " +
      "invoice paid and updating the balance inside 15.5 and 15.6. The " +
      "customer's two steps are 10.17 View Issued Invoice and 8.0 Send " +
      "Payment.",
    subs: [
      {
        num: "15.1",
        name: "ENCODE INVOICE",
        left: [{ with: "accountant", dir: "in", label: "Encoded Invoice" }],
        right: [{ with: "D8", dir: "out", label: "Invoice Details" }],
        down: [
          { to: "15.2", label: "Draft Invoice" },
          { to: "15.3", label: "Draft Invoice" },
        ],
      },
      {
        num: "15.2",
        name: "SET PAYMENT PLAN",
        left: [{ with: "accountant", dir: "in", label: "Installment Schedule" }],
        right: [{ with: "D8", dir: "out", label: "Invoice Details" }],
        down: [{ to: "15.3", label: "Installment Details" }],
      },
      {
        num: "15.3",
        name: "ISSUE INVOICE",
        right: [{ with: "D8", dir: "out", label: "Invoice Details" }],
      },
      {
        num: "15.4",
        name: "VIEW PAYMENT LIST",
        left: [{ with: "accountant", dir: "out", label: "Payment List" }],
        right: [{ with: "D5", dir: "in", label: "Submitted Payment" }],
        down: [
          { to: "15.5", label: "Online Payment" },
          { to: "15.6", label: "Cash Payment" },
        ],
      },
      {
        num: "15.5",
        name: "ENCODE ONLINE PAYMENT",
        right: [{ with: "D8", dir: "out", label: "Updated Invoice Balance" }],
      },
      {
        num: "15.6",
        name: "ENCODE CASH PAYMENT",
        right: [{ with: "D8", dir: "out", label: "Updated Invoice Balance" }],
      },
    ],
  },

  /* ── 16.0 ──────────────────────────────────────────────────────── */
  {
    parent: "16.0",
    title: "Generate Sales Report Process",
    note:
      "The accountant's two steps from MP-13 Generate Sales Report. " +
      "Compiling the data happens inside 16.1, which reads the payments and " +
      "the invoices they settle. The report is not written back: it is " +
      "produced and handed over.",
    subs: [
      {
        num: "16.1",
        name: "SELECT REPORT PERIOD",
        left: [{ with: "accountant", dir: "in", label: "Report Period" }],
        right: [
          { with: "D5", dir: "in", label: "Payment Records" },
          { with: "D8", dir: "in", label: "Invoice Details" },
        ],
        down: [{ to: "16.2", label: "Compiled Sales Report" }],
      },
      {
        num: "16.2",
        name: "PRINT SALES REPORT",
        left: [{ with: "accountant", dir: "out", label: "Sales Report" }],
      },
    ],
  },

  /* ── 17.0 ──────────────────────────────────────────────────────── */
  {
    parent: "17.0",
    title: "Manage Profile Process",
    note:
      "The user's steps from MP-14 Manage Profile, as the activity diagram " +
      "draws them (team, 15 October 2026); what the system does — showing " +
      "the details, checking the current password, saving, archiving and " +
      "telling the consultant — happens inside these steps. 17.1 is every " +
      "role opening Manage Profile. The customer's My Profile (17.2) shows " +
      "the summary and the project's progress, and its tabs track the rest: " +
      "bookings and their status (17.3), registered events (17.4), learning " +
      "courses and certificates (17.5), and the project with its invoices " +
      "(17.6). The customer adds their company in 17.7. Every role changes " +
      "its own password in 17.8. 17.9 is the customer deleting the account " +
      "after the confirmation pop-up.",
    subs: [
      {
        num: "17.1",
        name: "OPEN MANAGE PROFILE",
        left: [
          { with: "customer", dir: "out", label: "Profile Details" },
          { with: "admin", dir: "out", label: "Profile Details" },
          { with: "accountant", dir: "out", label: "Profile Details" },
        ],
        right: [{ with: "D1", dir: "in", label: "Stored User Records" }],
        down: [{ to: "17.2", label: "Customer Profile" }],
      },
      {
        num: "17.2",
        name: "VIEW MY PROFILE AND PROGRESS",
        left: [{ with: "customer", dir: "out", label: "Profile Summary and Project Progress" }],
        right: [{ with: "D7", dir: "in", label: "Project Progress Details" }],
      },
      {
        num: "17.3",
        name: "VIEW BOOKINGS AND APPOINTMENT STATUS",
        left: [{ with: "customer", dir: "out", label: "Bookings and Appointment Status" }],
        right: [{ with: "D6", dir: "in", label: "Appointment Details" }],
      },
      {
        num: "17.4",
        name: "VIEW REGISTERED EVENTS",
        left: [{ with: "customer", dir: "out", label: "Registered Events" }],
        right: [{ with: "D4", dir: "in", label: "Event Registration Details" }],
      },
      {
        num: "17.5",
        name: "VIEW LEARNING COURSES AND CERTIFICATES",
        left: [{ with: "customer", dir: "out", label: "Course Progress and Certificates" }],
        right: [{ with: "D4", dir: "in", label: "Enrollment Details" }],
      },
      {
        num: "17.6",
        name: "VIEW PROJECT PROGRESS AND INVOICES",
        left: [{ with: "customer", dir: "out", label: "Project Progress and Invoices" }],
        right: [
          { with: "D7", dir: "in", label: "Project Progress Details" },
          { with: "D8", dir: "in", label: "Invoice Details" },
        ],
      },
      {
        num: "17.7",
        name: "ADD COMPANY",
        left: [{ with: "customer", dir: "in", label: "Company Name" }],
        right: [{ with: "D1", dir: "out", label: "Updated Profile Details" }],
      },
      {
        num: "17.8",
        name: "ENTER CURRENT AND NEW PASSWORD",
        left: [
          { with: "customer", dir: "in", label: "Password Change" },
          { with: "admin", dir: "in", label: "Password Change" },
          { with: "accountant", dir: "in", label: "Password Change" },
        ],
        right: [
          { with: "D1", dir: "in", label: "Stored User Records" },
          { with: "D1", dir: "out", label: "Updated Password" },
        ],
      },
      {
        num: "17.9",
        name: "DELETE ACCOUNT",
        left: [{ with: "customer", dir: "in", label: "Deletion Confirmation" }],
        right: [{ with: "D1", dir: "out", label: "Deleted Account Details" }],
      },
    ],
  },
];
