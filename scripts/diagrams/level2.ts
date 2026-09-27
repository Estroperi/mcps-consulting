/**
 * Level 2, as data.
 *
 * One entry per level-1 process. A process that is already primitive
 * gets `subs: []` and a reason — a level-2 diagram with one bubble in it
 * says nothing the level-1 box did not already say, and a panel will ask
 * why it is there.
 *
 * ── The user-point-of-view revision (27 September) ───────────────────
 *
 * Every bubble is now a step the customer, the admin or the accountant
 * performs, named exactly as it is on the team's activity diagrams. What
 * the system does on the way — validating, saving, notifying, working out
 * a balance — happens inside the user's step it serves, so a sheet reads
 * as the user's side of the process. Steps that move no data ("Open the
 * Web System", "Manage Content") are not bubbles. Everything below still
 * balances against level 1 except the password reset on 1.0, which level
 * 1 leaves off on purpose.
 *
 * ── Register and Log In apart (revision 5, 27 September) ────────────
 *
 * The team asked for the two to be separate sheets, each the user's own
 * steps, following the new MP-01 Register and MP-02 Login activity
 * diagrams. Level 1 still has one box for both — 1.0 LOG IN, with
 * Register riding on it as an <<extend>> — so it is drawn as two level-2
 * figures of the same parent: Register (1.1–1.2) and Log In (1.3–1.6).
 * The numbering runs on across the two, because both decompose 1.0, and
 * balancing is checked over the pair: between them they carry every
 * flow on 1.0's box.
 *
 * ── What changed from the old level 2 (13 September) ─────────────────
 *
 * Sub-process names are kept from the old sheets wherever the step still
 * exists, so the two can be read side by side. What moved:
 *
 *   · Old 1.x REGISTER is gone as a diagram of its own. Register is an
 *     <<extend>> of Log In now, so it is 1.6 inside Log In's level 2.
 *   · Old 2.x LOGIN renumbers to 1.1–1.5, names unchanged.
 *   · Old 6.6 SEND PAYMENT is deleted from Enroll Course. Taking money
 *     is 7.0's job, and having it twice meant two places to change the
 *     day the payment rules move.
 *   · Email Service is gone as an entity but not as a mechanism. Old
 *     12.4 SEND MEETING LINK is back as 11.6 and old 14.3 SEND EMAIL is
 *     back as 12.3, both drawn with the arrow running to the Customer
 *     rather than to a service box: email is how the message travels,
 *     and the Customer is who receives it. Old 12.2 NOTIFY SUBSCRIBER
 *     stays gone — nothing in the backlog asks for it.
 *   · Old 17.1 VIEW CONTRACT, 17.5 ENCODE CASH AND ONLINE PAYMENT and
 *     17.7 VIEW INVOICE are gone from Manage Invoice. The accountant
 *     does not verify payments any more — 14.4 VIEW PAYMENT LIST is what
 *     is left of that, and the customer's copy of the invoice is read
 *     through 9.9, where the rest of the engagement already lives.
 *   · Old 10.x VIEW PROJECT LEAD and 15.x MANAGE PROJECT LEAD are one
 *     diagram now, 9.1–9.9. This is the sheet that changed most.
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
   * Set when a process is drawn as more than one figure — 1.0 is Register
   * and Log In — so each figure has its own name, file and walkthrough.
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

export const LEVEL2: Level2[] = [
  /* ── 1.0, Register ─────────────────────────────────────────────── */
  {
    parent: "1.0",
    key: "1.0-register",
    title: "Register Process",
    note:
      "The customer's two steps from MP-01 Register. Validating the " +
      "details against the accounts already on file, and sending the " +
      "confirmation email, happen inside 1.1; the account is written to " +
      "User Records in 1.2, once the customer has confirmed the address " +
      "is theirs. Opening the registration page moves no data, so it is " +
      "not a bubble.",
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

  /* ── 1.0, Log In ───────────────────────────────────────────────── */
  {
    parent: "1.0",
    key: "1.0-login",
    title: "Log In Process",
    note:
      "The user's four steps from MP-02 Login — the customer, the admin " +
      "and the accountant all sign in through the same page. Checking " +
      "the password and opening the console the role allows happen inside " +
      "1.3. The password reset (1.4–1.6) is drawn here only: level 1 leaves " +
      "the reset path off on purpose, so those arrows are the one place " +
      "the two levels do not balance.",
    subs: [
      {
        num: "1.3",
        name: "ENTER LOGIN CREDENTIALS",
        left: [
          { with: "customer", dir: "in", label: "Login Credentials" },
          { with: "admin", dir: "in", label: "Login Credentials" },
          { with: "accountant", dir: "in", label: "Login Credentials" },
          { with: "customer", dir: "out", label: "Account Confirmation" },
          { with: "admin", dir: "out", label: "Account Confirmation" },
          { with: "accountant", dir: "out", label: "Account Confirmation" },
        ],
        right: [{ with: "D1", dir: "in", label: "Stored User Records" }],
      },
      {
        num: "1.4",
        name: "REQUEST PASSWORD RESET",
        left: [
          { with: "customer", dir: "in", label: "Reset Request" },
          { with: "admin", dir: "in", label: "Reset Request" },
          { with: "accountant", dir: "in", label: "Reset Request" },
          { with: "customer", dir: "out", label: "Verification Code" },
          { with: "admin", dir: "out", label: "Verification Code" },
          { with: "accountant", dir: "out", label: "Verification Code" },
        ],
        right: [{ with: "D1", dir: "in", label: "Stored User Records" }],
        down: [{ to: "1.5", label: "Issued Verification Code" }],
      },
      {
        num: "1.5",
        name: "ENTER VERIFICATION CODE",
        left: [
          { with: "customer", dir: "in", label: "Verification Code" },
          { with: "admin", dir: "in", label: "Verification Code" },
          { with: "accountant", dir: "in", label: "Verification Code" },
        ],
        down: [{ to: "1.6", label: "Verified Reset Request" }],
      },
      {
        num: "1.6",
        name: "SET NEW PASSWORD",
        left: [
          { with: "customer", dir: "in", label: "New Password" },
          { with: "admin", dir: "in", label: "New Password" },
          { with: "accountant", dir: "in", label: "New Password" },
        ],
        right: [{ with: "D1", dir: "out", label: "Updated Password" }],
      },
    ],
  },

  /* ── 2.0 ───────────────────────────────────────────────────────── */
  {
    parent: "2.0",
    title: "View Services Content Process",
    note:
      "The customer's three steps from View Services Content, already the " +
      "shape this sheet had. Loading the published content happens inside " +
      "2.1 and 2.2.",
    subs: [
      {
        num: "2.1",
        name: "BROWSE SERVICES CONTENT",
        left: [
          { with: "customer", dir: "in", label: "Page Request" },
          { with: "customer", dir: "out", label: "Content List" },
        ],
        right: [{ with: "D2", dir: "in", label: "Published Content" }],
      },
      {
        num: "2.2",
        name: "VIEW CONTENT DETAILS",
        left: [
          { with: "customer", dir: "in", label: "Page Request" },
          { with: "customer", dir: "out", label: "Content List" },
        ],
        right: [{ with: "D2", dir: "in", label: "Published Content" }],
      },
      {
        num: "2.3",
        name: "SUBSCRIBE TO UPDATES",
        left: [{ with: "customer", dir: "in", label: "Subscription Data" }],
        right: [{ with: "D2", dir: "out", label: "Subscriber Details" }],
      },
    ],
  },

  /* ── 3.0 ───────────────────────────────────────────────────────── */
  {
    parent: "3.0",
    title: "Submit Feedback Process",
    primitive:
      "The customer does one thing here, Submit Feedback. Saving it and " +
      "showing it under the post are the system's work inside that one " +
      "step, so a level 2 would be a single bubble restating the level-1 " +
      "box.",
    subs: [],
  },

  /* ── 4.0 ───────────────────────────────────────────────────────── */
  {
    parent: "4.0",
    title: "Utilize AI Assistance and Send Inquiry Process",
    note:
      "The customer's three steps. Reading the question, searching the " +
      "published content and answering are the assistant's work inside " +
      "4.1; recording the inquiry is the system's work inside 4.3.",
    subs: [
      {
        num: "4.1",
        name: "ASK AI ASSISTANCE",
        left: [
          { with: "customer", dir: "in", label: "Chatbot Inquiry" },
          { with: "customer", dir: "out", label: "Chatbot Recommendation" },
        ],
        right: [{ with: "D2", dir: "in", label: "Published Content" }],
        down: [{ to: "4.2", label: "Unanswered Inquiry" }],
      },
      {
        num: "4.2",
        name: "FILL IN INQUIRY FORM",
        left: [{ with: "customer", dir: "in", label: "Inquiry Message" }],
        down: [{ to: "4.3", label: "Inquiry Form Details" }],
      },
      {
        num: "4.3",
        name: "SEND INQUIRY TO ADMIN",
        left: [{ with: "customer", dir: "out", label: "Inquiry Confirmation" }],
        right: [{ with: "D3", dir: "out", label: "Inquiry Details" }],
      },
    ],
  },

  /* ── 5.0 ───────────────────────────────────────────────────────── */
  {
    parent: "5.0",
    title: "Register Event Process",
    note:
      "The customer's three steps from Register Event. Validating the " +
      "registration, saving the registrant and sending the confirmation " +
      "happen inside 5.3. The admin's two steps — viewing the registrants " +
      "and sending the meeting link — are 11.3 and 11.4.",
    subs: [
      {
        num: "5.1",
        name: "VIEW EVENTS",
        right: [{ with: "D4", dir: "in", label: "Event Details" }],
        down: [{ to: "5.2", label: "Event List" }],
      },
      {
        num: "5.2",
        name: "SELECT EVENT",
        down: [{ to: "5.3", label: "Selected Event" }],
      },
      {
        num: "5.3",
        name: "SUBMIT EVENT REGISTRATION",
        left: [
          { with: "customer", dir: "in", label: "Event Registration" },
          { with: "customer", dir: "out", label: "Registration Confirmation" },
        ],
        right: [{ with: "D4", dir: "out", label: "Event Registrant Details" }],
      },
    ],
  },

  /* ── 6.0 ───────────────────────────────────────────────────────── */
  {
    parent: "6.0",
    title: "Enroll Course Process",
    note:
      "The customer's five steps from Enroll Course. Granting access and " +
      "saving the enrollee happen inside 6.4 and 6.5. Checking the amount " +
      "and paying are 7.0's.",
    subs: [
      {
        num: "6.1",
        name: "VIEW COURSE",
        right: [{ with: "D4", dir: "in", label: "Course Details" }],
        down: [{ to: "6.2", label: "Course List" }],
      },
      {
        num: "6.2",
        name: "SEARCH PUBLISHED CONTENT",
        down: [{ to: "6.3", label: "Matching Courses" }],
      },
      {
        num: "6.3",
        name: "SELECT COURSE",
        left: [{ with: "customer", dir: "in", label: "Course Selection" }],
        down: [
          { to: "6.4", label: "Free Course" },
          { to: "6.5", label: "Premium Course" },
        ],
      },
      {
        num: "6.4",
        name: "ENROLL FREE COURSE",
        left: [{ with: "customer", dir: "out", label: "Course Access" }],
        right: [{ with: "D4", dir: "out", label: "Enrollee Details" }],
      },
      {
        num: "6.5",
        name: "ENROLL PREMIUM COURSE",
        left: [{ with: "customer", dir: "out", label: "Course Access" }],
        right: [
          { with: "D5", dir: "in", label: "Confirmed Payment" },
          { with: "D4", dir: "out", label: "Enrollee Details" },
        ],
      },
    ],
  },

  /* ── 7.0 ───────────────────────────────────────────────────────── */
  {
    parent: "7.0",
    title: "Send Payment Process",
    note:
      "The customer's two steps from Enroll Course. The gateway's " +
      "confirmation is recorded inside 7.2. Send Payment in Manage Invoice " +
      "is this same process — the customer pays an instalment the way they " +
      "pay for a course.",
    subs: [
      {
        num: "7.1",
        name: "CHECK PAYMENT AMOUNT",
        left: [{ with: "customer", dir: "in", label: "Payment Details" }],
        down: [{ to: "7.2", label: "Payment Amount" }],
      },
      {
        num: "7.2",
        name: "PAY ONLINE",
        left: [{ with: "customer", dir: "out", label: "Payment Confirmation" }],
        right: [{ with: "D5", dir: "out", label: "Customer Payment" }],
      },
    ],
  },

  /* ── 8.0 ───────────────────────────────────────────────────────── */
  {
    parent: "8.0",
    title: "Book an Appointment Process",
    note: "The customer's four steps from Book an Appointment.",
    subs: [
      {
        num: "8.1",
        name: "CHECK AVAILABILITY",
        right: [{ with: "D6", dir: "in", label: "Available Slots" }],
        down: [{ to: "8.2", label: "Available Slots" }],
      },
      {
        num: "8.2",
        name: "SELECT DATE AND TIME",
        left: [{ with: "customer", dir: "in", label: "Preferred Slot" }],
        down: [{ to: "8.3", label: "Chosen Date and Time" }],
      },
      {
        num: "8.3",
        name: "SUBMIT BOOKING REQUEST",
        right: [{ with: "D6", dir: "out", label: "Appointment Details" }],
      },
      {
        num: "8.4",
        name: "VIEW APPOINTMENT STATUS",
        left: [{ with: "customer", dir: "out", label: "Current Status" }],
        right: [{ with: "D6", dir: "in", label: "Current Status" }],
      },
    ],
  },

  /* ── 9.0 ───────────────────────────────────────────────────────── */
  {
    parent: "9.0",
    title: "Manage Project Lead Process",
    note:
      "The admin's seven steps and the customer's two from Manage Project " +
      "Lead, plus View Issued Invoice from Manage Invoice, which level 1 " +
      "routes through here with the rest of what the customer reads. " +
      "Updating the progress happens inside 9.4, and the AI summary inside " +
      "9.7. The contract still reaches the accountant from 9.2.",
    subs: [
      {
        num: "9.1",
        name: "ADD NEW PROJECT",
        left: [{ with: "admin", dir: "in", label: "New Project Lead" }],
        right: [{ with: "D7", dir: "out", label: "Project Details" }],
        down: [{ to: "9.2", label: "Saved Project" }],
      },
      {
        num: "9.2",
        name: "ATTACH PROJECT CONTRACT",
        left: [
          { with: "admin", dir: "in", label: "Attached Project Document" },
          { with: "accountant", dir: "out", label: "Shared Project Document" },
        ],
        right: [{ with: "D7", dir: "out", label: "Document Details" }],
      },
      {
        num: "9.3",
        name: "SET MEETING PLAN",
        left: [{ with: "admin", dir: "in", label: "Meeting Plan Details" }],
        right: [{ with: "D7", dir: "out", label: "Meeting Plan Records" }],
      },
      {
        num: "9.4",
        name: "RECORD MEETING ATTENDANCE",
        left: [{ with: "admin", dir: "in", label: "Attendance Record" }],
        right: [
          { with: "D7", dir: "out", label: "Attendance Details" },
          { with: "D7", dir: "out", label: "Updated Project Status" },
        ],
        down: [{ to: "9.5", label: "Missed Session" }],
      },
      {
        num: "9.5",
        name: "RESCHEDULE SESSION",
        left: [{ with: "admin", dir: "in", label: "Meeting Plan Details" }],
        right: [{ with: "D7", dir: "out", label: "Meeting Plan Records" }],
      },
      {
        num: "9.6",
        name: "SHARE PROJECT DOCUMENT",
        left: [{ with: "admin", dir: "in", label: "Attached Project Document" }],
        right: [{ with: "D7", dir: "out", label: "Document Details" }],
      },
      {
        num: "9.7",
        name: "RECORD SESSION MINUTES",
        left: [{ with: "admin", dir: "in", label: "Session Minutes" }],
        right: [{ with: "D7", dir: "out", label: "Session Minutes Records" }],
      },
      {
        num: "9.8",
        name: "VIEW PROJECT LIST",
        left: [{ with: "customer", dir: "out", label: "Project Progress" }],
        right: [{ with: "D7", dir: "in", label: "Stored Project Records" }],
        down: [{ to: "9.9", label: "Project List" }],
      },
      {
        num: "9.9",
        name: "VIEW PROJECT DOCUMENT",
        left: [
          { with: "customer", dir: "in", label: "Selected Project" },
          { with: "customer", dir: "out", label: "Document List" },
        ],
        right: [{ with: "D7", dir: "in", label: "Stored Project Records" }],
      },
      {
        num: "9.10",
        name: "VIEW ISSUED INVOICE",
        left: [{ with: "customer", dir: "out", label: "Issued Invoice" }],
        right: [{ with: "D8", dir: "in", label: "Invoice Details" }],
      },
    ],
  },

  /* ── 10.0 ──────────────────────────────────────────────────────── */
  {
    parent: "10.0",
    title: "Manage User Account Process",
    note:
      "The admin's six steps from Manage User Account. Displaying the list, " +
      "validating, creating, revoking sign-in and saving to the user " +
      "records all happen inside them.",
    subs: [
      {
        num: "10.1",
        name: "MANAGE USER ACCOUNT",
        left: [{ with: "admin", dir: "out", label: "User Account List" }],
        right: [{ with: "D1", dir: "in", label: "User Records" }],
        down: [{ to: "10.3", label: "Account List" }],
      },
      {
        num: "10.2",
        name: "ENTER NEW ACCOUNT DETAILS",
        left: [{ with: "admin", dir: "in", label: "New Account Details" }],
        right: [{ with: "D1", dir: "out", label: "New User Account" }],
      },
      {
        num: "10.3",
        name: "SELECT USER ACCOUNT",
        down: [
          { to: "10.4", label: "Selected Account" },
          { to: "10.6", label: "Account to Deactivate" },
        ],
      },
      {
        num: "10.4",
        name: "EDIT ACCOUNT DETAILS",
        left: [{ with: "admin", dir: "in", label: "Account Update" }],
        down: [{ to: "10.5", label: "Edited Account Details" }],
      },
      {
        num: "10.5",
        name: "UPDATE ROLE AND ACCESS",
        right: [{ with: "D1", dir: "out", label: "Updated User Records" }],
      },
      {
        num: "10.6",
        name: "DEACTIVATE USER ACCOUNT",
        left: [{ with: "admin", dir: "in", label: "Deactivation Request" }],
        right: [{ with: "D1", dir: "out", label: "Updated User Records" }],
      },
    ],
  },

  /* ── 11.0 ──────────────────────────────────────────────────────── */
  {
    parent: "11.0",
    title: "Manage Services Content Process",
    note:
      "The admin's steps from Manage Content, plus the two from Register " +
      "Event that finish a registration: viewing the registrants (11.3) " +
      "and sending them the meeting link (11.4). Publishing, tagging a post " +
      "new and saving a draft happen inside 11.5. Manage Content itself is " +
      "not a bubble: it opens the console and moves no data.",
    subs: [
      {
        num: "11.1",
        name: "VIEW COURSE ENROLLEE",
        left: [{ with: "admin", dir: "out", label: "Enrollee List" }],
        right: [{ with: "D4", dir: "in", label: "Enrollee Details" }],
      },
      {
        num: "11.2",
        name: "VIEW SUBSCRIBER AND FEEDBACK",
        left: [{ with: "admin", dir: "out", label: "Subscriber/Feedback List" }],
        right: [{ with: "D2", dir: "in", label: "Subscriber/Feedback Details" }],
      },
      {
        num: "11.3",
        name: "VIEW EVENT REGISTRANT",
        left: [{ with: "admin", dir: "out", label: "Registrant List" }],
        right: [{ with: "D4", dir: "in", label: "Registrant Details" }],
        down: [{ to: "11.4", label: "Registrant List" }],
      },
      {
        // Email named in the process rather than drawn as a box on the
        // boundary: it is how the link travels, and the Customer is who
        // receives it.
        num: "11.4",
        name: "SEND MEETING LINK BY EMAIL",
        left: [
          { with: "admin", dir: "in", label: "Meeting Link Details" },
          { with: "customer", dir: "out", label: "Meeting Link" },
        ],
      },
      {
        num: "11.5",
        name: "COMPOSE NEWSLETTER, EVENT, OR COURSE",
        left: [{ with: "admin", dir: "in", label: "New Content Details" }],
        right: [{ with: "D2", dir: "out", label: "Content Details" }],
      },
      {
        num: "11.6",
        name: "EDIT OR DELETE EVENT",
        left: [{ with: "admin", dir: "in", label: "Selected Content" }],
        right: [{ with: "D2", dir: "out", label: "Updated Content Details" }],
      },
    ],
  },

  /* ── 12.0 ──────────────────────────────────────────────────────── */
  {
    parent: "12.0",
    title: "Manage Inquiry Process",
    note:
      "The admin's two steps from Utilize AI Assistance and send Inquiry. " +
      "The email response goes out inside 12.2, and that is also where " +
      "the inquiry is closed.",
    subs: [
      {
        num: "12.1",
        name: "VIEW INQUIRY",
        left: [{ with: "admin", dir: "out", label: "Inquiry List" }],
        right: [{ with: "D3", dir: "in", label: "Inquiry Details" }],
        down: [{ to: "12.2", label: "Selected Inquiry" }],
      },
      {
        num: "12.2",
        name: "SEND INQUIRY RESPONSE",
        left: [
          { with: "admin", dir: "in", label: "Addressed Inquiry" },
          { with: "customer", dir: "out", label: "Inquiry Response" },
        ],
        right: [{ with: "D3", dir: "out", label: "Inquiry Response" }],
      },
    ],
  },

  /* ── 13.0 ──────────────────────────────────────────────────────── */
  {
    parent: "13.0",
    title: "Manage Appointment Process",
    note:
      "The admin's six steps from Book an Appointment. Sending the decision " +
      "by email happens inside 13.4 and 13.6. 13.7 Block Schedule is the " +
      "one bubble not on the activity diagram: blocking a date is not part " +
      "of answering a booking, but level 1 has the admin doing it here.",
    subs: [
      {
        num: "13.1",
        name: "VIEW BOOKING REQUEST",
        left: [{ with: "admin", dir: "out", label: "Appointment List" }],
        right: [{ with: "D6", dir: "in", label: "Appointment Details" }],
        down: [
          { to: "13.2", label: "Request to Approve" },
          { to: "13.5", label: "Request to Reject" },
        ],
      },
      {
        num: "13.2",
        name: "MARK REQUEST APPROVED",
        left: [{ with: "admin", dir: "in", label: "Approval Decision" }],
        right: [{ with: "D6", dir: "out", label: "Updated Appointment Details" }],
        down: [{ to: "13.3", label: "Approved Request" }],
      },
      {
        num: "13.3",
        name: "SCHEDULE VIRTUAL MEETING",
        left: [{ with: "admin", dir: "in", label: "Meeting Link Details" }],
        down: [{ to: "13.4", label: "Meeting Schedule" }],
      },
      {
        num: "13.4",
        name: "PICK PREFERRED TIME",
        left: [
          { with: "customer", dir: "out", label: "Booking Decision" },
          { with: "customer", dir: "out", label: "Meeting Link" },
        ],
        right: [{ with: "D6", dir: "out", label: "Updated Appointment Details" }],
      },
      {
        num: "13.5",
        name: "MARK REQUEST REJECTED",
        left: [{ with: "admin", dir: "in", label: "Approval Decision" }],
        right: [{ with: "D6", dir: "out", label: "Updated Appointment Details" }],
        down: [{ to: "13.6", label: "Rejected Request" }],
      },
      {
        num: "13.6",
        name: "ENTER REJECTION REASON",
        left: [{ with: "customer", dir: "out", label: "Booking Decision" }],
      },
      {
        num: "13.7",
        name: "BLOCK SCHEDULE",
        left: [{ with: "admin", dir: "in", label: "Blocked Slot" }],
        right: [{ with: "D6", dir: "out", label: "Updated Appointment Details" }],
      },
    ],
  },

  /* ── 14.0 ──────────────────────────────────────────────────────── */
  {
    parent: "14.0",
    title: "Manage Invoice and Payment Process",
    note:
      "The accountant's steps from Manage Invoice. Notifying the customer " +
      "happens inside 14.3; the receipt, marking the invoice paid and " +
      "updating the balance inside 14.5 and 14.6. Viewing the project " +
      "document is not a bubble here: the contract reaches the accountant " +
      "from 9.2, and reading it moves nothing into this process. The " +
      "customer's two steps are 9.10 View Issued Invoice and 7.0 Send " +
      "Payment.",
    subs: [
      {
        num: "14.1",
        name: "ENCODE INVOICE",
        left: [{ with: "accountant", dir: "in", label: "Encoded Invoice" }],
        right: [{ with: "D8", dir: "out", label: "Invoice Details" }],
        down: [
          { to: "14.2", label: "Draft Invoice" },
          { to: "14.3", label: "Draft Invoice" },
        ],
      },
      {
        num: "14.2",
        name: "SET PAYMENT PLAN",
        left: [{ with: "accountant", dir: "in", label: "Installment Schedule" }],
        right: [{ with: "D8", dir: "out", label: "Invoice Details" }],
        down: [{ to: "14.3", label: "Installment Details" }],
      },
      {
        num: "14.3",
        name: "ISSUE INVOICE",
        right: [{ with: "D8", dir: "out", label: "Invoice Details" }],
      },
      {
        num: "14.4",
        name: "VIEW PAYMENT LIST",
        left: [{ with: "accountant", dir: "out", label: "Payment List" }],
        right: [{ with: "D5", dir: "in", label: "Submitted Payment" }],
        down: [
          { to: "14.5", label: "Online Payment" },
          { to: "14.6", label: "Cash Payment" },
        ],
      },
      {
        num: "14.5",
        name: "ENCODE ONLINE PAYMENT",
        right: [{ with: "D8", dir: "out", label: "Updated Invoice Balance" }],
      },
      {
        num: "14.6",
        name: "ENCODE CASH PAYMENT",
        right: [{ with: "D8", dir: "out", label: "Updated Invoice Balance" }],
      },
    ],
  },

  /* ── 15.0 ──────────────────────────────────────────────────────── */
  {
    parent: "15.0",
    title: "Generate Sales Report Process",
    note:
      "The accountant's two steps from Generate Report. Compiling the data " +
      "and generating the report happen inside 15.1, which is why it reads " +
      "all three stores. The report is not written back: it is produced " +
      "and handed over.",
    subs: [
      {
        num: "15.1",
        name: "SELECT REPORT PERIOD",
        left: [{ with: "accountant", dir: "in", label: "Report Period" }],
        right: [
          { with: "D5", dir: "in", label: "Payment Records" },
          { with: "D8", dir: "in", label: "Invoice Details" },
          { with: "D4", dir: "in", label: "Enrollment Details" },
        ],
        down: [{ to: "15.2", label: "Compiled Sales Report" }],
      },
      {
        num: "15.2",
        name: "PRINT SALES REPORT",
        left: [{ with: "accountant", dir: "out", label: "Sales Report" }],
      },
    ],
  },
];
