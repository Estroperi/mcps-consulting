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
  { id: "admin", name: "ADMIN" },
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

export const PROCESSES: Process[] = [
  {
    // Registration Details and New Account Data are carried up from
    // level 2. Register stopped being a process of its own, but the data
    // it moved did not stop crossing the boundary, and a level-1 box that
    // never writes a new user cannot explain where D1 comes from.
    //
    // The error and reset paths are deliberately not here. They are
    // exception flows of the same conversation and are shown once, at
    // level 2, rather than tripling the width of this band.
    num: "1.0",
    name: "LOG IN",
    left: [
      { with: "customer", dir: "in", label: "Login Credentials" },
      { with: "customer", dir: "out", label: "Account Confirmation" },
      { with: "customer", dir: "in", label: "Registration Details" },
      { with: "admin", dir: "in", label: "Login Credentials" },
      { with: "admin", dir: "out", label: "Account Confirmation" },
      { with: "accountant", dir: "in", label: "Login Credentials" },
      { with: "accountant", dir: "out", label: "Account Confirmation" },
    ],
    right: [
      { with: "D1", dir: "in", label: "Stored User Records" },
      { with: "D1", dir: "out", label: "New Account Data" },
    ],
  },
  {
    // Subscribing lives in here rather than beside it. The customer
    // subscribes from the content they are already reading — it is a
    // step inside the visit, not a separate errand.
    num: "2.0",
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
    num: "3.0",
    name: "SUBMIT FEEDBACK",
    left: [{ with: "customer", dir: "in", label: "Feedback Details" }],
    right: [{ with: "D2", dir: "out", label: "Feedback Details" }],
  },
  {
    num: "4.0",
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
    num: "5.0",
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
    num: "6.0",
    name: "ENROLL COURSE",
    left: [
      { with: "customer", dir: "in", label: "Course Selection" },
      { with: "customer", dir: "out", label: "Course Access" },
    ],
    right: [
      { with: "D4", dir: "in", label: "Course Details" },
      { with: "D4", dir: "out", label: "Enrollee Details" },
      // A premium course opens only once the payment has landed. The
      // payment itself is 7.0's work — this is the read that gates
      // access, not a second way of taking money.
      { with: "D5", dir: "in", label: "Confirmed Payment" },
    ],
  },
  {
    num: "7.0",
    name: "SEND PAYMENT",
    left: [
      { with: "customer", dir: "in", label: "Payment Details" },
      { with: "customer", dir: "out", label: "Payment Confirmation" },
    ],
    right: [{ with: "D5", dir: "out", label: "Customer Payment" }],
  },
  {
    num: "8.0",
    name: "BOOK AN APPOINTMENT",
    left: [
      { with: "customer", dir: "in", label: "Preferred Slot" },
      { with: "customer", dir: "out", label: "Current Status" },
    ],
    right: [
      // A slot check reads what is free, not what the customer's own
      // booking currently says. Those are two different reads and the
      // old sheet called them both "Current Status".
      { with: "D6", dir: "in", label: "Available Slots" },
      { with: "D6", dir: "out", label: "Appointment Details" },
      { with: "D6", dir: "in", label: "Current Status" },
    ],
  },
  {
    // The old 10.0 and 15.0, merged. The customer's "view" was never a
    // separate transformation — it is the same records read by someone
    // with less authority over them.
    //
    // The contract arrives from the admin, and the accountant receives a
    // copy. The old level 2 had the accountant uploading it, which is
    // backwards: opening an engagement and saying what was agreed is the
    // admin's job, and the accountant bills against it.
    num: "9.0",
    name: "MANAGE PROJECT LEAD",
    left: [
      { with: "admin", dir: "in", label: "New Project Lead" },
      { with: "admin", dir: "in", label: "Attached Project Document" },
      { with: "admin", dir: "in", label: "Meeting Plan Details" },
      { with: "admin", dir: "in", label: "Attendance Record" },
      // The backlog, the event table and use case 4.16 all say session
      // minutes, and the built system writes them. The diagram was the
      // only place the step was missing, so the diagram moves.
      { with: "admin", dir: "in", label: "Session Minutes" },
      { with: "accountant", dir: "out", label: "Shared Project Document" },
      { with: "customer", dir: "in", label: "Selected Project" },
      { with: "customer", dir: "out", label: "Document List" },
      { with: "customer", dir: "out", label: "Project Progress" },
      { with: "customer", dir: "out", label: "Issued Invoice" },
    ],
    right: [
      // One write per thing written. This is the process that changed
      // most, and a level 2 whose five admin steps all send "Project
      // Details" to D7 tells the reader nothing about what each does.
      { with: "D7", dir: "out", label: "Project Details" },
      { with: "D7", dir: "out", label: "Document Details" },
      { with: "D7", dir: "out", label: "Meeting Plan Records" },
      { with: "D7", dir: "out", label: "Attendance Details" },
      { with: "D7", dir: "out", label: "Session Minutes Records" },
      { with: "D7", dir: "out", label: "Updated Project Status" },
      { with: "D7", dir: "in", label: "Stored Project Records" },
      { with: "D8", dir: "in", label: "Invoice Details" },
    ],
  },
  {
    num: "10.0",
    name: "MANAGE USER ACCOUNT",
    left: [
      { with: "admin", dir: "in", label: "New Account Details" },
      { with: "admin", dir: "in", label: "Account Update" },
      { with: "admin", dir: "in", label: "Deactivation Request" },
      { with: "admin", dir: "out", label: "User Account List" },
    ],
    right: [
      { with: "D1", dir: "in", label: "User Records" },
      { with: "D1", dir: "out", label: "New User Account" },
      { with: "D1", dir: "out", label: "Updated User Records" },
    ],
  },
  {
    // Registrants and enrollees are read from D4, not D2. They were
    // written to D4 by 5.0 and 6.0, and a list that is read from a
    // different store than it was written to is the single easiest
    // inconsistency for a panel to find.
    num: "11.0",
    name: "MANAGE SERVICES CONTENT",
    left: [
      { with: "admin", dir: "in", label: "New Content Details" },
      { with: "admin", dir: "in", label: "Selected Content" },
      // The admin reads the registrant list, puts the link in, and it
      // goes to everyone on it. Email Service stays off the boundary —
      // it is the channel, not a party — so the arrow runs to the
      // Customer and the channel is named in the process.
      { with: "admin", dir: "in", label: "Meeting Link Details" },
      { with: "customer", dir: "out", label: "Meeting Link" },
      { with: "admin", dir: "out", label: "Subscriber/Feedback List" },
      { with: "admin", dir: "out", label: "Registrant List" },
      { with: "admin", dir: "out", label: "Enrollee List" },
    ],
    right: [
      { with: "D2", dir: "out", label: "Content Details" },
      { with: "D2", dir: "out", label: "Updated Content Details" },
      { with: "D2", dir: "in", label: "Subscriber/Feedback Details" },
      { with: "D4", dir: "in", label: "Registrant Details" },
      { with: "D4", dir: "in", label: "Enrollee Details" },
    ],
  },
  {
    // The reply reaches the customer, and the diagram has to say so.
    // Sending it is a process at level 2, not an entity: the panel's
    // objection was to Email Service sitting on the boundary as though
    // it were a party to the system, not to the sending itself. Named
    // for what it does rather than for the channel, so nobody has to
    // ask where SMS went.
    num: "12.0",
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
    num: "13.0",
    name: "MANAGE APPOINTMENT",
    left: [
      { with: "admin", dir: "in", label: "Approval Decision" },
      // Blocking out a slot is not an approval — nobody asked for it.
      { with: "admin", dir: "in", label: "Blocked Slot" },
      { with: "admin", dir: "out", label: "Appointment List" },
      // Two things reach the customer and they are not the same thing.
      // The decision goes out either way, carrying the reason when the
      // booking is turned down. The link only follows an approval —
      // there is no link to send for a booking that did not happen.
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
    // The old 16.0 and 17.0, merged: an invoice and the payment that
    // settles it are one ledger, and the accountant works them together.
    // No verification flow — the payment arrives already confirmed by
    // 7.0, and the accountant reads the list rather than approving it.
    num: "14.0",
    name: "MANAGE INVOICE AND PAYMENT",
    left: [
      { with: "accountant", dir: "in", label: "Encoded Invoice" },
      { with: "accountant", dir: "in", label: "Installment Schedule" },
      { with: "accountant", dir: "out", label: "Payment List" },
    ],
    right: [
      { with: "D8", dir: "out", label: "Invoice Details" },
      // Settling an invoice is a different write from drafting one.
      { with: "D8", dir: "out", label: "Updated Invoice Balance" },
      { with: "D5", dir: "in", label: "Submitted Payment" },
    ],
  },
  {
    // A report is a transformation of the ledger, not a view of it —
    // which is why it earns a process where "View Project Lead" did not.
    //
    // It reads D4 as well as the two money stores, because a sales line
    // that cannot name what was sold is a number without a subject. The
    // course or event a payment settled lives in D4.
    num: "15.0",
    name: "GENERATE SALES REPORT",
    left: [
      { with: "accountant", dir: "in", label: "Report Period" },
      { with: "accountant", dir: "out", label: "Sales Report" },
    ],
    right: [
      { with: "D5", dir: "in", label: "Payment Records" },
      { with: "D8", dir: "in", label: "Invoice Details" },
      { with: "D4", dir: "in", label: "Enrollment Details" },
    ],
  },
];
