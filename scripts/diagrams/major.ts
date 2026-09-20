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
 * ── Who performs each activity ──────────────────────────────────────
 *
 * Every action carries a `by`, drawn under its name. These are plain
 * activity diagrams rather than eleven more swimlanes, so without it a
 * process that several roles share reads as though one role did all of
 * it — which is exactly what Project Lead Management looked like, when
 * in truth the admin runs the engagement, the accountant receives the
 * contract, and the customer reads the progress and the invoice. All
 * three are in 9.0 because View Project Lead was merged into Manage
 * Project Lead, and the diagram has to show that.
 *
 * ── Laying out an activity diagram ──────────────────────────────────
 *
 * Every node has a row (down the page) and a column: 0 is the spine,
 * negative and positive are branches either side of it. Two nodes may
 * share a row only if they are in different columns.
 *
 * That is what keeps the lines apart. A spine edge is a straight drop.
 * A branch leaves a decision sideways from its left or right point and
 * comes back into a merge the same way, so nothing is ever drawn on top
 * of the spine. Where two branches rejoin at the same merge, they are
 * put on opposite sides of it — which is the whole reason columns run
 * negative as well as positive.
 */

/* ─── Activity ───────────────────────────────────────────────────────── */

export type ANodeKind = "start" | "end" | "action" | "decision" | "merge" | "fork" | "join";

export type ANode = {
  id: string;
  kind: ANodeKind;
  text?: string;
  /** Who performs it. Drawn under the name, so a shared process reads as one. */
  by?: string;
  /** Down the page. */
  row: number;
  /** 0 is the spine; a branch steps out to either side. */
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
const a = (id: string, row: number, col: number, text: string, by: string): ANode => ({
  id,
  kind: "action",
  row,
  col,
  text,
  by,
});
const d = (id: string, row: number, col: number): ANode => ({ id, kind: "decision", row, col });
const mg = (id: string, row: number, col: number): ANode => ({ id, kind: "merge", row, col });
const st = (id: string, row: number, col: number): ANode => ({ id, kind: "start", row, col });
const fk = (id: string, row: number, col: number): ANode => ({ id, kind: "fork", row, col });
const jn = (id: string, row: number, col: number): ANode => ({ id, kind: "join", row, col });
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
        a("open", 1, 0, "Open the Web System", "Customer"),
        d("has", 2, 0),
        a("reg", 3, -1, "Enter Registration Details", "Customer"),
        a("creds", 3, 0, "Enter Login Credentials", "Customer"),
        a("create", 4, -1, "Create Customer Account", "System"),
        a("conf", 5, -1, "Send Account Confirmation", "System"),
        mg("m1", 6, 0),
        a("check", 7, 0, "Validate Credentials", "System"),
        d("valid", 8, 0),
        a("auth", 9, 0, "Authenticate User Role", "System"),
        a("err", 9, 1, "Show Login Error", "System"),
        a("dash", 10, 0, "Open Role Dashboard", "System"),
        /* A login error is not an instruction to reset the password. Most
           of the time it is a typo, and the diagram has to allow for the
           person who simply types it again. */
        d("retry", 10, 1),
        a("rp", 11, 2, "Reset Password", "Customer"),
        mg("m2", 12, 1),
        en("e", 13, 0),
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
        e("err", "retry"),
        e("retry", "rp", "forgot the password"),
        e("retry", "m2", "types them again"),
        e("rp", "m2"),
        e("m2", "creds"),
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
        { from: "web", to: "cust", kind: "return", text: "Login Error Message" },
        { from: "cust", to: "web", kind: "call", text: "resetPassword(email, newPassword)" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedPassword()" },
        { from: "web", to: "cust", kind: "return", text: "Role Dashboard" },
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
        a("browse", 1, 0, "Browse Services Content", "Customer"),
        a("view", 2, 0, "View Content Details", "Customer"),
        d("dsub", 3, 0),
        a("sub", 4, 1, "Subscribe to Updates", "Customer"),
        mg("m1", 5, 0),
        d("dfb", 6, 0),
        a("fb", 7, 1, "Submit Feedback", "Customer"),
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
        a("ask", 1, 0, "Ask AI Assistance", "Customer"),
        a("read", 2, 0, "Read Inquiry", "AI Service"),
        a("search", 3, 0, "Search Published Content", "AI Service"),
        d("found", 4, 0),
        a("send", 5, 0, "Send Inquiry to Admin", "Customer"),
        a("rec", 5, 1, "Send Chatbot Recommendation", "AI Service"),
        a("store", 6, 0, "Record Inquiry Details", "System"),
        a("vi", 7, 0, "View Inquiry", "Admin"),
        a("resp", 8, 0, "Save Inquiry Response", "Admin"),
        a("email", 9, 0, "Send Email Response", "System"),
        a("close", 10, 0, "Close Inquiry", "System"),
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
        a("ve", 1, 0, "View Event", "Customer"),
        d("open", 2, 0),
        a("reg", 3, 0, "Submit Event Registration", "Customer"),
        a("full", 3, 1, "Show Event Unavailable", "System"),
        a("val", 4, 0, "Validate Event Registration", "System"),
        a("save", 5, 0, "Save Event Registrant Details", "System"),
        a("conf", 6, 0, "Send Registration Confirmation", "System"),
        a("list", 7, 0, "View Event Registrant", "Admin"),
        a("link", 8, 0, "Send Meeting Link by Email", "Admin"),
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
        a("vc", 1, 0, "View Course", "Customer"),
        a("sel", 2, 0, "Select Course", "Customer"),
        d("tier", 3, 0),
        a("free", 4, -1, "Enroll Free Course", "Customer"),
        a("prem", 4, 0, "Enroll Premium Course", "Customer"),
        a("amt", 5, 0, "Check Payment Amount", "System"),
        a("meth", 6, 0, "Select Payment Method", "Customer"),
        a("pay", 7, 0, "Confirm Payment", "Customer"),
        d("ok", 8, 0),
        a("fail", 9, 1, "Show Payment Not Completed", "System"),
        mg("m", 10, 0),
        a("grant", 11, 0, "Grant Course Access", "System"),
        a("saveEnr", 12, 0, "Save Enrollee Details", "System"),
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
        a("avail", 1, 0, "Check Availability", "Customer"),
        d("free", 2, 0),
        a("slot", 3, 0, "Select Appointment Slot", "Customer"),
        a("none", 3, 1, "Show No Available Slot", "System"),
        a("req", 4, 0, "Request Booking", "Customer"),
        a("vb", 5, 0, "View Booking Request", "Admin"),
        d("appr", 6, 0),
        a("rejd", 7, -1, "Send Booking Decision with Reason", "Admin"),
        a("acc", 7, 0, "Send Booking Decision", "Admin"),
        a("link", 8, 0, "Send Meeting Link by Email", "Admin"),
        mg("m", 9, 0),
        a("status", 10, 0, "View Appointment Status", "Customer"),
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
    what: "Running an engagement end to end: the admin opens it, holds the meetings and shares what comes out of them, the accountant receives the contract, and the customer reads the progress and the documents.",
    why: "All three roles are in this one diagram because View Project Lead was merged into Manage Project Lead. 9.8 and 9.9 are the customer's own sub-processes and 9.2 hands the contract to the accountant, so drawing this as the admin's alone would contradict the level-2 sheet.",
    /* The team's own diagram, with its structure kept: a no-show is
       rescheduled and goes round again, a meeting that happened forks into
       sharing the documents and recording the minutes, and progress is
       updated once both are done.

       What was fixed rather than redrawn:

       - The reschedule loop comes back into a merge in front of Set
         Meeting Plan, not into the box itself. In UML an action with two
         incoming flows waits for both, so the first meeting would never
         be planned until somebody had already missed one.
       - The decisions and merges are hollow diamonds, not filled ones.
       - Update Project Process is Update Project Progress (9.7).

       Two boxes are not level-2 sub-processes: Reschedule Session and
       Share Project Document. They are the team's, and they stay, but
       9.0 needs them added or they have nothing on the DFD to trace to. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("lead", 1, 0, "Add New Project Lead", "Admin"),
        a("contract", 2, 0, "Attach Project Contract", "Admin to Accountant"),
        mg("again", 3, 0),
        a("plan", 4, 0, "Set Meeting Plan", "Admin"),
        a("attend", 5, 0, "Record Meeting Attendance", "Admin"),
        d("present", 6, 0),
        a("resched", 7, 1, "Reschedule Session", "Admin"),
        fk("both", 8, 0),
        a("share", 9, -1, "Share Project Document", "Admin to Customer"),
        a("minutes", 9, 1, "Record Session Minutes", "Admin"),
        d("useai", 10, 1),
        a("sum", 11, 2, "Summarize Session Minutes", "AI Service"),
        mg("m1", 12, 1),
        jn("done", 13, 0),
        a("prog", 14, 0, "Update Project Progress", "Admin"),
        a("vlist", 15, 0, "View Project List", "Customer"),
        a("vdoc", 16, 0, "View Project Document", "Customer"),
        en("e", 17, 0),
      ],
      edges: [
        e("s", "lead"), e("lead", "contract"), e("contract", "again"),
        e("again", "plan"), e("plan", "attend"), e("attend", "present"),
        e("present", "resched", "no show"),
        e("resched", "again"),
        e("present", "both", "present"),
        e("both", "share"), e("both", "minutes"),
        e("minutes", "useai"),
        e("useai", "sum", "use AI summarizer"),
        e("useai", "m1", "keep minutes as written"),
        e("sum", "m1"),
        e("share", "done"), e("m1", "done"),
        e("done", "prog"), e("prog", "vlist"), e("vlist", "vdoc"), e("vdoc", "e"),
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
        { from: "admin", to: "web", kind: "call", text: "recordMeetingAttendance(present | noShow)" },
        { from: "web", to: "db", kind: "call", text: "writeAttendanceDetails()" },
        { from: "admin", to: "web", kind: "call", text: "shareProjectDocument(file)" },
        { from: "web", to: "db", kind: "call", text: "writeDocumentDetails()" },
        { from: "admin", to: "web", kind: "call", text: "recordSessionMinutes(notes)" },
        { from: "web", to: "ai", kind: "call", text: "summarizeSessionMinutes(notes)" },
        { from: "ai", to: "web", kind: "return", text: "Summary and Next Session Recommendation" },
        { from: "web", to: "db", kind: "call", text: "writeSessionMinutesRecords()" },
        { from: "admin", to: "web", kind: "call", text: "updateProjectProgress(status)" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedProjectStatus()" },
        { from: "cust", to: "web", kind: "call", text: "viewProjectList()" },
        { from: "db", to: "web", kind: "return", text: "Stored Project Records" },
        { from: "cust", to: "web", kind: "call", text: "viewProjectDocument(projectId)" },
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
        a("subs", 2, 0, "View Subscriber and Feedback", "Admin"),
        a("pub", 2, 1, "Publish Services Content", "Admin"),
        a("regs", 3, 0, "View Event Registrant", "Admin"),
        a("edit", 3, 1, "Edit or Delete Content", "Admin"),
        a("enr", 4, 0, "View Enrollee", "Admin"),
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
        a("view", 1, 0, "View User Account", "Admin"),
        d("what", 2, 0),
        a("add", 3, -1, "Add User Account", "Admin"),
        d("d2", 3, 0),
        a("edit", 4, 0, "Edit User Account", "Admin"),
        a("deact", 4, 1, "Deactivate User Account", "Admin"),
        mg("m", 5, 0),
        a("save", 6, 0, "Save to User Records", "System"),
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
    /*
     * How the money came in is asked once the money is there, and not
     * before. Cash or online is a property of a payment, so the question
     * only has an answer on the [payment received] side of the first
     * decision — on the other side there is nothing to classify. Asking
     * it earlier, next to the instalment question, would be asking the
     * invoice how it is going to be paid, which nobody can answer while
     * it is still being encoded.
     *
     * The two rails then differ in who does the work: an online payment
     * arrives with the customer's own reference against it and the
     * accountant confirms it, while cash reaches the system only when
     * the accountant keys it in. They meet again at the receipt, because
     * one receipt series covers both.
     */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("contract", 1, 0, "View Project Document", "Accountant"),
        a("enc", 2, 0, "Encode Invoice", "Accountant"),
        d("inst", 3, 0),
        a("plan", 4, 1, "Set Payment Plan", "Accountant"),
        mg("m", 5, 0),
        a("issue", 6, 0, "Issue Invoice", "Accountant"),
        a("cust", 7, 0, "View Issued Invoice", "Customer"),
        a("list", 8, 0, "View Payment List", "Accountant"),
        d("paid", 9, 0),
        d("how", 10, 0),
        a("wait", 10, 2, "Leave Balance Outstanding", "System"),
        a("online", 11, -1, "Verify Online Payment", "Accountant"),
        a("cash", 11, 1, "Encode Cash Payment", "Accountant"),
        mg("m3", 12, 0),
        a("rcpt", 13, 0, "Generate Receipt", "System"),
        a("bal", 14, 0, "Update Remaining Balance", "System"),
        mg("m2", 15, 0),
        en("e", 16, 0),
      ],
      edges: [
        e("s", "contract"), e("contract", "enc"), e("enc", "inst"),
        e("inst", "m", "paid in full"),
        e("inst", "plan", "paid by instalments"),
        e("plan", "m"),
        e("m", "issue"), e("issue", "cust"), e("cust", "list"), e("list", "paid"),
        e("paid", "how", "payment received"),
        e("paid", "wait", "nothing received yet"),
        e("how", "online", "paid online"),
        e("how", "cash", "paid in cash"),
        e("online", "m3"), e("cash", "m3"),
        e("m3", "rcpt"), e("rcpt", "bal"), e("bal", "m2"),
        e("wait", "m2"), e("m2", "e"),
      ],
    },
    sequence: {
      lifelines: [ACCT, CUST, WEB, DB, PAY],
      messages: [
        { from: "acct", to: "web", kind: "call", text: "viewProjectDocument()" },
        { from: "web", to: "db", kind: "call", text: "readProjectDocument()" },
        { from: "db", to: "web", kind: "return", text: "Shared Project Document" },
        { from: "acct", to: "web", kind: "call", text: "encodeInvoice(lineItems, amount)" },
        { from: "acct", to: "web", kind: "call", text: "setPaymentPlan(schedule)" },
        { from: "acct", to: "web", kind: "call", text: "issueInvoice()" },
        { from: "web", to: "db", kind: "call", text: "writeInvoiceDetails()" },
        { from: "cust", to: "web", kind: "call", text: "viewInvoice()" },
        { from: "web", to: "cust", kind: "return", text: "Issued Invoice" },
        { from: "cust", to: "pay", kind: "call", text: "payOnline(amount, reference)" },
        { from: "pay", to: "web", kind: "return", text: "Payment Confirmation" },
        { from: "acct", to: "web", kind: "call", text: "viewPaymentList()" },
        { from: "web", to: "db", kind: "call", text: "readSubmittedPayment()" },
        { from: "db", to: "web", kind: "return", text: "Submitted Payment" },
        { from: "acct", to: "web", kind: "call", text: "verifyOnlinePayment(paymentId)" },
        { from: "acct", to: "web", kind: "call", text: "encodeCashPayment(amount, orNumber)" },
        { from: "web", to: "db", kind: "call", text: "writeCustomerPayment()" },
        { from: "web", to: "web", kind: "self", text: "generateReceipt()" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedInvoiceBalance()" },
        { from: "web", to: "acct", kind: "return", text: "Receipt and Remaining Balance" },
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
        a("period", 1, 0, "Select Report Period", "Accountant"),
        a("compile", 2, 0, "Compile Sales Data", "System"),
        d("any", 3, 0),
        a("gen", 4, 0, "Generate Sales Report", "System"),
        a("none", 4, 1, "Show No Records for Period", "System"),
        a("exp", 5, 0, "Export Sales Report", "Accountant"),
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
