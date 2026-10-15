/**
 * The DFD, as data.
 *
 * Written as a model rather than as SVG because the diagram has to
 * survive review: a panelist asks for two processes to be merged, and
 * that should be an edit to a list — not a redrawing exercise where
 * every arrow downstream is re-aimed by hand and one of them gets missed.
 *
 * ── Second revision, matching the sheet Sya sent back ────────────────
 *
 *   1. Visitor and Email Service are gone as entities. A visitor is a
 *      customer who has not signed in yet, and email is a mechanism
 *      rather than a party to the system.
 *   2. Register is no longer a level-1 process. It is an <<extend>> of
 *      Log In, because nobody registers on every login — so it lives at
 *      level 2, as 1.6.
 *   3. Submit Feedback became a process of its own. Subscribe did not:
 *      subscribing happens inside the content the customer is already
 *      reading, so it stays inside View Services Content.
 *   4. Utilize AI Assistance merged with Send Inquiry — the chatbot
 *      escalating into a formal inquiry is one path, not two.
 *   5. View Project Lead merged into Manage Project Lead.
 *   6. One store for enrolments and event registrations (D4). The two
 *      differ by service type, not by attributes.
 *   7. The accountant no longer verifies payments. There is no
 *      "verify payment" flow anywhere; the accountant reads a payment
 *      list and bills against it.
 *
 * Store numbering changed with this revision. D3 is Inquiry Records now,
 * not Payment Records — every level-2 sheet is numbered against the list
 * below, so the two levels cannot disagree about which store is which.
 */

export type EntityId = "customer" | "admin" | "accountant";

export type Flow = {
  /** Entity or store id on the far side of the process. */
  with: string;
  /** "in" flows toward the process; "out" flows away from it. */
  dir: "in" | "out";
  label: string;
};

export type Process = {
  num: string;
  name: string;
  /** Entity flows, drawn on the left. */
  left: Flow[];
  /** Store flows, drawn on the right. */
  right: Flow[];
};

export const ENTITIES: Array<{ id: EntityId; name: string }> = [
  { id: "customer", name: "CUSTOMER" },
  { id: "admin", name: "CONSULTANT" },
  { id: "accountant", name: "ACCOUNTANT" },
];

export const STORES: Array<{ id: string; name: string }> = [
  { id: "D1", name: "User Records" },
  { id: "D2", name: "Content Records" },
  { id: "D3", name: "Inquiry Records" },
  { id: "D4", name: "Enrollment and Event Records" },
  { id: "D5", name: "Payment Records" },
  { id: "D6", name: "Appointment Records" },
  { id: "D7", name: "Project Records" },
  { id: "D8", name: "Invoice Records" },
];

/*
 * ── The "major changes" revision (7 October 2026) ─────────────────────
 *
 * Seventeen processes. The team's level 1 already had Register and Log
 * In as 1.0 and 2.0, so the numbering follows theirs: every process from
 * View Services Content on is one higher than the fifteen-process sheet
 * this file used to hold, and 10.0 is named MANAGE PROJECT PROGRESS as in
 * the paper. What the client's reviews of 3, 4 and 7 October changed:
 *
 *   1.0   registration asks first and last name, email, country/region,
 *         company (optional), and the password twice
 *   7.0   a course is opened through the customer's company's project —
 *         its roster and connected courses, read from D7 — not bought;
 *         the learner ticks lessons done and the percentage is kept in D4
 *   8.0   paying is for an issued invoice, read from D8; courses no
 *         longer take payment
 *   10.0  the consultant keeps the project's team roster and connects courses
 *         to it, and reads the team's course progress from D4
 *   11.0  the consultant lists customer and staff accounts apart, adds and
 *         edits accounts (8 October), deactivates or reactivates staff,
 *         and sees the accounts customers deleted
 *   12.0  a course is granted to companies from its own page
 *   16.0  the report reads payments and invoices only — nothing is sold
 *         through D4 any more
 *   17.0  MANAGE PROFILE, new: every role changes its own password; the
 *         customer sees their profile and progress, adds their company and
 *         can delete the account; the accountant sees their name and email
 *
 * ── The client's list of 10 October 2026 ──────────────────────────────
 *
 *   7.0   a shared course opens with the code shown at a held session,
 *         which records the attendee's check-in in D7; a finished course
 *         gives a certificate
 *   10.0  a held session issues its course code; one that didn't push
 *         through takes its no-show reasons and a report drafted from them;
 *         minutes and reports are shared with the customer
 *   11.0  the consultant adds accountants only, and blocks or unblocks staff
 *   14.0  the rejection reason picked from a list; Block Schedule blocks a
 *         whole day or certain slots, and a blocked slot or day reopens
 *
 * ── The client's list of 11 October 2026 ──────────────────────────────
 *
 *   7.0   the e-certificate is shown and downloaded as a PDF
 *   9.0   one or more discussion topics, and three times
 *   10.0  the roster takes registered users only (read from D1), and a held
 *         session lists its attendees from the check-ins in D7
 *   11.0  Block / Unblock reads Deactivate / Activate
 */
export const PROCESSES: Process[] = [
  {
    // Registration Details carries everything the form asks since 7
    // October: first and last name, email, country/region, company
    // (optional), password and its confirmation.
    num: "1.0",
    name: "REGISTER",
    left: [
      { with: "customer", dir: "in", label: "Registration Details" },
      { with: "customer", dir: "out", label: "Account Confirmation" },
    ],
    right: [
      { with: "D1", dir: "in", label: "Stored User Records" },
      { with: "D1", dir: "out", label: "New Account Data" },
    ],
  },
  {
    // The error and reset paths are deliberately not here. They are
    // exception flows of the same conversation and are shown once, at
    // level 2, rather than tripling the width of this band. A deactivated
    // or deleted account is refused by the same read of D1.
    num: "2.0",
    name: "LOG IN",
    left: [
      { with: "customer", dir: "in", label: "Login Credentials" },
      { with: "customer", dir: "out", label: "Account Confirmation" },
      { with: "admin", dir: "in", label: "Login Credentials" },
      { with: "admin", dir: "out", label: "Account Confirmation" },
      { with: "accountant", dir: "in", label: "Login Credentials" },
      { with: "accountant", dir: "out", label: "Account Confirmation" },
    ],
    right: [{ with: "D1", dir: "in", label: "Stored User Records" }],
  },
  {
    // Subscribing lives in here rather than beside it. The customer
    // subscribes from the content they are already reading — it is a
    // step inside the visit, not a separate errand.
    num: "3.0",
    name: "VIEW SERVICES CONTENT",
    left: [
      { with: "customer", dir: "in", label: "Page Request" },
      { with: "customer", dir: "out", label: "Content List" },
      { with: "customer", dir: "in", label: "Subscription Data" },
    ],
    right: [
      { with: "D2", dir: "in", label: "Published Content" },
      { with: "D2", dir: "out", label: "Subscriber Details" },
    ],
  },
  {
    num: "4.0",
    name: "SUBMIT FEEDBACK",
    left: [{ with: "customer", dir: "in", label: "Feedback Details" }],
    right: [{ with: "D2", dir: "out", label: "Feedback Details" }],
  },
  {
    num: "5.0",
    name: "UTILIZE AI ASSISTANCE AND SEND INQUIRY",
    left: [
      { with: "customer", dir: "in", label: "Chatbot Inquiry" },
      { with: "customer", dir: "out", label: "Chatbot Recommendation" },
      { with: "customer", dir: "in", label: "Inquiry Message" },
      { with: "customer", dir: "out", label: "Inquiry Confirmation" },
    ],
    right: [
      { with: "D2", dir: "in", label: "Published Content" },
      { with: "D3", dir: "out", label: "Inquiry Details" },
    ],
  },
  {
    num: "6.0",
    name: "REGISTER EVENT",
    left: [
      { with: "customer", dir: "in", label: "Event Registration" },
      { with: "customer", dir: "out", label: "Registration Confirmation" },
    ],
    right: [
      { with: "D4", dir: "in", label: "Event Details" },
      { with: "D4", dir: "out", label: "Event Registrant Details" },
    ],
  },
  {
    // Since 3 October a course is not bought: it opens for the people on
    // an active project's roster when the course is connected to that
    // project. That list is project data, so it is read from D7. Since 4
    // October the learner ticks lessons done, and the percentage the
    // admin reads in the roster is written to D4.
    num: "7.0",
    name: "ENROLL COURSE",
    // Since 10 October a course opens with the code shown at a held
    // session: the code is checked against D7 and the check-in written
    // there, as the attendee's attendance. A finished course gives a
    // certificate.
    left: [
      { with: "customer", dir: "in", label: "Course Selection" },
      { with: "customer", dir: "in", label: "Session Code" },
      { with: "customer", dir: "out", label: "Course Access" },
      { with: "customer", dir: "in", label: "Completed Lesson" },
      { with: "customer", dir: "out", label: "Course Progress" },
      { with: "customer", dir: "out", label: "E-Certificate" },
    ],
    right: [
      { with: "D7", dir: "in", label: "Course Access List" },
      { with: "D7", dir: "in", label: "Held Session Codes" },
      { with: "D7", dir: "out", label: "Session Check-In" },
      { with: "D4", dir: "in", label: "Course Details" },
      { with: "D4", dir: "out", label: "Enrollee Details" },
      { with: "D4", dir: "out", label: "Lesson Progress" },
    ],
  },
  {
    // What is paid now is an issued invoice — its balance is read from D8
    // — through GCash or Maya and its reference number.
    // Since the team's paper of 13 October 2026 it is the invoice alone:
    // the customer opens an issued invoice and may pay it online.
    num: "8.0",
    name: "SEND INVOICE PAYMENT",
    left: [
      { with: "customer", dir: "out", label: "Invoice Details" },
      { with: "customer", dir: "in", label: "Payment Details" },
      { with: "customer", dir: "out", label: "Payment Confirmation" },
    ],
    right: [
      { with: "D8", dir: "in", label: "Issued Invoice" },
      { with: "D5", dir: "out", label: "Customer Payment" },
    ],
  },
  {
    num: "9.0",
    name: "BOOK AN APPOINTMENT",
    // Since 9 October 2026: the discussion topic (with a description for
    // Others), and booking again after a rejection from the saved request.
    left: [
      { with: "customer", dir: "in", label: "Preferred Slot" },
      { with: "customer", dir: "in", label: "Discussion Topics" },
      { with: "customer", dir: "in", label: "Booking Description" },
      { with: "customer", dir: "out", label: "Current Status" },
      { with: "customer", dir: "in", label: "Rebook Request" },
      { with: "customer", dir: "out", label: "Prefilled Booking Form" },
    ],
    right: [
      // A slot check reads what is free, not what the customer's own
      // booking currently says. Those are two different reads and the
      // old sheet called them both "Current Status".
      { with: "D6", dir: "in", label: "Available Slots" },
      { with: "D6", dir: "out", label: "Appointment Details" },
      { with: "D6", dir: "in", label: "Current Status" },
      { with: "D6", dir: "in", label: "Saved Booking Details" },
    ],
  },
  {
    // The consultant runs the engagement, the accountant receives the
    // contract, and the customer reads the progress and the invoice.
    // Since 3 and 4 October the consultant also keeps the project's team
    // roster, connects courses to it, and reads how far each employee is.
    num: "10.0",
    name: "MANAGE PROJECT PROGRESS",
    // Since 9 October the contract comes first (its details encoded by
    // hand when they can't be read), the customer is picked from the
    // registered users, and a session that didn't push through takes a
    // reason before it is rescheduled. Since 10 October a held session
    // issues the course code its attendees type, and one that didn't push
    // through is rescheduled, then its no-show reasons are ticked and a
    // formal report drafted from them; minutes and reports are shared with
    // the customer.
    left: [
      { with: "admin", dir: "in", label: "Attached Project Document" },
      { with: "admin", dir: "in", label: "Encoded Project Details" },
      { with: "admin", dir: "in", label: "Selected Customer" },
      { with: "admin", dir: "in", label: "New Project Lead" },
      { with: "admin", dir: "in", label: "Meeting Plan Details" },
      { with: "admin", dir: "in", label: "Attendance Record" },
      { with: "admin", dir: "out", label: "Course Code" },
      { with: "admin", dir: "out", label: "Session Attendee List" },
      { with: "admin", dir: "in", label: "No-Show Reasons" },
      { with: "admin", dir: "out", label: "Drafted No-Show Report" },
      { with: "admin", dir: "in", label: "Edited No-Show Report" },
      { with: "admin", dir: "in", label: "Session Minutes" },
      { with: "admin", dir: "in", label: "Roster Member Details" },
      { with: "admin", dir: "in", label: "Connected Course Selection" },
      { with: "admin", dir: "out", label: "Team Course Progress" },
      { with: "accountant", dir: "out", label: "Shared Project Document" },
      { with: "customer", dir: "in", label: "Selected Project" },
      { with: "customer", dir: "out", label: "Document List" },
      { with: "customer", dir: "out", label: "Project Progress" },
      { with: "customer", dir: "out", label: "Issued Invoice" },
      { with: "customer", dir: "out", label: "Shared Minutes and Report" },
    ],
    right: [
      { with: "D1", dir: "in", label: "Registered Customer List" },
      { with: "D7", dir: "out", label: "Project Details" },
      { with: "D7", dir: "out", label: "Document Details" },
      { with: "D7", dir: "out", label: "Meeting Plan Records" },
      { with: "D7", dir: "out", label: "Attendance Details" },
      { with: "D7", dir: "out", label: "Course Code Details" },
      { with: "D7", dir: "in", label: "Session Check-Ins" },
      { with: "D7", dir: "out", label: "Session Minutes Records" },
      { with: "D7", dir: "out", label: "Updated Project Status" },
      { with: "D7", dir: "out", label: "Roster Details" },
      { with: "D7", dir: "out", label: "Connected Course Details" },
      { with: "D7", dir: "in", label: "Stored Project Records" },
      { with: "D4", dir: "in", label: "Enrollee Progress" },
      { with: "D8", dir: "in", label: "Invoice Details" },
    ],
  },
  {
    // Since 7 October: customers and staff listed apart, staff
    // deactivated (and reactivated), and the accounts customers deleted
    // kept in their own list — the consultant is told when one is deleted.
    // Since 8 October the consultant adds and edits accounts again; since 10
    // October the account added is an accountant's, customers are only
    // listed, and a staff account is deactivated or activated from Edit
    // (it read Block / Unblock on 10 October).
    num: "11.0",
    name: "MANAGE USER ACCOUNT",
    left: [
      { with: "admin", dir: "out", label: "User Account List" },
      { with: "admin", dir: "in", label: "New Accountant Details" },
      { with: "admin", dir: "in", label: "Account Update" },
      { with: "admin", dir: "in", label: "Deactivation Request" },
      { with: "admin", dir: "in", label: "Activation Request" },
      { with: "admin", dir: "in", label: "Block or Unblock Request" },
      { with: "admin", dir: "out", label: "Account Deletion Notice" },
      { with: "admin", dir: "out", label: "Deleted Account List" },
    ],
    right: [
      { with: "D1", dir: "in", label: "User Records" },
      { with: "D1", dir: "out", label: "New User Account" },
      { with: "D1", dir: "out", label: "Updated User Records" },
      { with: "D1", dir: "out", label: "Updated Account Status" },
    ],
  },
  {
    // Registrants and enrollees are read from D4, where 6.0 and 7.0
    // wrote them. Granting a course to companies writes the same
    // course-to-project link 10.0 does, from the course's side.
    num: "12.0",
    name: "MANAGE SERVICES CONTENT",
    left: [
      { with: "admin", dir: "in", label: "New Content Details" },
      { with: "admin", dir: "in", label: "Selected Content" },
      { with: "admin", dir: "in", label: "Meeting Link Details" },
      { with: "customer", dir: "out", label: "Meeting Link" },
      { with: "admin", dir: "out", label: "Subscriber/Feedback List" },
      { with: "admin", dir: "out", label: "Registrant List" },
      { with: "admin", dir: "out", label: "Enrollee List" },
      { with: "admin", dir: "in", label: "Course Access Grant" },
    ],
    right: [
      { with: "D2", dir: "out", label: "Content Details" },
      { with: "D2", dir: "out", label: "Updated Content Details" },
      { with: "D2", dir: "in", label: "Subscriber/Feedback Details" },
      { with: "D4", dir: "in", label: "Registrant Details" },
      { with: "D4", dir: "in", label: "Enrollee Details" },
      { with: "D7", dir: "in", label: "Active Project List" },
      { with: "D7", dir: "out", label: "Connected Course Details" },
    ],
  },
  {
    num: "13.0",
    name: "MANAGE INQUIRY",
    left: [
      { with: "admin", dir: "in", label: "Addressed Inquiry" },
      { with: "admin", dir: "out", label: "Inquiry List" },
      { with: "customer", dir: "out", label: "Inquiry Response" },
    ],
    right: [
      { with: "D3", dir: "in", label: "Inquiry Details" },
      { with: "D3", dir: "out", label: "Inquiry Response" },
    ],
  },
  {
    num: "14.0",
    name: "MANAGE APPOINTMENT",
    // Since 9 October the consultant opens a date to see everything on it, and
    // picking a time disables the other choices. Since 10 October the
    // rejection reason is picked from a list, and Block Schedule blocks the
    // whole day or certain slots — a blocked one reopens on a click.
    left: [
      { with: "admin", dir: "in", label: "Selected Date" },
      { with: "admin", dir: "in", label: "Chosen Time" },
      { with: "admin", dir: "in", label: "Approval Decision" },
      { with: "admin", dir: "in", label: "Rejection Reason" },
      { with: "admin", dir: "in", label: "Blocked Schedule" },
      { with: "admin", dir: "in", label: "Reopened Schedule" },
      { with: "admin", dir: "out", label: "Appointment List" },
      { with: "customer", dir: "out", label: "Booking Decision" },
      { with: "admin", dir: "in", label: "Meeting Link Details" },
      { with: "customer", dir: "out", label: "Meeting Link" },
    ],
    right: [
      { with: "D6", dir: "in", label: "Appointment Details" },
      { with: "D6", dir: "out", label: "Updated Appointment Details" },
    ],
  },
  {
    // An invoice and the payment that settles it are one ledger, and the
    // accountant works them together. No verification flow — the
    // accountant reads the payment list rather than approving it.
    num: "15.0",
    name: "MANAGE INVOICE AND PAYMENT",
    left: [
      { with: "accountant", dir: "in", label: "Encoded Invoice" },
      { with: "accountant", dir: "in", label: "Installment Schedule" },
      { with: "accountant", dir: "out", label: "Payment List" },
    ],
    right: [
      { with: "D8", dir: "out", label: "Invoice Details" },
      { with: "D8", dir: "out", label: "Updated Invoice Balance" },
      { with: "D5", dir: "in", label: "Submitted Payment" },
    ],
  },
  {
    // A report is a transformation of the ledger, not a view of it. It
    // reads payments and the invoices they settle; since courses stopped
    // being sold, nothing in D4 is a sale.
    num: "16.0",
    name: "GENERATE SALES REPORT",
    left: [
      { with: "accountant", dir: "in", label: "Report Period" },
      { with: "accountant", dir: "out", label: "Sales Report" },
    ],
    right: [
      { with: "D5", dir: "in", label: "Payment Records" },
      { with: "D8", dir: "in", label: "Invoice Details" },
    ],
  },
  {
    // New on 7 October. Every role opens Manage profile from its menu and
    // changes its own password there. The customer's My profile shows
    // their details and their progress — appointments, courses and
    // events, billing — and they add their company and can delete the
    // account. The accountant's shows their name and email.
    num: "17.0",
    name: "MANAGE PROFILE",
    left: [
      { with: "customer", dir: "out", label: "Profile Details" },
      { with: "customer", dir: "out", label: "Profile Summary and Project Progress" },
      { with: "customer", dir: "out", label: "Bookings and Appointment Status" },
      { with: "customer", dir: "out", label: "Registered Events" },
      { with: "customer", dir: "out", label: "Course Progress and Certificates" },
      { with: "customer", dir: "out", label: "Project Progress and Invoices" },
      { with: "customer", dir: "in", label: "Company Name" },
      { with: "customer", dir: "in", label: "Password Change" },
      { with: "customer", dir: "in", label: "Deletion Confirmation" },
      { with: "admin", dir: "out", label: "Profile Details" },
      { with: "admin", dir: "in", label: "Password Change" },
      { with: "accountant", dir: "out", label: "Profile Details" },
      { with: "accountant", dir: "in", label: "Password Change" },
    ],
    right: [
      { with: "D1", dir: "in", label: "Stored User Records" },
      { with: "D7", dir: "in", label: "Project Progress Details" },
      { with: "D6", dir: "in", label: "Appointment Details" },
      { with: "D4", dir: "in", label: "Event Registration Details" },
      { with: "D4", dir: "in", label: "Enrollment Details" },
      { with: "D8", dir: "in", label: "Invoice Details" },
      { with: "D1", dir: "out", label: "Updated Profile Details" },
      { with: "D1", dir: "out", label: "Updated Password" },
      { with: "D1", dir: "out", label: "Deleted Account Details" },
    ],
  },
];
