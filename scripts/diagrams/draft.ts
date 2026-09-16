/**
 * The team's own swimlane draft, corrected.
 *
 * The team drew this one themselves, simplified to the brief, and asked
 * for it to be checked and cleaned up without changing its format. So the
 * format is theirs: three partitions, sign in and fork per lane, a nested
 * fork under Browse Services Content, a short spine per process with its
 * decisions drawn inline, object nodes where something comes back from
 * another lane, and every branch ending on its own.
 *
 * What changed is listed in REVIEW below and shown on the page. Two
 * changes are notation rather than content, and both keep the draft's
 * look:
 *
 *   - Branch endings are flow finals (a circle with a cross), not
 *     activity finals. In UML an activity final ends the whole activity,
 *     so a customer finishing their feedback would stop their booking
 *     too. A flow final ends only the branch it sits on — which is what
 *     the draft meant by putting one at the foot of every branch.
 *
 *   - Choices use a hollow decision diamond closed by a hollow merge
 *     diamond. The draft opened two of them with a fork bar, which means
 *     "both at once", and closed them with a diamond, which means "one or
 *     the other".
 *
 * ── Rows are a schedule ─────────────────────────────────────────────
 *
 * A handoff between lanes is drawn along the gap above the row it lands
 * on, so it only reads if it runs down the page. The customer requests a
 * booking at row 7, the admin opens it at row 8, decides at 9, and the
 * decision reaches the customer at row 10. The build fails if a handoff
 * runs backwards.
 */

export type Kind = "start" | "action" | "object" | "decision" | "merge" | "fork" | "final";

export type DNode = {
  id: string;
  lane: string;
  col: number;
  row: number;
  kind: Kind;
  text?: string;
  state?: string;
  /** Fork bars only: columns spanned from `col`. Left out, the whole lane. */
  span?: number;
};

export type DEdge = { from: string; to: string; guard?: string };
export type DLane = { id: string; name: string; cols: number };

export const LANES: DLane[] = [
  { id: "customer", name: "Customer", cols: 8 },
  { id: "admin", name: "Admin", cols: 10 },
  { id: "accountant", name: "Accountant", cols: 5 },
];

const N: DNode[] = [];
const E: DEdge[] = [];

const node = (
  id: string,
  lane: string,
  col: number,
  row: number,
  kind: Kind,
  text?: string,
  state?: string,
  span?: number,
) => N.push({ id, lane, col, row, kind, text, state, span });
const act = (id: string, lane: string, col: number, row: number, text: string) =>
  node(id, lane, col, row, "action", text);
const obj = (id: string, lane: string, col: number, row: number, text: string, state: string) =>
  node(id, lane, col, row, "object", text, state);
const edge = (from: string, to: string, guard?: string) => E.push({ from, to, guard });
const chain = (...ids: string[]) => {
  for (let i = 1; i < ids.length; i++) edge(ids[i - 1], ids[i]);
};

/* ── Customer ───────────────────────────────────────────────────────── */

node("c-start", "customer", 3, 0, "start");
act("c-login", "customer", 3, 1, "Log In to the Web System");
node("c-fork", "customer", 0, 2, "fork");
chain("c-start", "c-login", "c-fork");

/* The services page is where a customer picks what to do, so enrolling,
   feedback, booking and registering hang off it — that part of the draft
   was right and stays. */
act("c-browse", "customer", 2, 3, "Browse Services Content");
node("c-bfork", "customer", 1, 4, "fork", undefined, undefined, 4);
edge("c-fork", "c-browse");
edge("c-browse", "c-bfork");

/* Courses. The premium/free decision was right in the draft. */
act("c-enroll", "customer", 1, 5, "Enroll Course");
node("c-tier", "customer", 1, 6, "decision");
act("c-pay", "customer", 0, 7, "Send Payment");
node("c-emerge", "customer", 1, 8, "merge");
act("c-grant", "customer", 1, 9, "Grant Access");
node("c-efin", "customer", 1, 10, "final");
edge("c-bfork", "c-enroll");
edge("c-enroll", "c-tier");
edge("c-tier", "c-pay", "premium course");
edge("c-tier", "c-emerge", "free course");
edge("c-pay", "c-emerge");
chain("c-emerge", "c-grant", "c-efin");

/* Feedback — 3.0, which the draft did not have at all. */
act("c-feedback", "customer", 2, 5, "Submit Feedback");
node("c-ffin", "customer", 2, 6, "final");
edge("c-bfork", "c-feedback");
edge("c-feedback", "c-ffin");

/* Appointments. */
act("c-book", "customer", 3, 5, "Book an Appointment");
act("c-slot", "customer", 3, 6, "Select Slot");
act("c-req", "customer", 3, 7, "Request Booking");
obj("c-dec", "customer", 3, 10, "Booking Decision", "issued");
obj("c-alink", "customer", 3, 12, "Meeting Link", "issued");
act("c-status", "customer", 3, 13, "View Appointment Status");
node("c-bfin", "customer", 3, 14, "final");
edge("c-bfork", "c-book");
chain("c-book", "c-slot", "c-req");
chain("c-dec", "c-alink", "c-status", "c-bfin");

/* Events. */
act("c-event", "customer", 4, 5, "Register Event");
obj("c-elink", "customer", 4, 9, "Meeting Link", "issued");
node("c-elinkfin", "customer", 4, 10, "final");
edge("c-bfork", "c-event");
chain("c-event", "c-elink", "c-elinkfin");

/* The assistant. The draft ran this straight to Inquiry Response, which
   says every question becomes an admin inquiry. It does not: when the
   assistant finds the answer it sends a recommendation and the branch is
   over. Only when it cannot does the customer send a formal inquiry. */
act("c-ai", "customer", 5, 3, "Utilize AI Assistance and Send Inquiry");
node("c-aid", "customer", 5, 4, "decision");
obj("c-rec", "customer", 5, 5, "Chatbot Recommendation", "issued");
node("c-recfin", "customer", 5, 6, "final");
act("c-send", "customer", 6, 5, "Send Inquiry");
obj("c-resp", "customer", 6, 9, "Inquiry Response", "issued");
node("c-respfin", "customer", 6, 10, "final");
edge("c-fork", "c-ai");
edge("c-ai", "c-aid");
edge("c-aid", "c-rec", "answer found");
edge("c-aid", "c-send", "cannot answer");
edge("c-rec", "c-recfin");
edge("c-resp", "c-respfin");

/* The engagement. The customer's own action is View Project List — the
   draft had Manage Project Lead sitting on the lane line, in both lanes
   at once, and "View Project Lead", which was merged away. */
act("c-vlist", "customer", 7, 3, "View Project List");
obj("c-prog", "customer", 7, 13, "Project Progress", "issued");
act("c-vdoc", "customer", 7, 14, "View Project Document");
obj("c-inv", "customer", 7, 15, "Issued Invoice", "issued");
act("c-vinv", "customer", 7, 16, "View Invoice");
node("c-pfin", "customer", 7, 17, "final");
edge("c-fork", "c-vlist");
chain("c-vlist", "c-prog", "c-vdoc", "c-inv", "c-vinv", "c-pfin");

/* ── Admin ──────────────────────────────────────────────────────────── */

node("a-start", "admin", 5, 0, "start");
act("a-login", "admin", 5, 1, "Log In to the Web System");
node("a-fork", "admin", 0, 2, "fork");
chain("a-start", "a-login", "a-fork");

/* Content. Publishing and editing are alternatives, so a decision opens
   them and a merge closes them — the draft used a fork bar here. */
act("a-content", "admin", 0, 3, "Manage Services Content");
node("a-cdec", "admin", 0, 4, "decision");
act("a-publish", "admin", 0, 5, "Publish Content");
act("a-edit", "admin", 1, 5, "Edit or Delete Content");
node("a-cmerge", "admin", 0, 6, "merge");
act("a-regs", "admin", 0, 7, "View Event Registrant");
act("a-clink", "admin", 0, 8, "Send Meeting Link by Email");
node("a-cfin", "admin", 0, 9, "final");
edge("a-fork", "a-content");
edge("a-content", "a-cdec");
edge("a-cdec", "a-publish", "publish");
edge("a-cdec", "a-edit", "edit or delete");
edge("a-publish", "a-cmerge");
edge("a-edit", "a-cmerge");
chain("a-cmerge", "a-regs", "a-clink", "a-cfin");

/* Inquiries. The admin now opens the inquiry and saves a reply before
   the email goes, and the inquiry arrives from the customer. */
act("a-inq", "admin", 2, 3, "Manage Inquiry");
act("a-viewinq", "admin", 2, 6, "View Inquiry");
act("a-save", "admin", 2, 7, "Save Response");
act("a-sendresp", "admin", 2, 8, "Send Email Response");
node("a-ifin", "admin", 2, 9, "final");
edge("a-fork", "a-inq");
chain("a-inq", "a-viewinq", "a-save", "a-sendresp", "a-ifin");

/* Appointments. Blocking a date and reviewing a request are two
   different jobs, so a decision splits them. A request is opened before
   it is decided, and the meeting link only follows an approval. */
act("a-appt", "admin", 3, 3, "Manage Appointment");
node("a-apdec", "admin", 3, 4, "decision");
act("a-block", "admin", 4, 5, "Block Schedule");
node("a-blockfin", "admin", 4, 6, "final");
act("a-viewbook", "admin", 3, 8, "View Booking Requests");
act("a-approve", "admin", 3, 9, "Reject or Approve Appointment");
node("a-apd", "admin", 3, 10, "decision");
act("a-sendlink", "admin", 3, 11, "Send Meeting Link by Email");
node("a-amerge", "admin", 3, 12, "merge");
node("a-afin", "admin", 3, 13, "final");
edge("a-fork", "a-appt");
edge("a-appt", "a-apdec");
edge("a-apdec", "a-viewbook", "review a request");
edge("a-apdec", "a-block", "block a date");
edge("a-block", "a-blockfin");
chain("a-viewbook", "a-approve", "a-apd");
edge("a-apd", "a-sendlink", "approved");
edge("a-apd", "a-amerge", "rejected");
chain("a-sendlink", "a-amerge", "a-afin");

/* The engagement, in the level-2 order: the lead is added, the contract
   attached and shared, the meetings planned and held, the minutes
   recorded — with the AI summarizer as an option — and only then is
   the progress updated for the customer to see. */
act("a-lead", "admin", 5, 3, "Manage Project Lead");
act("a-add", "admin", 5, 4, "Add New Project Lead");
act("a-contract", "admin", 5, 5, "Attach Project Contract");
act("a-plan", "admin", 5, 6, "Set Meeting Plan");
act("a-attend", "admin", 5, 7, "Record Meeting Attendance");
act("a-minutes", "admin", 5, 8, "Record Session Minutes");
node("a-useai", "admin", 5, 9, "decision");
act("a-sum", "admin", 6, 10, "Summarize Session Minutes");
node("a-lmerge", "admin", 5, 11, "merge");
act("a-progress", "admin", 5, 12, "Update Project Progress");
node("a-lfin", "admin", 5, 13, "final");
edge("a-fork", "a-lead");
chain("a-lead", "a-add", "a-contract", "a-plan", "a-attend", "a-minutes", "a-useai");
edge("a-useai", "a-sum", "use AI summarizer");
edge("a-useai", "a-lmerge", "keep as written");
edge("a-sum", "a-lmerge");
chain("a-lmerge", "a-progress", "a-lfin");

/* Accounts. The draft had this one right; only the diamonds change. */
act("a-user", "admin", 8, 3, "Manage User Account");
node("a-ud1", "admin", 8, 4, "decision");
act("a-adduser", "admin", 7, 5, "Add User Account");
node("a-ud2", "admin", 8, 5, "decision");
act("a-edituser", "admin", 8, 6, "Edit User Account");
act("a-deact", "admin", 9, 6, "Deactivate User Account");
node("a-umerge", "admin", 8, 7, "merge");
act("a-usave", "admin", 8, 8, "Save to User Records");
node("a-ufin", "admin", 8, 9, "final");
edge("a-fork", "a-user");
edge("a-user", "a-ud1");
edge("a-ud1", "a-adduser", "new staff member");
edge("a-ud1", "a-ud2", "existing account");
edge("a-ud2", "a-deact", "staff member has left");
edge("a-ud2", "a-edituser", "details changed");
edge("a-adduser", "a-umerge");
edge("a-edituser", "a-umerge");
edge("a-deact", "a-umerge");
chain("a-umerge", "a-usave", "a-ufin");

/* ── Accountant ─────────────────────────────────────────────────────── */

node("x-start", "accountant", 2, 0, "start");
act("x-login", "accountant", 2, 1, "Log In to the Web System");
node("x-fork", "accountant", 0, 2, "fork");
chain("x-start", "x-login", "x-fork");

/* Invoicing. The contract arrives from the admin; the invoice now goes
   out to the customer, and the payments come in to be checked. */
obj("x-doc", "accountant", 0, 6, "Shared Project Document", "issued");
act("x-inv", "accountant", 1, 7, "Manage Invoice and Payment");
act("x-enc", "accountant", 1, 8, "Encode Invoice");
node("x-idec", "accountant", 1, 9, "decision");
act("x-plan", "accountant", 2, 10, "Set Payment Plan");
node("x-imerge", "accountant", 1, 11, "merge");
act("x-issue", "accountant", 1, 12, "Issue Invoice");
obj("x-pobj", "accountant", 0, 12, "Customer Payment", "recorded");
act("x-plist", "accountant", 1, 13, "View Payment List");
node("x-ifin", "accountant", 1, 14, "final");
edge("x-fork", "x-inv");
edge("x-doc", "x-inv");
chain("x-inv", "x-enc", "x-idec");
edge("x-idec", "x-plan", "paid by instalments");
edge("x-idec", "x-imerge", "settled in full");
edge("x-plan", "x-imerge");
chain("x-imerge", "x-issue", "x-plist", "x-ifin");
edge("x-pobj", "x-plist");

/* Reporting. Compile Sales Data was missing, and the head and the step
   were both called Generate Sales Report. */
act("x-report", "accountant", 3, 3, "Generate Sales Report");
act("x-period", "accountant", 3, 4, "Select Report Period");
act("x-compile", "accountant", 3, 5, "Compile Sales Data");
node("x-rdec", "accountant", 3, 6, "decision");
act("x-export", "accountant", 3, 7, "Export Sales Report");
act("x-none", "accountant", 4, 7, "Show No Records for Period");
node("x-rmerge", "accountant", 3, 8, "merge");
node("x-rfin", "accountant", 3, 9, "final");
edge("x-fork", "x-report");
chain("x-report", "x-period", "x-compile", "x-rdec");
edge("x-rdec", "x-export", "records found");
edge("x-rdec", "x-none", "no records in period");
edge("x-export", "x-rmerge");
edge("x-none", "x-rmerge");
edge("x-rmerge", "x-rfin");

/* ── Handoffs between lanes ─────────────────────────────────────────── */

edge("c-req", "a-viewbook");
edge("a-approve", "c-dec");
edge("a-sendlink", "c-alink");
edge("a-clink", "c-elink");
edge("c-send", "a-viewinq");
edge("a-sendresp", "c-resp");
edge("a-progress", "c-prog");
edge("a-contract", "x-doc");
edge("x-issue", "c-inv");
edge("c-pay", "x-pobj");

export const DRAFT = { lanes: LANES, nodes: N, edges: E };

/* ─── What was wrong with the draft ──────────────────────────────────── */

export type Finding = {
  kind: "missing" | "wrong" | "notation" | "name";
  where: string;
  draft: string;
  fix: string;
};

export const REVIEW: Finding[] = [
  {
    kind: "missing",
    where: "Utilize AI Assistance and Send Inquiry",
    draft: "Goes straight to Inquiry Response, as if every question becomes an admin inquiry.",
    fix: "A decision after it. [answer found] → Chatbot Recommendation, and the branch ends. [cannot answer] → Send Inquiry, which goes to the admin.",
  },
  {
    kind: "missing",
    where: "Customer → Manage Inquiry",
    draft: "Nothing connects the customer's inquiry to the admin. The admin replies to an inquiry nobody sent.",
    fix: "Send Inquiry hands off to View Inquiry in the admin lane.",
  },
  {
    kind: "missing",
    where: "Submit Feedback",
    draft: "Not on the sheet. It is level-1 process 3.0.",
    fix: "Added under Browse Services Content, next to Enroll, Book and Register.",
  },
  {
    kind: "missing",
    where: "Manage Project Lead",
    draft: "No Add New Project Lead, no Set Meeting Plan, no Summarize Session Minutes, no Update Project Progress.",
    fix: "All four added, in the level-2 order 9.1 to 9.7. The AI summarizer is a decision: use it, or keep the minutes as written.",
  },
  {
    kind: "missing",
    where: "Manage Appointment",
    draft: "No View Booking Requests, and no approved/rejected split — so a meeting link goes out even when the booking is rejected.",
    fix: "View Booking Requests before Reject or Approve, then a decision: [approved] → Send Meeting Link by Email; [rejected] → straight to the merge.",
  },
  {
    kind: "missing",
    where: "Manage Inquiry",
    draft: "Manage Inquiry goes straight to sending the reply.",
    fix: "View Inquiry and Save Response added before Send Email Response.",
  },
  {
    kind: "missing",
    where: "Issue Invoice → Customer",
    draft: "The invoice the customer views is never sent by anyone.",
    fix: "Issue Invoice in the accountant lane hands off to Issued Invoice in the customer lane.",
  },
  {
    kind: "missing",
    where: "Send Payment → Accountant",
    draft: "The customer's payment never reaches the accountant.",
    fix: "Send Payment hands off to Customer Payment, which feeds View Payment List.",
  },
  {
    kind: "missing",
    where: "Generate Sales Report",
    draft: "Skips Compile Sales Data (15.2).",
    fix: "Added between Select Report Period and the records-found decision.",
  },
  {
    kind: "wrong",
    where: "Manage Project Lead",
    draft: "Sits on the line between the Customer and Admin lanes, so it belongs to both.",
    fix: "A node belongs to exactly one partition. It is the admin's. The customer's side starts with its own action, View Project List.",
  },
  {
    kind: "wrong",
    where: "Project Progress",
    draft: "Fed by Record Meeting Attendance.",
    fix: "Fed by Update Project Progress, which is the step that produces it.",
  },
  {
    kind: "wrong",
    where: "Attach Project Document",
    draft: "Comes after Record Session Minutes.",
    fix: "Second, right after the lead is added (9.2). The accountant cannot bill until the contract is shared.",
  },
  {
    kind: "wrong",
    where: "Manage Services Content → Browse Services Content",
    draft: "A control arrow from the admin into the customer's box. It says the customer cannot browse until the admin does something, and leaves Browse Services Content with two incoming flows and no merge.",
    fix: "Removed. Publishing and browsing are connected through the data, not by one person waiting on the other.",
  },
  {
    kind: "notation",
    where: "Manage Services Content, Manage Appointment",
    draft: "Alternatives opened with a fork bar and closed with a diamond.",
    fix: "A fork bar means both happen at once; a diamond means one or the other. These are choices, so both ends are diamonds.",
  },
  {
    kind: "notation",
    where: "Every branch ending",
    draft: "Activity finals (a filled dot in a ring) at the foot of every branch.",
    fix: "Flow finals (a circle with a cross). An activity final ends the whole activity, so finishing your feedback would stop your booking too. A flow final ends only its own branch — which is what the draft meant.",
  },
  {
    kind: "notation",
    where: "Every decision and merge",
    draft: "Filled diamonds.",
    fix: "Hollow diamonds. That is the UML symbol for a decision or a merge.",
  },
  {
    kind: "name",
    where: "View Project Lead",
    draft: "View Project Lead.",
    fix: "View Project List (9.8). View Project Lead was merged into Manage Project Lead.",
  },
  {
    kind: "name",
    where: "Attach Project Document",
    draft: "Attach Project Document.",
    fix: "Attach Project Contract (9.2).",
  },
  {
    kind: "name",
    where: ": Issue Invoice [issued]",
    draft: ": Issue Invoice [issued].",
    fix: ": Issued Invoice [issued]. Issue Invoice is the accountant's action; the customer receives the issued invoice.",
  },
  {
    kind: "name",
    where: "Send Inquiry Response",
    draft: "Send Inquiry Response.",
    fix: "Send Email Response (12.3).",
  },
  {
    kind: "name",
    where: "Grant Course Access",
    draft: "Grant Course Access.",
    fix: "Grant Access (6.5).",
  },
  {
    kind: "name",
    where: "Select Appointment Slot",
    draft: "Select Appointment Slot.",
    fix: "Select Slot (8.2).",
  },
  {
    kind: "name",
    where: "Generate Sales Report",
    draft: "Used for the branch and again for a step inside it.",
    fix: "Kept for the branch. The step after the decision is Export Sales Report.",
  },
];

export const KEPT: string[] = [
  "Three partitions, and each lane signs in and forks on its own.",
  "Enrolling, booking and registering hanging off Browse Services Content.",
  "The premium/free decision on Enroll Course, with Send Payment on the premium side.",
  "Booking Decision and Meeting Link as object nodes coming back from the admin.",
  "Shared Project Document as an object node feeding Manage Invoice and Payment.",
  "The two decisions on Manage User Account and the merge that closes them.",
  "The instalments decision on invoicing and the records-found decision on reporting.",
  "Every branch ending on its own rather than all running to one join.",
];
