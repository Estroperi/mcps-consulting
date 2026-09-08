/**
 * The DFD, as data.
 *
 * Written as a model rather than as SVG because the diagram has to
 * survive review: a panelist asks for two processes to be merged, and
 * that should be an edit to a list — not a redrawing exercise where
 * every arrow downstream is re-aimed by hand and one of them gets missed.
 *
 * Revision after the defence. What the panel asked for:
 *   1. Drop Visitor and Email Service as entities. A visitor is a
 *      customer who hasn't signed in yet, and email is a mechanism
 *      rather than a party to the system.
 *   2. Merge "Utilize AI Assistance" with "Send Inquiry" — the chatbot
 *      escalating into a formal inquiry is one path, not two.
 *   3. Merge "View Project Lead" into "Manage Project Lead".
 *   4. Merge "Verify Payment" with "Manage Invoice".
 *   5. Add sales reporting for the accountant, and stop modelling
 *      read-only "View X" as a top-level process.
 *
 * Processes the panel didn't raise keep the flows they already had.
 * Consistency across revisions is the point of writing this down.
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
  { id: "D3", name: "Payment Records" },
  { id: "D4", name: "Appointment Records" },
  { id: "D5", name: "Inquiry Records" },
  { id: "D6", name: "Project Records" },
  { id: "D7", name: "Invoice Records" },
];

export const PROCESSES: Process[] = [
  {
    num: "1.0",
    name: "REGISTER",
    left: [
      { with: "customer", dir: "in", label: "Registration Details" },
      { with: "customer", dir: "out", label: "Account Confirmation" },
    ],
    right: [
      { with: "D1", dir: "out", label: "New Account Data" },
      { with: "D1", dir: "in", label: "Stored User Records" },
    ],
  },
  {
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
    num: "3.0",
    name: "VIEW SERVICES CONTENT",
    left: [
      { with: "customer", dir: "in", label: "Page Request" },
      { with: "customer", dir: "out", label: "Content List" },
      { with: "customer", dir: "in", label: "Subscription/Feedback" },
    ],
    right: [
      { with: "D2", dir: "in", label: "Published Content" },
      { with: "D2", dir: "out", label: "Subscribe/Feedback Details" },
    ],
  },
  {
    // The merge the panel asked for. One path: ask the assistant, and
    // when it cannot answer, that same thread becomes a formal inquiry
    // carrying its own transcript. Two processes described a handover
    // the customer never actually performs.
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
      { with: "D5", dir: "out", label: "Inquiry Details" },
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
      { with: "D2", dir: "in", label: "Event Details" },
      { with: "D2", dir: "out", label: "Event Registrant Details" },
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
      { with: "D2", dir: "in", label: "Course Details" },
      { with: "D2", dir: "out", label: "Enrollee Details" },
    ],
  },
  {
    num: "7.0",
    name: "SEND PAYMENT",
    left: [
      { with: "customer", dir: "in", label: "Payment Details" },
      { with: "customer", dir: "out", label: "Payment Confirmation" },
    ],
    right: [
      { with: "D3", dir: "out", label: "Customer Payment" },
      { with: "D7", dir: "in", label: "Invoice Details" },
    ],
  },
  {
    num: "8.0",
    name: "BOOK AN APPOINTMENT",
    left: [
      { with: "customer", dir: "in", label: "Preferred Slot" },
      { with: "customer", dir: "out", label: "Current Status" },
    ],
    right: [
      { with: "D4", dir: "out", label: "Appointment Details" },
      { with: "D4", dir: "in", label: "Current Status" },
    ],
  },
  {
    // 10.0 and 15.0 merged. The customer's "view" was never a separate
    // transformation — it is the same records read by someone with less
    // authority over them.
    num: "9.0",
    name: "MANAGE PROJECT LEAD",
    left: [
      { with: "admin", dir: "in", label: "New Project Lead" },
      { with: "admin", dir: "in", label: "Attached Project Document" },
      { with: "admin", dir: "in", label: "Meeting Plan Details" },
      { with: "admin", dir: "in", label: "Attendance Record" },
      // The contract arrives from the admin, not the accountant. Opening
      // an engagement and saying what was agreed is the admin's; the
      // accountant bills against it. The old diagram had the accountant
      // attaching it, and so did the code — see canEditLeads.
      { with: "admin", dir: "in", label: "Attached Project Contract" },
      { with: "accountant", dir: "out", label: "Shared Project Documents" },
      { with: "customer", dir: "in", label: "Selected Project" },
      { with: "customer", dir: "out", label: "Document List" },
      { with: "customer", dir: "out", label: "Project Progress" },
    ],
    right: [
      { with: "D6", dir: "out", label: "Project Details" },
      { with: "D6", dir: "in", label: "Stored Project Records" },
    ],
  },
  {
    num: "10.0",
    name: "MANAGE USER ACCOUNT",
    left: [
      { with: "admin", dir: "in", label: "Account Update" },
      { with: "admin", dir: "out", label: "User Account List" },
    ],
    right: [
      { with: "D1", dir: "in", label: "User Records" },
      { with: "D1", dir: "out", label: "Updated User Records" },
    ],
  },
  {
    num: "11.0",
    name: "MANAGE SERVICES CONTENT",
    left: [
      { with: "admin", dir: "in", label: "New Content Details" },
      { with: "admin", dir: "out", label: "Subscriber/Feedback List" },
      { with: "admin", dir: "out", label: "Registrant List" },
      { with: "admin", dir: "out", label: "Enrollee List" },
    ],
    right: [
      { with: "D2", dir: "out", label: "Content Details" },
      { with: "D2", dir: "in", label: "Subscriber/Feedback Details" },
      { with: "D2", dir: "in", label: "Registrant Details" },
      { with: "D2", dir: "in", label: "Enrollee Details" },
    ],
  },
  {
    num: "12.0",
    name: "MANAGE APPOINTMENT",
    left: [
      { with: "admin", dir: "in", label: "Approval Decision" },
      { with: "admin", dir: "out", label: "Appointment List" },
    ],
    right: [
      { with: "D4", dir: "in", label: "Appointment Details" },
      { with: "D4", dir: "out", label: "Updated Appointment Details" },
    ],
  },
  {
    num: "13.0",
    name: "MANAGE INQUIRY",
    left: [
      { with: "admin", dir: "in", label: "Addressed Inquiry" },
      { with: "admin", dir: "out", label: "Inquiry List" },
    ],
    right: [
      { with: "D5", dir: "in", label: "Inquiry Details" },
      { with: "D5", dir: "out", label: "Inquiry Response" },
    ],
  },
  {
    // 16.0 and 17.0 merged: an invoice and the payment that settles it
    // are one ledger, and the accountant works them together.
    num: "14.0",
    name: "MANAGE INVOICE AND PAYMENT",
    left: [
      { with: "accountant", dir: "in", label: "Encoded Invoice" },
      { with: "accountant", dir: "in", label: "Verification Decision" },
      { with: "accountant", dir: "out", label: "Payment List" },
      { with: "customer", dir: "out", label: "Issued Invoice" },
    ],
    right: [
      { with: "D7", dir: "out", label: "Invoice Details" },
      { with: "D3", dir: "in", label: "Submitted Payment" },
      { with: "D3", dir: "out", label: "Verified Payment" },
    ],
  },
  {
    // Added on the panel's instruction. A report is a transformation of
    // the ledger, not a view of it — which is why it earns a process
    // where "View Project Lead" did not.
    num: "15.0",
    name: "GENERATE SALES REPORT",
    left: [
      { with: "accountant", dir: "in", label: "Report Period" },
      { with: "accountant", dir: "out", label: "Sales Report" },
    ],
    right: [
      { with: "D3", dir: "in", label: "Verified Payment Records" },
      { with: "D7", dir: "in", label: "Issued Invoice Records" },
    ],
  },
];
