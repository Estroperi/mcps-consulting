/**
 * The major processes, and a diagram set for each.
 *
 * The brief is specific about what counts. A major process is a workflow
 * somebody sits down to do; Add, Edit, Delete, Search and View are steps
 * inside one, not processes of their own. So there is no "Add User
 * Account" diagram — there is one User Account Management diagram with
 * adding, editing and deactivating as branches inside it.
 *
 * Two level-1 processes are combined into one major process only where
 * they are a single continuous workflow with a handover in the middle:
 * the customer asks the assistant and the admin answers, the customer
 * books and the admin decides, the customer enrols and then pays.
 * Invoicing and sales reporting are both the accountant's and both
 * financial, and they are still separate — a report is not the next step
 * after an invoice, it is a different job done at a different time.
 *
 * ── Laying out an activity diagram ──────────────────────────────────
 *
 * Every node has a row (down the page) and a column: 0 is the spine,
 * -1 and +1 are branches either side of it. Two nodes may share a row
 * only if they are in different columns.
 *
 * That is what keeps the lines apart. A spine edge is a straight drop.
 * A branch leaves a decision sideways from its left or right point and
 * comes back into a merge the same way, so nothing is ever drawn on top
 * of the spine. Where two branches rejoin at the same merge, they are
 * put on opposite sides of it — which is the whole reason columns run
 * negative as well as positive.
 */

/* ─── Activity ───────────────────────────────────────────────────────── */

export type ANodeKind = "start" | "end" | "action" | "decision" | "merge";

export type ANode = {
  id: string;
  kind: ANodeKind;
  text?: string;
  /** Down the page. */
  row: number;
  /** 0 is the spine; a branch steps out to -1 or +1. */
  col: number;
};

export type AEdge = { from: string; to: string; guard?: string };

/* ─── Sequence ───────────────────────────────────────────────────────── */

export type SLifeline = { id: string; name: string; actor: boolean };
export type SMessage = {
  from: string;
  to: string;
  kind: "call" | "return" | "self";
  text: string;
};

/* ─── One major process ──────────────────────────────────────────────── */

export type Major = {
  num: string;
  name: string;
  /** Level-1 processes this diagram is the whole of. */
  covers: string[];
  /** Level-1 processes it borrows a step from, drawn in full elsewhere. */
  shares?: string[];
  /** One line: what the process is. */
  what: string;
  /** Why these level-1 processes are one workflow, where more than one. */
  why?: string;
  activity: { nodes: ANode[]; edges: AEdge[] };
  sequence: { lifelines: SLifeline[]; messages: SMessage[] };
};

const CUST: SLifeline = { id: "cust", name: "CUSTOMER", actor: true };
const ADMIN: SLifeline = { id: "admin", name: "ADMIN", actor: true };
const ACCT: SLifeline = { id: "acct", name: "ACCOUNTANT", actor: true };
const WEB: SLifeline = { id: "web", name: ": Web System", actor: false };
const DB: SLifeline = { id: "db", name: ": Database", actor: false };
const MAIL: SLifeline = { id: "mail", name: ": Email Service", actor: false };
const AI: SLifeline = { id: "ai", name: ": AI Service", actor: false };
const PAY: SLifeline = { id: "pay", name: ": Payment Gateway", actor: false };

/** Shorthand, so the node lists below stay readable. */
const a = (id: string, row: number, col: number, text: string): ANode => ({ id, kind: "action", row, col, text });
const d = (id: string, row: number, col: number): ANode => ({ id, kind: "decision", row, col });
const mg = (id: string, row: number, col: number): ANode => ({ id, kind: "merge", row, col });
const st = (id: string, row: number, col: number): ANode => ({ id, kind: "start", row, col });
const en = (id: string, row: number, col: number): ANode => ({ id, kind: "end", row, col });
const e = (from: string, to: string, guard?: string): AEdge => ({ from, to, guard });

export const MAJORS: Major[] = [
  /* ── MP-01 ───────────────────────────────────────────────────────── */
  {
    num: "MP-01",
    name: "Account Access",
    covers: ["1.0"],
    what: "Getting into the system, and creating an account for somebody who has not got one.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("open", 1, 0, "Open the Web System"),
        d("has", 2, 0),
        a("reg", 3, -1, "Enter Registration Details"),
        a("creds", 3, 0, "Enter Login Credentials"),
        a("create", 4, -1, "Create Customer Account"),
        a("conf", 5, -1, "Send Account Confirmation"),
        mg("m1", 6, 0),
        a("check", 7, 0, "Validate Credentials"),
        d("valid", 8, 0),
        a("auth", 9, 0, "Authenticate User Role"),
        a("err", 9, 1, "Show Login Error"),
        a("dash", 10, 0, "Open Role Dashboard"),
        a("rp", 10, 1, "Reset Password"),
        en("e", 11, 0),
      ],
      edges: [
        e("s", "open"), e("open", "has"),
        e("has", "creds", "has an account"),
        e("has", "reg", "no account yet"),
        e("reg", "create"), e("create", "conf"), e("conf", "m1"),
        e("creds", "m1"),
        e("m1", "check"), e("check", "valid"),
        e("valid", "auth", "credentials match"),
        e("valid", "err", "credentials wrong"),
        e("auth", "dash"), e("dash", "e"),
        e("err", "rp"), e("rp", "m1", "password reset"),
      ],
    },
    sequence: {
      lifelines: [CUST, WEB, DB, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "openLogIn()" },
        { from: "cust", to: "web", kind: "call", text: "submitRegistrationDetails(name, email, password)" },
        { from: "web", to: "db", kind: "call", text: "writeNewAccountData()" },
        { from: "web", to: "mail", kind: "call", text: "sendAccountConfirmation(email)" },
        { from: "mail", to: "cust", kind: "call", text: "Account Confirmation" },
        { from: "cust", to: "web", kind: "call", text: "submitLoginCredentials(email, password)" },
        { from: "web", to: "db", kind: "call", text: "readStoredUserRecords(email)" },
        { from: "db", to: "web", kind: "return", text: "Stored User Records" },
        { from: "web", to: "web", kind: "self", text: "validateCredentials()" },
        { from: "web", to: "cust", kind: "return", text: "Role Dashboard / Login Error Message" },
      ],
    },
  },

  /* ── MP-02 ───────────────────────────────────────────────────────── */
  {
    num: "MP-02",
    name: "Content Browsing and Feedback",
    covers: ["2.0", "3.0"],
    what: "Reading the public site, following it for updates, and saying something about it.",
    why: "Subscribing and leaving feedback both happen from inside the content the customer is already reading. It is one visit, not three errands, and the content is what the feedback is about.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("browse", 1, 0, "Browse Services Content"),
        a("view", 2, 0, "View Content Details"),
        d("dsub", 3, 0),
        a("sub", 4, 1, "Subscribe to Updates"),
        mg("m1", 5, 0),
        d("dfb", 6, 0),
        a("fb", 7, 1, "Submit Feedback"),
        mg("m2", 8, 0),
        en("e", 9, 0),
      ],
      edges: [
        e("s", "browse"), e("browse", "view"), e("view", "dsub"),
        e("dsub", "sub", "wants updates"),
        e("dsub", "m1", "not subscribing"),
        e("sub", "m1"),
        e("m1", "dfb"),
        e("dfb", "fb", "has feedback to give"),
        e("dfb", "m2", "no feedback"),
        e("fb", "m2"),
        e("m2", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, WEB, DB],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "browseServicesContent(section)" },
        { from: "web", to: "db", kind: "call", text: "readPublishedContent()" },
        { from: "db", to: "web", kind: "return", text: "Published Content" },
        { from: "web", to: "cust", kind: "return", text: "Content List" },
        { from: "cust", to: "web", kind: "call", text: "viewContentDetails(contentId)" },
        { from: "cust", to: "web", kind: "call", text: "subscribeToUpdates(email)" },
        { from: "web", to: "db", kind: "call", text: "writeSubscriberDetails()" },
        { from: "cust", to: "web", kind: "call", text: "submitFeedback(rating, comment)" },
        { from: "web", to: "db", kind: "call", text: "writeFeedbackDetails()" },
        { from: "web", to: "cust", kind: "return", text: "Feedback Confirmation" },
      ],
    },
  },

  /* ── MP-03 ───────────────────────────────────────────────────────── */
  {
    num: "MP-03",
    name: "AI Assistance and Inquiry Handling",
    covers: ["4.0", "12.0"],
    what: "Asking the AI assistant a question, and the admin answering it when the assistant cannot.",
    why: "One continuous workflow with a handover in the middle. The inquiry the admin opens is the same thread the customer started with the assistant, transcript and all — drawn apart, the transcript would arrive from nowhere.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("ask", 1, 0, "Ask AI Assistance"),
        a("read", 2, 0, "Read Inquiry"),
        a("search", 3, 0, "Search Published Content"),
        d("found", 4, 0),
        a("send", 5, 0, "Send Inquiry to Admin"),
        a("rec", 5, 1, "Send Chatbot Recommendation"),
        a("store", 6, 0, "Record Inquiry Details"),
        a("vi", 7, 0, "View Inquiry"),
        a("resp", 8, 0, "Save Inquiry Response"),
        a("email", 9, 0, "Send Email Response"),
        a("close", 10, 0, "Close Inquiry"),
        mg("m", 11, 0),
        en("e", 12, 0),
      ],
      edges: [
        e("s", "ask"), e("ask", "read"), e("read", "search"), e("search", "found"),
        e("found", "send", "cannot fully answer"),
        e("found", "rec", "answer found in content"),
        e("rec", "m"),
        e("send", "store"), e("store", "vi"), e("vi", "resp"),
        e("resp", "email"), e("email", "close"), e("close", "m"), e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, ADMIN, WEB, AI, DB, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "askAIAssistance(question)" },
        { from: "web", to: "db", kind: "call", text: "readPublishedContent()" },
        { from: "db", to: "web", kind: "return", text: "Published Content" },
        { from: "web", to: "ai", kind: "call", text: "searchAnswer(question, content)" },
        { from: "ai", to: "web", kind: "return", text: "Chatbot Recommendation" },
        { from: "web", to: "cust", kind: "return", text: "Chatbot Recommendation" },
        { from: "cust", to: "web", kind: "call", text: "sendInquiry(message, transcript)" },
        { from: "web", to: "db", kind: "call", text: "writeInquiryDetails()" },
        { from: "admin", to: "web", kind: "call", text: "viewInquiry()" },
        { from: "web", to: "db", kind: "call", text: "readInquiryDetails()" },
        { from: "db", to: "web", kind: "return", text: "Inquiry Details" },
        { from: "admin", to: "web", kind: "call", text: "saveInquiryResponse(reply)" },
        { from: "web", to: "db", kind: "call", text: "writeInquiryResponse()" },
        { from: "web", to: "mail", kind: "call", text: "sendEmailResponse()" },
        { from: "mail", to: "cust", kind: "call", text: "Inquiry Response" },
      ],
    },
  },

  /* ── MP-04 ───────────────────────────────────────────────────────── */
  {
    num: "MP-04",
    name: "Event Registration",
    covers: ["5.0"],
    shares: ["11.0"],
    what: "Taking a seat at an event, and receiving the meeting link the admin sends to the registrants.",
    why: "The admin's send is the second half of the customer's registration: the registrant list is what decides who the link goes to. Managing the event itself belongs to Content Management (MP-08); only the two steps that finish a registration are drawn here.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("ve", 1, 0, "View Event"),
        d("open", 2, 0),
        a("reg", 3, 0, "Submit Event Registration"),
        a("full", 3, 1, "Show Event Unavailable"),
        a("val", 4, 0, "Validate Event Registration"),
        a("save", 5, 0, "Save Event Registrant Details"),
        a("conf", 6, 0, "Send Registration Confirmation"),
        a("list", 7, 0, "View Event Registrant"),
        a("link", 8, 0, "Send Meeting Link by Email"),
        mg("m", 9, 0),
        en("e", 10, 0),
      ],
      edges: [
        e("s", "ve"), e("ve", "open"),
        e("open", "reg", "seats available"),
        e("open", "full", "event closed or full"),
        e("full", "m"),
        e("reg", "val"), e("val", "save"), e("save", "conf"),
        e("conf", "list"), e("list", "link"), e("link", "m"), e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, ADMIN, WEB, DB, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "viewEvent()" },
        { from: "web", to: "db", kind: "call", text: "readEventDetails()" },
        { from: "db", to: "web", kind: "return", text: "Event Details" },
        { from: "cust", to: "web", kind: "call", text: "submitEventRegistration(name, email)" },
        { from: "web", to: "web", kind: "self", text: "validateEventRegistration()" },
        { from: "web", to: "db", kind: "call", text: "writeEventRegistrantDetails()" },
        { from: "web", to: "mail", kind: "call", text: "sendRegistrationConfirmation()" },
        { from: "mail", to: "cust", kind: "call", text: "Registration Confirmation" },
        { from: "admin", to: "web", kind: "call", text: "viewEventRegistrant()" },
        { from: "db", to: "web", kind: "return", text: "Event Registrant Details" },
        { from: "admin", to: "web", kind: "call", text: "sendMeetingLink(eventId, link)" },
        { from: "web", to: "mail", kind: "call", text: "sendToRegistrantList()" },
        { from: "mail", to: "cust", kind: "call", text: "Meeting Link" },
      ],
    },
  },

  /* ── MP-05 ───────────────────────────────────────────────────────── */
  {
    num: "MP-05",
    name: "Course Enrollment and Payment",
    covers: ["6.0", "7.0"],
    what: "Enrolling in a course, paying for it when it is a premium one, and getting access.",
    why: "A premium enrolment is not finished until it is paid for. The payment is the middle of this workflow, not a separate errand, and the enrolment is what the payment is against.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("vc", 1, 0, "View Course"),
        a("sel", 2, 0, "Select Course"),
        d("tier", 3, 0),
        a("free", 4, -1, "Enroll Free Course"),
        a("prem", 4, 0, "Enroll Premium Course"),
        a("amt", 5, 0, "Check Payment Amount"),
        a("meth", 6, 0, "Select Payment Method"),
        a("pay", 7, 0, "Confirm Payment"),
        d("ok", 8, 0),
        a("fail", 9, 1, "Show Payment Not Completed"),
        mg("m", 10, 0),
        a("grant", 11, 0, "Grant Course Access"),
        a("saveEnr", 12, 0, "Save Enrollee Details"),
        mg("m2", 13, 0),
        en("e", 14, 0),
      ],
      edges: [
        e("s", "vc"), e("vc", "sel"), e("sel", "tier"),
        e("tier", "prem", "premium course"),
        e("tier", "free", "free course"),
        e("free", "m"),
        e("prem", "amt"), e("amt", "meth"), e("meth", "pay"), e("pay", "ok"),
        e("ok", "m", "payment recorded"),
        e("ok", "fail", "payment not completed"),
        e("fail", "m2"),
        e("m", "grant"), e("grant", "saveEnr"), e("saveEnr", "m2"), e("m2", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, WEB, PAY, DB],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "viewCourse()" },
        { from: "web", to: "db", kind: "call", text: "readCourseDetails()" },
        { from: "db", to: "web", kind: "return", text: "Course Details" },
        { from: "cust", to: "web", kind: "call", text: "selectCourse(courseId)" },
        { from: "web", to: "web", kind: "self", text: "checkPaymentAmount()" },
        { from: "cust", to: "web", kind: "call", text: "confirmPayment(method, amount)" },
        { from: "web", to: "pay", kind: "call", text: "charge(amount, reference)" },
        { from: "pay", to: "web", kind: "return", text: "Payment Confirmation" },
        { from: "web", to: "db", kind: "call", text: "writeCustomerPayment()" },
        { from: "web", to: "db", kind: "call", text: "writeEnrolleeDetails()" },
        { from: "web", to: "cust", kind: "return", text: "Course Access" },
      ],
    },
  },

  /* ── MP-06 ───────────────────────────────────────────────────────── */
  {
    num: "MP-06",
    name: "Appointment Booking and Scheduling",
    covers: ["8.0", "13.0"],
    what: "Asking for a consultation slot, and the admin deciding on it.",
    why: "A booking request without a decision is not a booking. The customer's half and the admin's half are one workflow with a wait in the middle, and the rejection reason and the meeting link are both answers to the same request.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("avail", 1, 0, "Check Availability"),
        d("free", 2, 0),
        a("slot", 3, 0, "Select Appointment Slot"),
        a("none", 3, 1, "Show No Available Slot"),
        a("req", 4, 0, "Request Booking"),
        a("vb", 5, 0, "View Booking Request"),
        d("appr", 6, 0),
        a("rejd", 7, -1, "Send Booking Decision with Reason"),
        a("acc", 7, 0, "Send Booking Decision"),
        a("link", 8, 0, "Send Meeting Link by Email"),
        mg("m", 9, 0),
        a("status", 10, 0, "View Appointment Status"),
        mg("m2", 11, 0),
        en("e", 12, 0),
      ],
      edges: [
        e("s", "avail"), e("avail", "free"),
        e("free", "slot", "slot available"),
        e("free", "none", "no slot available"),
        e("none", "m2"),
        e("slot", "req"), e("req", "vb"), e("vb", "appr"),
        e("appr", "acc", "approved"),
        e("appr", "rejd", "rejected"),
        e("rejd", "m"),
        e("acc", "link"), e("link", "m"),
        e("m", "status"), e("status", "m2"), e("m2", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, ADMIN, WEB, DB, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "checkAvailability(date)" },
        { from: "web", to: "db", kind: "call", text: "readAppointmentDetails()" },
        { from: "db", to: "web", kind: "return", text: "Available Slots" },
        { from: "cust", to: "web", kind: "call", text: "requestBooking(slot, concern)" },
        { from: "web", to: "db", kind: "call", text: "writeBookingRequest()" },
        { from: "admin", to: "web", kind: "call", text: "viewBookingRequest()" },
        { from: "db", to: "web", kind: "return", text: "Appointment Details" },
        { from: "admin", to: "web", kind: "call", text: "sendBookingDecision(approve, reason)" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedAppointmentDetails()" },
        { from: "web", to: "mail", kind: "call", text: "sendBookingDecision()" },
        { from: "mail", to: "cust", kind: "call", text: "Booking Decision" },
        { from: "admin", to: "web", kind: "call", text: "sendMeetingLink(appointmentId, link)" },
        { from: "web", to: "mail", kind: "call", text: "sendToApprovedBooking()" },
        { from: "mail", to: "cust", kind: "call", text: "Meeting Link" },
        { from: "cust", to: "web", kind: "call", text: "viewAppointmentStatus()" },
        { from: "web", to: "cust", kind: "return", text: "Appointment Status" },
      ],
    },
  },

  /* ── MP-07 ───────────────────────────────────────────────────────── */
  {
    num: "MP-07",
    name: "Project Lead Management",
    covers: ["9.0"],
    what: "Running an engagement: contract, meeting plan, attendance, minutes, and the progress the customer sees.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("lead", 1, 0, "Add New Project Lead"),
        a("contract", 2, 0, "Attach Project Contract"),
        a("share", 3, 0, "Share Project Document"),
        a("plan", 4, 0, "Set Meeting Plan"),
        a("attend", 5, 0, "Record Meeting Attendance"),
        a("minutes", 6, 0, "Record Session Minutes"),
        d("useai", 7, 0),
        a("sum", 8, 1, "Summarize Session Minutes"),
        mg("m", 9, 0),
        a("prog", 10, 0, "Update Project Progress"),
        a("vlist", 11, 0, "View Project List"),
        a("vdoc", 12, 0, "View Project Document"),
        en("e", 13, 0),
      ],
      edges: [
        e("s", "lead"), e("lead", "contract"), e("contract", "share"),
        e("share", "plan"), e("plan", "attend"), e("attend", "minutes"),
        e("minutes", "useai"),
        e("useai", "sum", "use AI summarizer"),
        e("useai", "m", "keep minutes as written"),
        e("sum", "m"),
        e("m", "prog"), e("prog", "vlist"), e("vlist", "vdoc"), e("vdoc", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, CUST, ACCT, WEB, AI, DB],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "addNewProjectLead(client, consultant)" },
        { from: "web", to: "db", kind: "call", text: "writeProjectDetails()" },
        { from: "admin", to: "web", kind: "call", text: "attachProjectContract(file)" },
        { from: "web", to: "db", kind: "call", text: "writeProjectDocumentDetails()" },
        { from: "web", to: "acct", kind: "return", text: "Shared Project Document" },
        { from: "admin", to: "web", kind: "call", text: "setMeetingPlan(sessions, dates)" },
        { from: "admin", to: "web", kind: "call", text: "recordMeetingAttendance(present)" },
        { from: "admin", to: "web", kind: "call", text: "recordSessionMinutes(notes)" },
        { from: "web", to: "ai", kind: "call", text: "summarizeSessionMinutes(notes)" },
        { from: "ai", to: "web", kind: "return", text: "Summary and Next Session Recommendation" },
        { from: "web", to: "db", kind: "call", text: "writeSessionMinutesRecords()" },
        { from: "admin", to: "web", kind: "call", text: "updateProjectProgress(status)" },
        { from: "cust", to: "web", kind: "call", text: "viewProjectList()" },
        { from: "db", to: "web", kind: "return", text: "Stored Project Records" },
        { from: "web", to: "cust", kind: "return", text: "Project Progress and Document List" },
      ],
    },
  },

  /* ── MP-08 ───────────────────────────────────────────────────────── */
  {
    num: "MP-08",
    name: "Content Management",
    covers: ["11.0"],
    what: "Publishing what the public site shows, and reading back who responded to it.",
    activity: {
      nodes: [
        st("s", 0, 0),
        d("what", 1, 0),
        a("subs", 2, 0, "View Subscriber and Feedback"),
        a("pub", 2, 1, "Publish Services Content"),
        a("regs", 3, 0, "View Event Registrant"),
        a("edit", 3, 1, "Edit or Delete Content"),
        a("enr", 4, 0, "View Enrollee"),
        mg("m", 5, 0),
        en("e", 6, 0),
      ],
      edges: [
        e("s", "what"),
        e("what", "subs", "review the responses"),
        e("what", "pub", "publish or change content"),
        e("pub", "edit"), e("edit", "m"),
        e("subs", "regs"), e("regs", "enr"), e("enr", "m"), e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, WEB, DB],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "publishServicesContent(details)" },
        { from: "web", to: "db", kind: "call", text: "writeContentDetails()" },
        { from: "admin", to: "web", kind: "call", text: "editOrDeleteContent(contentId)" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedContentDetails()" },
        { from: "admin", to: "web", kind: "call", text: "viewSubscriberAndFeedback()" },
        { from: "db", to: "web", kind: "return", text: "Subscriber and Feedback Details" },
        { from: "admin", to: "web", kind: "call", text: "viewEventRegistrant()" },
        { from: "admin", to: "web", kind: "call", text: "viewEnrollee()" },
        { from: "db", to: "web", kind: "return", text: "Registrant and Enrollee Details" },
        { from: "web", to: "admin", kind: "return", text: "Subscriber, Registrant and Enrollee Lists" },
      ],
    },
  },

  /* ── MP-09 ───────────────────────────────────────────────────────── */
  {
    num: "MP-09",
    name: "User Account Management",
    covers: ["10.0"],
    what: "Deciding who can sign in, and stopping the people who have left.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("view", 1, 0, "View User Account"),
        d("what", 2, 0),
        a("add", 3, -1, "Add User Account"),
        d("d2", 3, 0),
        a("edit", 4, 0, "Edit User Account"),
        a("deact", 4, 1, "Deactivate User Account"),
        mg("m", 5, 0),
        a("save", 6, 0, "Save to User Records"),
        en("e", 7, 0),
      ],
      edges: [
        e("s", "view"), e("view", "what"),
        e("what", "d2", "existing account"),
        e("what", "add", "new staff member"),
        e("add", "m"),
        e("d2", "edit", "details changed"),
        e("d2", "deact", "staff member has left"),
        e("edit", "m"), e("deact", "m"),
        e("m", "save"), e("save", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, WEB, DB],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "viewUserAccount()" },
        { from: "web", to: "db", kind: "call", text: "readUserRecords()" },
        { from: "db", to: "web", kind: "return", text: "Stored User Records" },
        { from: "web", to: "admin", kind: "return", text: "User Account List" },
        { from: "admin", to: "web", kind: "call", text: "addUserAccount(name, email, role)" },
        { from: "web", to: "db", kind: "call", text: "writeNewUserAccount()" },
        { from: "admin", to: "web", kind: "call", text: "editUserAccount(userId, changes)" },
        { from: "admin", to: "web", kind: "call", text: "deactivateUserAccount(userId)" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedUserRecords()" },
      ],
    },
  },

  /* ── MP-10 ───────────────────────────────────────────────────────── */
  {
    num: "MP-10",
    name: "Invoicing and Payment Settlement",
    covers: ["14.0"],
    what: "Billing an engagement against its contract, and following the payments in.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("contract", 1, 0, "View Project Document"),
        a("enc", 2, 0, "Encode Invoice"),
        d("inst", 3, 0),
        a("plan", 4, 1, "Set Payment Plan"),
        mg("m", 5, 0),
        a("issue", 6, 0, "Issue Invoice"),
        a("cust", 7, 0, "View Issued Invoice"),
        a("list", 8, 0, "View Payment List"),
        d("paid", 9, 0),
        a("bal", 10, 0, "Update Invoice Balance"),
        a("wait", 10, 1, "Leave Invoice Outstanding"),
        mg("m2", 11, 0),
        en("e", 12, 0),
      ],
      edges: [
        e("s", "contract"), e("contract", "enc"), e("enc", "inst"),
        e("inst", "m", "settled in full"),
        e("inst", "plan", "paid by instalments"),
        e("plan", "m"),
        e("m", "issue"), e("issue", "cust"), e("cust", "list"), e("list", "paid"),
        e("paid", "bal", "payment received"),
        e("paid", "wait", "nothing received yet"),
        e("wait", "m2"), e("bal", "m2"), e("m2", "e"),
      ],
    },
    sequence: {
      lifelines: [ACCT, CUST, WEB, DB],
      messages: [
        { from: "acct", to: "web", kind: "call", text: "viewProjectDocument()" },
        { from: "db", to: "web", kind: "return", text: "Shared Project Document" },
        { from: "acct", to: "web", kind: "call", text: "encodeInvoice(lineItems, amount)" },
        { from: "acct", to: "web", kind: "call", text: "setPaymentPlan(schedule)" },
        { from: "acct", to: "web", kind: "call", text: "issueInvoice()" },
        { from: "web", to: "db", kind: "call", text: "writeInvoiceDetails()" },
        { from: "cust", to: "web", kind: "call", text: "viewInvoice()" },
        { from: "web", to: "cust", kind: "return", text: "Issued Invoice" },
        { from: "acct", to: "web", kind: "call", text: "viewPaymentList()" },
        { from: "web", to: "db", kind: "call", text: "readSubmittedPayment()" },
        { from: "db", to: "web", kind: "return", text: "Submitted Payment" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedInvoiceBalance()" },
        { from: "web", to: "acct", kind: "return", text: "Payment List" },
      ],
    },
  },

  /* ── MP-11 ───────────────────────────────────────────────────────── */
  {
    num: "MP-11",
    name: "Sales Reporting",
    covers: ["15.0"],
    what: "Turning the ledger into a statement for a chosen period.",
    why: "Kept apart from invoicing on purpose. A report is not the next step after an invoice — it is a different job, done at a different time, over every invoice at once. Combining them would only be to cut the diagram count.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("period", 1, 0, "Select Report Period"),
        a("compile", 2, 0, "Compile Sales Data"),
        d("any", 3, 0),
        a("gen", 4, 0, "Generate Sales Report"),
        a("none", 4, 1, "Show No Records for Period"),
        a("exp", 5, 0, "Export Sales Report"),
        mg("m", 6, 0),
        en("e", 7, 0),
      ],
      edges: [
        e("s", "period"), e("period", "compile"), e("compile", "any"),
        e("any", "gen", "records found"),
        e("any", "none", "no records in period"),
        e("none", "m"),
        e("gen", "exp"), e("exp", "m"), e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [ACCT, WEB, DB],
      messages: [
        { from: "acct", to: "web", kind: "call", text: "selectReportPeriod(from, to)" },
        { from: "web", to: "db", kind: "call", text: "readCustomerPayment(range)" },
        { from: "db", to: "web", kind: "return", text: "Customer Payment" },
        { from: "web", to: "db", kind: "call", text: "readInvoiceDetails(range)" },
        { from: "db", to: "web", kind: "return", text: "Invoice Details" },
        { from: "web", to: "web", kind: "self", text: "compileSalesData()" },
        { from: "web", to: "acct", kind: "return", text: "Sales Report" },
      ],
    },
  },
];

/* ─── Deployment ─────────────────────────────────────────────────────── */

export type DNode = {
  id: string;
  name: string;
  stereotype: string;
  col: number;
  row: number;
  artifacts: string[];
};

export type DLink = { from: string; to: string; label: string; protocol: string };

/**
 * Where the system runs.
 *
 * This one is not derived from the processes, and it is not meant to be:
 * a deployment diagram answers a different question. What it has to be
 * consistent with is the architecture the system is actually built on,
 * so the artifacts listed inside each node are the real ones, and every
 * external service named here is one that a process in the DFDs talks to.
 */
export const DEPLOYMENT: { nodes: DNode[]; links: DLink[] } = {
  nodes: [
    {
      id: "client",
      name: "Client Device",
      stereotype: "device",
      col: 0,
      row: 1,
      artifacts: ["Web Browser", "Customer, Admin or Accountant"],
    },
    {
      id: "net",
      name: "Internet / LAN",
      stereotype: "network",
      col: 1,
      row: 1,
      artifacts: ["HTTPS, TLS 1.3"],
    },
    {
      id: "app",
      name: "Web Application Server",
      stereotype: "execution environment",
      col: 2,
      row: 1,
      artifacts: [
        "MCPS Consulting Web Application",
        "Next.js App Router",
        "Node.js runtime",
        "Session and role authentication",
      ],
    },
    {
      id: "db",
      name: "Database Server",
      stereotype: "device",
      col: 3,
      row: 1,
      artifacts: ["PostgreSQL", "D1-D8 data stores", "Automated backup"],
    },
    {
      id: "files",
      name: "File Storage",
      stereotype: "device",
      col: 3,
      row: 0,
      artifacts: ["Project contracts and documents", "Course media"],
    },
    {
      id: "ai",
      name: "AI Service",
      stereotype: "external service",
      col: 3,
      row: 2,
      artifacts: ["Chatbot recommendation", "Session minutes summarizer"],
    },
    {
      id: "mail",
      name: "Email Service",
      stereotype: "external service",
      col: 1,
      row: 2,
      artifacts: [
        "Account confirmation",
        "Registration confirmation",
        "Meeting link",
        "Booking decision",
        "Inquiry response",
      ],
    },
    {
      id: "pay",
      name: "Payment Gateway",
      stereotype: "external service",
      col: 1,
      row: 0,
      artifacts: ["Online payment authorisation", "Payment confirmation"],
    },
  ],
  links: [
    { from: "client", to: "net", label: "request and response", protocol: "HTTPS" },
    { from: "net", to: "app", label: "request and response", protocol: "HTTPS" },
    { from: "app", to: "db", label: "read and write records", protocol: "SQL over TLS" },
    { from: "app", to: "files", label: "upload and download files", protocol: "HTTPS" },
    { from: "app", to: "ai", label: "prompt and recommendation", protocol: "HTTPS / REST" },
    { from: "app", to: "mail", label: "send email", protocol: "SMTP / API" },
    { from: "app", to: "pay", label: "charge and confirm", protocol: "HTTPS / REST" },
  ],
};
