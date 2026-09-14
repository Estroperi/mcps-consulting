/**
 * Level 2, as data.
 *
 * One entry per level-1 process. A process that is already primitive
 * gets `subs: []` and a reason — a level-2 diagram with one bubble in it
 * says nothing the level-1 box did not already say, and a panel will ask
 * why it is there.
 *
 * ── What changed from the old level 2 ────────────────────────────────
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
  /** Figure caption, matching the paper's numbering style. */
  title: string;
  subs: Sub[];
  /** Set when the process is left undecomposed. Explains why. */
  primitive?: string;
  /** Shown under the figure in the review page. */
  note?: string;
};

export const LEVEL2: Level2[] = [
  /* ── 1.0 ───────────────────────────────────────────────────────── */
  {
    parent: "1.0",
    title: "Log In Process",
    note:
      "Old 2.1–2.5 renumbered, names untouched. 1.6 is new: registering is " +
      "an <<extend>> of logging in now, so it has to live somewhere, and " +
      "this is the only process it belongs to.",
    subs: [
      {
        num: "1.1",
        name: "INPUT CREDENTIALS",
        left: [
          { with: "customer", dir: "in", label: "Login Credentials" },
          { with: "admin", dir: "in", label: "Login Credentials" },
          { with: "accountant", dir: "in", label: "Login Credentials" },
        ],
        down: [{ to: "1.2", label: "Entered Account Details" }],
      },
      {
        num: "1.2",
        name: "CHECK ACCOUNT",
        right: [{ with: "D1", dir: "in", label: "Stored User Records" }],
        down: [
          { to: "1.3", label: "Correct Account Details" },
          { to: "1.4", label: "Incorrect Account Details" },
        ],
      },
      {
        num: "1.3",
        name: "AUTHENTICATE USER ROLES",
        left: [
          { with: "customer", dir: "out", label: "Account Confirmation" },
          { with: "admin", dir: "out", label: "Account Confirmation" },
          { with: "accountant", dir: "out", label: "Account Confirmation" },
        ],
      },
      {
        num: "1.4",
        name: "SHOW LOGIN ERROR",
        left: [
          { with: "customer", dir: "out", label: "Login Error Message" },
          { with: "admin", dir: "out", label: "Login Error Message" },
          { with: "accountant", dir: "out", label: "Login Error Message" },
        ],
        down: [{ to: "1.5", label: "Reset Link" }],
      },
      {
        num: "1.5",
        name: "RESET PASSWORD",
        left: [
          { with: "customer", dir: "in", label: "Reset Request" },
          { with: "admin", dir: "in", label: "Reset Request" },
          { with: "accountant", dir: "in", label: "Reset Request" },
        ],
        right: [{ with: "D1", dir: "out", label: "Updated Password" }],
      },
      {
        num: "1.6",
        name: "REGISTER NEW ACCOUNT",
        left: [
          { with: "customer", dir: "in", label: "Registration Details" },
          { with: "customer", dir: "out", label: "Account Confirmation" },
        ],
        right: [
          { with: "D1", dir: "in", label: "Stored User Records" },
          { with: "D1", dir: "out", label: "New Account Data" },
        ],
      },
    ],
  },

  /* ── 2.0 ───────────────────────────────────────────────────────── */
  {
    parent: "2.0",
    title: "View Services Content Process",
    note:
      "New sheet — the old level 2 had none for this. 2.3 is where " +
      "subscribing went when it stopped being a process of its own.",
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
      "One input, one write, no decision in between. Decomposing it " +
      "would produce two bubbles that restate the level-1 box, and a " +
      "panel is entitled to ask what the second level added.",
    subs: [],
  },

  /* ── 4.0 ───────────────────────────────────────────────────────── */
  {
    parent: "4.0",
    title: "Utilize AI Assistance and Send Inquiry Process",
    note:
      "Old 4.1–4.3 kept. 4.4 is the merge the panel asked for: when the " +
      "assistant cannot answer, the same thread becomes a formal inquiry " +
      "instead of the customer starting again somewhere else.",
    subs: [
      {
        num: "4.1",
        name: "READ INQUIRY",
        left: [{ with: "customer", dir: "in", label: "Chatbot Inquiry" }],
        down: [{ to: "4.2", label: "Search Keywords" }],
      },
      {
        num: "4.2",
        name: "SEARCH ANSWER",
        right: [{ with: "D2", dir: "in", label: "Published Content" }],
        down: [
          { to: "4.3", label: "Found Answer" },
          { to: "4.4", label: "Unanswered Inquiry" },
        ],
      },
      {
        num: "4.3",
        name: "SEND RECOMMENDATION",
        left: [
          { with: "customer", dir: "out", label: "Chatbot Recommendation" },
        ],
      },
      {
        num: "4.4",
        name: "SEND INQUIRY",
        left: [
          { with: "customer", dir: "in", label: "Inquiry Message" },
          { with: "customer", dir: "out", label: "Inquiry Confirmation" },
        ],
        right: [{ with: "D3", dir: "out", label: "Inquiry Details" }],
      },
    ],
  },

  /* ── 5.0 ───────────────────────────────────────────────────────── */
  {
    parent: "5.0",
    title: "Register Event Process",
    note:
      "Names unchanged from old 5.1–5.3. The only edit is the store: " +
      "event details and registrants both sit in D4 now.",
    subs: [
      {
        num: "5.1",
        name: "VIEW EVENT",
        right: [{ with: "D4", dir: "in", label: "Event Details" }],
        down: [{ to: "5.2", label: "Event List" }],
      },
      {
        num: "5.2",
        name: "VALIDATE EVENT REGISTRATION",
        left: [{ with: "customer", dir: "in", label: "Event Registration" }],
        down: [{ to: "5.3", label: "New Registrant Details" }],
      },
      {
        num: "5.3",
        name: "SAVE REGISTRANT",
        left: [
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
      "Old 6.6 SEND PAYMENT is deleted — that is 7.0's work, and it was " +
      "in two places. 6.4 hands the amount to the customer, who pays " +
      "through 7.0; 6.5 opens the course when D5 shows the payment " +
      "confirmed. Everything else keeps its old name.",
    subs: [
      {
        num: "6.1",
        name: "VIEW COURSE",
        right: [{ with: "D4", dir: "in", label: "Course Details" }],
        down: [{ to: "6.2", label: "Course List" }],
      },
      {
        num: "6.2",
        name: "CHECK COURSE TIER",
        left: [{ with: "customer", dir: "in", label: "Course Selection" }],
        down: [
          { to: "6.3", label: "Free Enrollment" },
          { to: "6.4", label: "Premium Enrollment" },
        ],
      },
      {
        num: "6.3",
        name: "ENROLL FREE COURSE",
        down: [{ to: "6.5", label: "Confirmed Enrollment" }],
      },
      {
        num: "6.4",
        name: "ENROLL PREMIUM COURSE",
        right: [{ with: "D5", dir: "in", label: "Confirmed Payment" }],
        down: [{ to: "6.5", label: "Paid Enrollment" }],
      },
      {
        num: "6.5",
        name: "GRANT ACCESS",
        left: [{ with: "customer", dir: "out", label: "Course Access" }],
        down: [{ to: "6.6", label: "New Enrollee" }],
      },
      {
        num: "6.6",
        name: "SAVE ENROLLMENT",
        right: [{ with: "D4", dir: "out", label: "Enrollee Details" }],
      },
    ],
  },

  /* ── 7.0 ───────────────────────────────────────────────────────── */
  {
    parent: "7.0",
    title: "Send Payment Process",
    note:
      "Old 7.1–7.3 kept. Two edits: the store is D5, and the arrow that " +
      "used to run from 7.3 to the ACCOUNTANT is gone. Nobody approves " +
      "the payment — it is recorded, and 14.4 reads the list.",
    subs: [
      {
        num: "7.1",
        name: "CHECK AMOUNT",
        left: [{ with: "customer", dir: "in", label: "Payment Details" }],
        down: [{ to: "7.2", label: "Final Amount" }],
      },
      {
        num: "7.2",
        name: "SELECT PAYMENT METHOD",
        down: [{ to: "7.3", label: "Reference Number" }],
      },
      {
        num: "7.3",
        name: "CONFIRM PAYMENT",
        left: [
          { with: "customer", dir: "out", label: "Payment Confirmation" },
        ],
        right: [{ with: "D5", dir: "out", label: "Customer Payment" }],
      },
    ],
  },

  /* ── 8.0 ───────────────────────────────────────────────────────── */
  {
    parent: "8.0",
    title: "Book an Appointment Process",
    note: "Old 8.1–8.4 unchanged apart from the store, which is D6 now.",
    subs: [
      {
        num: "8.1",
        name: "CHECK AVAILABILITY",
        left: [{ with: "customer", dir: "in", label: "Preferred Slot" }],
        right: [{ with: "D6", dir: "in", label: "Available Slots" }],
        down: [{ to: "8.2", label: "Available Slots" }],
      },
      {
        num: "8.2",
        name: "SELECT SLOT",
        left: [{ with: "customer", dir: "in", label: "Preferred Slot" }],
        down: [{ to: "8.3", label: "Chosen Appointment" }],
      },
      {
        num: "8.3",
        name: "REQUEST BOOKING",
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
      "The sheet that changed most, because the system did. Old 10.x " +
      "and 15.x are one diagram now: 9.1–9.5 are the admin's side, " +
      "9.8–9.10 are what the customer reads. A contract is attached when " +
      "the lead is opened (9.2), the meeting plan sets how many sessions " +
      "were contracted (9.3), attendance is taken per meeting (9.4), and " +
      "progress is a percentage derived from the two (9.7) rather than a " +
      "status somebody types. 9.6 is the AI summariser: it turns the " +
      "minutes into an executive summary and suggests what the next " +
      "session should cover, and stores both against the meeting they " +
      "belong to — which is why level 1 does not change for it.",
    subs: [
      {
        num: "9.1",
        name: "ADD NEW PROJECT LEAD",
        left: [{ with: "admin", dir: "in", label: "New Project Lead" }],
        right: [{ with: "D7", dir: "out", label: "Project Details" }],
        down: [{ to: "9.2", label: "Saved Project Lead" }],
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
        right: [{ with: "D7", dir: "out", label: "Attendance Details" }],
        down: [{ to: "9.7", label: "Recorded Attendance" }],
      },
      {
        num: "9.5",
        name: "RECORD SESSION MINUTES",
        left: [{ with: "admin", dir: "in", label: "Session Minutes" }],
        right: [{ with: "D7", dir: "out", label: "Session Minutes Records" }],
        down: [{ to: "9.6", label: "Recorded Minutes" }],
      },
      {
        // The assistant writes the executive summary and suggests what
        // the next session should cover. Level 1 does not change for it:
        // the summary is stored against the meeting it summarises, on
        // the same flow the minutes themselves went out on.
        num: "9.6",
        name: "SUMMARIZE SESSION MINUTES",
        right: [{ with: "D7", dir: "out", label: "Session Minutes Records" }],
      },
      {
        num: "9.7",
        name: "UPDATE PROJECT PROGRESS",
        left: [{ with: "customer", dir: "out", label: "Project Progress" }],
        right: [{ with: "D7", dir: "out", label: "Updated Project Status" }],
      },
      {
        num: "9.8",
        name: "VIEW PROJECT LIST",
        left: [{ with: "customer", dir: "in", label: "Selected Project" }],
        right: [{ with: "D7", dir: "in", label: "Stored Project Records" }],
      },
      {
        num: "9.9",
        name: "VIEW PROJECT DOCUMENT",
        left: [{ with: "customer", dir: "out", label: "Document List" }],
        right: [{ with: "D7", dir: "in", label: "Stored Project Records" }],
      },
      {
        num: "9.10",
        name: "VIEW INVOICE",
        left: [{ with: "customer", dir: "out", label: "Issued Invoice" }],
        right: [{ with: "D8", dir: "in", label: "Invoice Details" }],
      },
    ],
  },

  /* ── 10.0 ──────────────────────────────────────────────────────── */
  {
    parent: "10.0",
    title: "Manage User Account Process",
    note: "Old 11.1–11.4, renumbered only.",
    subs: [
      {
        num: "10.1",
        name: "VIEW USER ACCOUNT",
        left: [{ with: "admin", dir: "out", label: "User Account List" }],
        right: [{ with: "D1", dir: "in", label: "User Records" }],
      },
      {
        num: "10.2",
        name: "ADD USER ACCOUNT",
        left: [{ with: "admin", dir: "in", label: "New Account Details" }],
        right: [{ with: "D1", dir: "out", label: "New User Account" }],
      },
      {
        num: "10.3",
        name: "EDIT USER ACCOUNT",
        left: [{ with: "admin", dir: "in", label: "Account Update" }],
        right: [{ with: "D1", dir: "out", label: "Updated User Records" }],
      },
      {
        num: "10.4",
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
      "Old 12.4 SEND MEETING LINK is back as 11.6, fed by the registrant " +
      "list from 11.5, because the list is what decides who the link " +
      "goes to. Email Service stays off the boundary — it is the " +
      "channel, not a party — so the arrow runs to the Customer and the " +
      "channel is named in the process. Old 12.2 NOTIFY SUBSCRIBER stays " +
      "gone: nothing in the backlog asks for it. 11.5 and 11.7 read D4, " +
      "which is where 5.0 and 6.0 wrote the registrants and enrollees.",
    subs: [
      {
        num: "11.1",
        name: "PUBLISH CONTENT",
        left: [{ with: "admin", dir: "in", label: "New Content Details" }],
        right: [{ with: "D2", dir: "out", label: "Content Details" }],
      },
      {
        num: "11.2",
        name: "EDIT CONTENT",
        left: [{ with: "admin", dir: "in", label: "Selected Content" }],
        right: [{ with: "D2", dir: "out", label: "Updated Content Details" }],
      },
      {
        num: "11.3",
        name: "DELETE CONTENT",
        left: [{ with: "admin", dir: "in", label: "Selected Content" }],
        right: [{ with: "D2", dir: "out", label: "Updated Content Details" }],
      },
      {
        num: "11.4",
        name: "VIEW SUBSCRIBER AND FEEDBACK",
        left: [
          { with: "admin", dir: "out", label: "Subscriber/Feedback List" },
        ],
        right: [
          { with: "D2", dir: "in", label: "Subscriber/Feedback Details" },
        ],
      },
      {
        num: "11.5",
        name: "VIEW EVENT REGISTRANT",
        left: [{ with: "admin", dir: "out", label: "Registrant List" }],
        right: [{ with: "D4", dir: "in", label: "Registrant Details" }],
        down: [{ to: "11.6", label: "Registrant List" }],
      },
      {
        // Email named in the process rather than drawn as a box on the
        // boundary. The panel's objection was to Email Service standing
        // there as though it were a party to the system; sending is a
        // step the admin performs, and the party that receives it is the
        // Customer, who is already an entity.
        num: "11.6",
        name: "SEND MEETING LINK BY EMAIL",
        left: [
          { with: "admin", dir: "in", label: "Meeting Link Details" },
          { with: "customer", dir: "out", label: "Meeting Link" },
        ],
      },
      {
        num: "11.7",
        name: "VIEW ENROLLEE",
        left: [{ with: "admin", dir: "out", label: "Enrollee List" }],
        right: [{ with: "D4", dir: "in", label: "Enrollee Details" }],
      },
    ],
  },

  /* ── 12.0 ──────────────────────────────────────────────────────── */
  {
    parent: "12.0",
    title: "Manage Inquiry Process",
    note:
      "Old 14.1 and 14.2 kept. Old 14.3 SEND EMAIL survives as 12.3 SEND " +
      "EMAIL RESPONSE, with the arrow running to the Customer rather " +
      "than to a service box: email is how the reply travels, and the " +
      "Customer is who receives it. It carries the close as well — an " +
      "inquiry leaves the open list when the answer goes out, not at " +
      "some later moment nobody performs.",
    subs: [
      {
        num: "12.1",
        name: "VIEW INQUIRY",
        left: [{ with: "admin", dir: "out", label: "Inquiry List" }],
        right: [{ with: "D3", dir: "in", label: "Inquiry Details" }],
      },
      {
        num: "12.2",
        name: "SAVE RESPONSE",
        left: [{ with: "admin", dir: "in", label: "Addressed Inquiry" }],
        right: [{ with: "D3", dir: "out", label: "Inquiry Response" }],
        down: [{ to: "12.3", label: "Addressed Inquiry" }],
      },
      {
        num: "12.3",
        name: "SEND EMAIL RESPONSE",
        left: [{ with: "customer", dir: "out", label: "Inquiry Response" }],
        right: [{ with: "D3", dir: "out", label: "Inquiry Response" }],
      },
    ],
  },

  /* ── 13.0 ──────────────────────────────────────────────────────── */
  {
    parent: "13.0",
    title: "Manage Appointment Process",
    note:
      "Old 13.1–13.3 kept, store renumbered to D6, and 13.3 SEND " +
      "MEETING LINK BY EMAIL added between the approval and the block. " +
      "Two things reach the customer and they are not the same thing: " +
      "13.2 sends the Booking Decision either way, carrying the reason " +
      "when the booking is turned down, and 13.3 sends the link only " +
      "after an approval. 8.4 View Appointment Status still reads the " +
      "status from D6 — the email tells the customer to go and look, it " +
      "does not replace looking.",
    subs: [
      {
        num: "13.1",
        name: "VIEW BOOKING REQUESTS",
        left: [{ with: "admin", dir: "out", label: "Appointment List" }],
        right: [{ with: "D6", dir: "in", label: "Appointment Details" }],
      },
      {
        num: "13.2",
        name: "REJECT OR APPROVE APPOINTMENT",
        left: [
          { with: "admin", dir: "in", label: "Approval Decision" },
          { with: "customer", dir: "out", label: "Booking Decision" },
        ],
        right: [
          { with: "D6", dir: "out", label: "Updated Appointment Details" },
        ],
        down: [{ to: "13.3", label: "Approved Appointment" }],
      },
      {
        // Email named in the process rather than drawn as a box on the
        // boundary. The panel's objection was to Email Service standing
        // there as though it were a party to the system; sending is a
        // step the admin performs, and the party that receives it is the
        // Customer.
        num: "13.3",
        name: "SEND MEETING LINK BY EMAIL",
        left: [
          { with: "admin", dir: "in", label: "Meeting Link Details" },
          { with: "customer", dir: "out", label: "Meeting Link" },
        ],
      },
      {
        num: "13.4",
        name: "BLOCK SCHEDULE",
        left: [{ with: "admin", dir: "in", label: "Blocked Slot" }],
        right: [
          { with: "D6", dir: "out", label: "Updated Appointment Details" },
        ],
      },
    ],
  },

  /* ── 14.0 ──────────────────────────────────────────────────────── */
  {
    parent: "14.0",
    title: "Manage Invoice and Payment Process",
    note:
      "Old 17.2, 17.3, 17.4 and 17.6 kept. 17.1 VIEW CONTRACT is gone — " +
      "the accountant gets the contract through 9.2, not by reaching " +
      "into D7 from the ledger. 17.5 ENCODE CASH AND ONLINE PAYMENT is " +
      "replaced by 14.4 VIEW PAYMENT LIST, which is the whole of the " +
      "change: the accountant reads what came in rather than approving " +
      "it. 17.7 VIEW INVOICE moved to 9.8, where the customer already is.",
    subs: [
      {
        num: "14.1",
        name: "ENCODE INVOICE",
        left: [{ with: "accountant", dir: "in", label: "Encoded Invoice" }],
        right: [{ with: "D8", dir: "out", label: "Invoice Details" }],
        down: [{ to: "14.2", label: "Draft Invoice" }],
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
        down: [{ to: "14.5", label: "Recorded Payment" }],
      },
      {
        num: "14.5",
        name: "UPDATE INVOICE BALANCE",
        right: [{ with: "D8", dir: "out", label: "Updated Invoice Balance" }],
      },
    ],
  },

  /* ── 15.0 ──────────────────────────────────────────────────────── */
  {
    parent: "15.0",
    title: "Generate Sales Report Process",
    note:
      "New sheet — the old level 2 had none. 15.2 reads D4 as well as " +
      "the two money stores, because a sales line has to be able to name " +
      "what was sold, and the course or event a payment settled lives in " +
      "D4. The report is not written back to a store: it is produced and " +
      "handed over, which is what makes it a transformation rather than " +
      "a view.",
    subs: [
      {
        num: "15.1",
        name: "SELECT REPORT PERIOD",
        left: [{ with: "accountant", dir: "in", label: "Report Period" }],
        down: [{ to: "15.2", label: "Selected Date Range" }],
      },
      {
        num: "15.2",
        name: "COMPILE SALES DATA",
        right: [
          { with: "D5", dir: "in", label: "Payment Records" },
          { with: "D8", dir: "in", label: "Invoice Details" },
          { with: "D4", dir: "in", label: "Enrollment Details" },
        ],
        down: [{ to: "15.3", label: "Compiled Sales Totals" }],
      },
      {
        num: "15.3",
        name: "GENERATE SALES REPORT",
        left: [{ with: "accountant", dir: "out", label: "Sales Report" }],
      },
    ],
  },
];
