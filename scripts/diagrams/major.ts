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

/**
 * A combined fragment: the box drawn around a run of messages that only
 * happens under a condition, or happens more than once.
 *
 *   alt   two ways it can go — the guard, a dashed line, then the else
 *   opt   a run that happens only if the guard holds
 *   loop  a run that repeats while the guard holds
 *
 * Message numbers are 1-based and inclusive, so a fragment reads off the
 * numbered list beside the diagram without counting arrows.
 */
export type SFragment = {
  kind: "alt" | "opt" | "loop";
  /** The condition, written in [brackets] on the sheet. */
  guard: string;
  from: number;
  to: number;
  /** alt only: the message the other branch starts at, and its condition. */
  elseFrom?: number;
  elseGuard?: string;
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
  sequence: { lifelines: SLifeline[]; messages: SMessage[]; fragments?: SFragment[] };
  /**
   * Drawn on another major process's sequence diagram instead of its own
   * — the number of the one it rides with. Its activity diagram is still
   * its own.
   */
  sequenceOn?: string;
  /** Why it shares that sheet, for the pages that explain the set. */
  sequenceWhy?: string;
};

const CUST: SLifeline = { id: "cust", name: "CUSTOMER", actor: true };
/** Whoever is signing in — a customer, the admin or the accountant. */
const USER: SLifeline = { id: "user", name: "USER", actor: true };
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
    what: "Getting into the system — signing in, creating an account for somebody who has not got one, and getting back in after forgetting the password.",
    /* Detailed from the website as built. "User" is whoever is signing
       in: a customer, the admin or the accountant all come through the
       same page, and the role is only known once the credentials check
       out — which is why the dashboard is chosen last. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("open", 1, 0, "Open the Web System", "User"),
        d("has", 2, 0),
        mg("mreg", 3, 1),
        a("reg", 4, 1, "Enter Registration Details", "Customer"),
        a("vreg", 5, 1, "Validate Registration Details", "System"),
        d("regok", 6, 1),
        a("create", 7, 1, "Create Customer Account", "System"),
        a("rerr", 7, 2, "Show Registration Error", "System"),
        a("conf", 8, 1, "Send Account Confirmation", "System"),
        a("verify", 9, 1, "Confirm Email Address", "Customer"),
        mg("m0", 10, 0),
        mg("mretry", 11, 0),
        a("creds", 12, 0, "Enter Login Credentials", "User"),
        a("check", 13, 0, "Validate Credentials", "System"),
        d("valid", 14, 0),
        a("err", 15, 1, "Show Login Error", "System"),
        d("retry", 16, 1),
        a("fp", 17, 1, "Request Password Reset", "User"),
        a("sendc", 18, 1, "Send Verification Code via Email", "System"),
        mg("mcode", 19, 1),
        a("entc", 20, 1, "Enter Verification Code", "User"),
        a("valc", 21, 1, "Validate Verification Code", "System"),
        d("codeok", 22, 1),
        a("newpw", 23, 1, "Set New Password", "User"),
        a("cerr", 23, 2, "Show Invalid Code", "System"),
        a("upw", 24, 1, "Update Password", "System"),
        a("role", 15, 0, "Authenticate User Roles", "System"),
        d("which", 16, 0),
        a("cd", 17, -2, "Open Customer Dashboard", "System"),
        a("ac", 17, -1, "Open Admin Console", "System"),
        a("fc", 17, 0, "Open Finance Console", "System"),
        mg("m3", 18, -1),
        en("e", 19, -1),
      ],
      edges: [
        e("s", "open"), e("open", "has"),
        e("has", "m0", "has an account"),
        e("has", "mreg", "no account yet"),
        e("mreg", "reg"), e("reg", "vreg"), e("vreg", "regok"),
        e("regok", "create", "details valid"),
        e("regok", "rerr", "invalid or email in use"),
        e("rerr", "mreg"),
        e("create", "conf"), e("conf", "verify"), e("verify", "m0"),
        // Two merges in a row, so the way in from registration and the
        // loop back from a failed sign-in each have a merge of their own
        // and never come in along the same line.
        e("m0", "mretry"), e("mretry", "creds"), e("creds", "check"), e("check", "valid"),
        e("valid", "role", "credentials match"),
        e("valid", "err", "credentials wrong"),
        e("err", "retry"),
        e("retry", "mretry", "try again"),
        e("retry", "fp", "forgot the password"),
        e("fp", "sendc"), e("sendc", "mcode"), e("mcode", "entc"), e("entc", "valc"),
        e("valc", "codeok"),
        e("codeok", "newpw", "correct code"),
        e("codeok", "cerr", "invalid code"),
        e("cerr", "mcode"),
        e("newpw", "upw"),
        // The reset ends where it started: back at the sign-in, with the
        // new password. It does not walk into the dashboard by itself.
        e("upw", "mretry"),
        e("role", "which"),
        e("which", "cd", "customer"),
        e("which", "ac", "admin"),
        e("which", "fc", "accountant"),
        e("cd", "m3"), e("ac", "m3"), e("fc", "m3"), e("m3", "e"),
      ],
    },
    /* The messages follow the activity above step for step, which is what
       the fragments are for: the registration that repeats until the
       details are valid, the sign-in that repeats until they match, the
       reset that only happens if the password was forgotten, and the
       code that repeats until it is right. */
    sequence: {
      lifelines: [USER, WEB, DB, MAIL],
      messages: [
        { from: "user", to: "web", kind: "call", text: "openWebSystem()" },
        { from: "user", to: "web", kind: "call", text: "submitRegistrationDetails(firstName, lastName, email, password)" },
        { from: "web", to: "web", kind: "self", text: "validateRegistrationDetails()" },
        { from: "web", to: "user", kind: "return", text: "Registration Error Message" },
        { from: "web", to: "db", kind: "call", text: "writeNewAccountData()" },
        { from: "web", to: "mail", kind: "call", text: "sendAccountConfirmation(email)" },
        { from: "mail", to: "user", kind: "call", text: "Account Confirmation" },
        { from: "user", to: "web", kind: "call", text: "confirmEmailAddress(token)" },
        { from: "user", to: "web", kind: "call", text: "submitLoginCredentials(email, password)" },
        { from: "web", to: "db", kind: "call", text: "readStoredUserRecords(email)" },
        { from: "db", to: "web", kind: "return", text: "Stored User Records" },
        { from: "web", to: "web", kind: "self", text: "validateCredentials()" },
        { from: "web", to: "web", kind: "self", text: "authenticateUserRoles()" },
        { from: "web", to: "user", kind: "return", text: "Role Dashboard" },
        { from: "web", to: "user", kind: "return", text: "Login Error Message" },
        { from: "user", to: "web", kind: "call", text: "requestPasswordReset(email)" },
        { from: "web", to: "mail", kind: "call", text: "sendVerificationCode(email)" },
        { from: "mail", to: "user", kind: "call", text: "Verification Code" },
        { from: "user", to: "web", kind: "call", text: "submitVerificationCode(code)" },
        { from: "web", to: "web", kind: "self", text: "validateVerificationCode()" },
        { from: "web", to: "user", kind: "return", text: "Invalid Code Message" },
        { from: "user", to: "web", kind: "call", text: "setNewPassword(newPassword)" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedPassword()" },
        { from: "web", to: "user", kind: "return", text: "Password Updated" },
      ],
      fragments: [
        { kind: "opt", guard: "no account yet", from: 2, to: 8 },
        { kind: "loop", guard: "while the registration details are invalid", from: 2, to: 4 },
        { kind: "loop", guard: "until the credentials match", from: 9, to: 24 },
        {
          kind: "alt",
          guard: "credentials match",
          from: 13,
          to: 24,
          elseFrom: 15,
          elseGuard: "credentials wrong",
        },
        { kind: "opt", guard: "forgot the password", from: 16, to: 24 },
        { kind: "loop", guard: "while the code is invalid", from: 19, to: 21 },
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
        a("load", 2, 0, "Load Published Content", "System"),
        a("view", 3, 0, "View Content Details", "Customer"),
        d("dsub", 4, 0),
        d("signed", 5, 1),
        a("login", 6, 2, "Log In to Account", "Customer"),
        mg("msub", 7, 1),
        a("sub", 8, 1, "Click Subscribe", "Customer"),
        a("ssub", 9, 1, "Save Subscriber Details", "System"),
        mg("m1", 10, 0),
        d("dfb", 11, 0),
        a("fb", 12, 1, "Write Feedback", "Customer"),
        a("vfb", 13, 1, "Validate Feedback", "System"),
        a("sfb", 14, 1, "Save Feedback", "System"),
        a("show", 15, 1, "Show Feedback Under Post", "System"),
        mg("m2", 16, 0),
        en("e", 17, 0),
      ],
      edges: [
        e("s", "browse"), e("browse", "load"), e("load", "view"), e("view", "dsub"),
        e("dsub", "signed", "wants updates"),
        e("dsub", "m1", "not subscribing"),
        e("signed", "msub", "signed in"),
        e("signed", "login", "not signed in"),
        e("login", "msub"),
        e("msub", "sub"), e("sub", "ssub"), e("ssub", "m1"),
        e("m1", "dfb"),
        e("dfb", "fb", "has feedback to give"),
        e("dfb", "m2", "no feedback"),
        e("fb", "vfb"), e("vfb", "sfb"), e("sfb", "show"), e("show", "m2"),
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
        { from: "cust", to: "web", kind: "call", text: "clickSubscribe()" },
        { from: "web", to: "web", kind: "self", text: "checkSignedIn()" },
        { from: "cust", to: "web", kind: "call", text: "logInToAccount(email, password)" },
        { from: "web", to: "db", kind: "call", text: "writeSubscriberDetails(accountEmail)" },
        { from: "web", to: "cust", kind: "return", text: "Subscription Confirmation" },
        { from: "cust", to: "web", kind: "call", text: "submitFeedback(postId, comment)" },
        { from: "web", to: "web", kind: "self", text: "validateFeedback()" },
        { from: "web", to: "db", kind: "call", text: "writeFeedbackDetails()" },
        { from: "web", to: "cust", kind: "return", text: "Feedback Shown Under the Post" },
      ],
      fragments: [
        { kind: "opt", guard: "wants updates", from: 6, to: 10 },
        { kind: "opt", guard: "not signed in", from: 8, to: 8 },
        { kind: "opt", guard: "has feedback to give", from: 11, to: 14 },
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
        a("open", 1, 0, "Open Chat Assistant", "Customer"),
        a("ask", 2, 0, "Ask AI Assistance", "Customer"),
        a("read", 3, 0, "Read Inquiry", "AI Service"),
        a("search", 4, 0, "Search Published Content", "AI Service"),
        d("found", 5, 0),
        a("rec", 6, 1, "Send Chatbot Recommendation", "AI Service"),
        d("helped", 7, 1),
        mg("mesc", 7, 0),
        en("eok", 8, 1),
        a("form", 9, 0, "Fill In Inquiry Form", "Customer"),
        a("send", 10, 0, "Send Inquiry to Admin", "Customer"),
        a("store", 11, 0, "Record Inquiry and Transcript", "System"),
        a("vi", 12, 0, "View Inquiry", "Admin"),
        a("resp", 13, 0, "Write Inquiry Response", "Admin"),
        a("saver", 14, 0, "Save Inquiry Response", "System"),
        a("email", 15, 0, "Send Email Response", "System"),
        a("close", 16, 0, "Close Inquiry", "System"),
        en("e", 17, 0),
      ],
      edges: [
        e("s", "open"), e("open", "ask"), e("ask", "read"), e("read", "search"), e("search", "found"),
        e("found", "rec", "answer found in content"),
        e("found", "mesc", "cannot fully answer"),
        e("rec", "helped"),
        // Answered by the assistant: that visit is over, and nothing
        // reaches the admin.
        e("helped", "eok", "question answered"),
        e("helped", "mesc", "still needs help"),
        e("mesc", "form"), e("form", "send"), e("send", "store"), e("store", "vi"),
        e("vi", "resp"), e("resp", "saver"), e("saver", "email"), e("email", "close"),
        e("close", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, ADMIN, WEB, DB, AI, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "openChatAssistant()" },
        { from: "cust", to: "web", kind: "call", text: "askAIAssistance(question)" },
        { from: "web", to: "db", kind: "call", text: "readPublishedContent()" },
        { from: "db", to: "web", kind: "return", text: "Published Content" },
        { from: "web", to: "ai", kind: "call", text: "searchAnswer(question, content)" },
        { from: "ai", to: "web", kind: "return", text: "Chatbot Recommendation" },
        { from: "web", to: "cust", kind: "return", text: "Chatbot Recommendation" },
        { from: "cust", to: "web", kind: "call", text: "fillInInquiryForm(reason, message)" },
        { from: "web", to: "db", kind: "call", text: "writeInquiryDetails(transcript)" },
        { from: "admin", to: "web", kind: "call", text: "viewInquiry(inquiryId)" },
        { from: "web", to: "db", kind: "call", text: "readInquiryDetails()" },
        { from: "db", to: "web", kind: "return", text: "Inquiry and Transcript" },
        { from: "admin", to: "web", kind: "call", text: "writeInquiryResponse(reply)" },
        { from: "web", to: "db", kind: "call", text: "saveInquiryResponse()" },
        { from: "web", to: "mail", kind: "call", text: "sendEmailResponse()" },
        { from: "mail", to: "cust", kind: "call", text: "Inquiry Response" },
        { from: "web", to: "db", kind: "call", text: "writeInquiryClosed()" },
      ],
      fragments: [
        { kind: "opt", guard: "the assistant cannot fully answer, or the customer still needs help", from: 8, to: 17 },
      ],
    },
  },

  /* ── MP-04 ───────────────────────────────────────────────────────── */
  {
    num: "MP-04",
    name: "Event Registration",
    covers: ["5.0"],
    shares: ["11.0"],
    what: "Taking a seat at a free webinar, and receiving the meeting link the admin sends to the registrants.",
    why: "The admin's send is the second half of the customer's registration: the registrant list is what decides who the link goes to. Managing the event itself belongs to Content Management (MP-08); only the two steps that finish a registration are drawn here.",
    /* Only open events are ever listed: one that has started, or filled
       before it started, leaves the customer's side on its own. The
       "event closed or full" branch is for the customer who was already
       on the page when that happened. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("browse", 1, 0, "Browse Upcoming Webinars", "Customer"),
        a("load", 2, 0, "Load Open Events", "System"),
        a("ve", 3, 0, "View Event Details", "Customer"),
        d("open", 4, 0),
        a("full", 5, -1, "Show Event Unavailable", "System"),
        a("form", 5, 0, "Fill In Registration Form", "Customer"),
        a("val", 6, 0, "Validate Registration", "System"),
        d("dup", 7, 0),
        a("save", 8, 0, "Save Event Registrant Details", "System"),
        a("already", 8, 1, "Show Already Registered", "System"),
        a("conf", 9, 0, "Send Registration Confirmation", "System"),
        a("list", 10, 0, "View Event Registrant", "Admin"),
        a("link", 11, 0, "Enter Meeting Link", "Admin"),
        a("blast", 12, 0, "Email Meeting Link to Registrants", "Admin"),
        mg("m", 13, 0),
        en("e", 14, 0),
      ],
      edges: [
        e("s", "browse"), e("browse", "load"), e("load", "ve"), e("ve", "open"),
        e("open", "form", "seats available"),
        e("open", "full", "event started or full"),
        e("full", "m"),
        e("form", "val"), e("val", "dup"),
        e("dup", "save", "new registrant"),
        e("dup", "already", "already registered"),
        e("already", "m"),
        e("save", "conf"), e("conf", "list"), e("list", "link"), e("link", "blast"),
        e("blast", "m"), e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, ADMIN, WEB, DB, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "browseUpcomingWebinars()" },
        { from: "web", to: "db", kind: "call", text: "readOpenEvents(now)" },
        { from: "db", to: "web", kind: "return", text: "Open Events" },
        { from: "cust", to: "web", kind: "call", text: "viewEventDetails(eventId)" },
        { from: "cust", to: "web", kind: "call", text: "submitEventRegistration(firstName, lastName, email)" },
        { from: "web", to: "web", kind: "self", text: "validateRegistration()" },
        { from: "web", to: "db", kind: "call", text: "writeEventRegistrantDetails()" },
        { from: "web", to: "mail", kind: "call", text: "sendRegistrationConfirmation()" },
        { from: "mail", to: "cust", kind: "call", text: "Registration Confirmation" },
        { from: "web", to: "cust", kind: "return", text: "Already Registered Message" },
        { from: "web", to: "cust", kind: "return", text: "Event Unavailable Message" },
        { from: "admin", to: "web", kind: "call", text: "viewEventRegistrant(eventId)" },
        { from: "web", to: "db", kind: "call", text: "readRegistrantList()" },
        { from: "db", to: "web", kind: "return", text: "Event Registrant Details" },
        { from: "admin", to: "web", kind: "call", text: "enterMeetingLink(link)" },
        { from: "web", to: "mail", kind: "call", text: "emailMeetingLinkToRegistrants()" },
        { from: "mail", to: "cust", kind: "call", text: "Meeting Link" },
      ],
      fragments: [
        { kind: "alt", guard: "seats available", from: 5, to: 11, elseFrom: 11, elseGuard: "event started or full" },
        { kind: "alt", guard: "new registrant", from: 7, to: 10, elseFrom: 10, elseGuard: "already registered" },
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
        a("browse", 1, 0, "Browse Learning Hub", "Customer"),
        a("vc", 2, 0, "View Course Details", "Customer"),
        a("enroll", 3, 0, "Click Enroll", "Customer"),
        d("signed", 4, 0),
        a("login", 5, 1, "Log In to Account", "Customer"),
        mg("mlog", 6, 0),
        d("tier", 7, 0),
        a("free", 8, -1, "Enroll Free Course", "Customer"),
        a("amt", 8, 0, "Show Payment Amount", "System"),
        a("meth", 9, 0, "Select GCash or Maya", "Customer"),
        mg("mref", 10, 0),
        a("ref", 11, 0, "Enter Payment Reference", "Customer"),
        a("vref", 12, 0, "Validate Reference Number", "System"),
        d("ok", 13, 0),
        a("fail", 14, 1, "Show Payment Error", "System"),
        a("rec", 14, 0, "Record Customer Payment", "System"),
        mg("mgrant", 15, 0),
        a("grant", 16, 0, "Grant Course Access", "System"),
        a("saveEnr", 17, 0, "Save Enrollee Details", "System"),
        a("lessons", 18, 0, "Open Course Lessons", "Customer"),
        en("e", 19, 0),
      ],
      edges: [
        e("s", "browse"), e("browse", "vc"), e("vc", "enroll"), e("enroll", "signed"),
        e("signed", "mlog", "signed in"),
        e("signed", "login", "not signed in"),
        e("login", "mlog"),
        e("mlog", "tier"),
        e("tier", "amt", "premium course"),
        e("tier", "free", "free course"),
        e("free", "mgrant"),
        e("amt", "meth"), e("meth", "mref"), e("mref", "ref"), e("ref", "vref"), e("vref", "ok"),
        e("ok", "rec", "reference valid"),
        e("ok", "fail", "reference invalid"),
        e("fail", "mref"),
        e("rec", "mgrant"),
        e("mgrant", "grant"), e("grant", "saveEnr"), e("saveEnr", "lessons"), e("lessons", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, WEB, DB, PAY],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "browseLearningHub()" },
        { from: "web", to: "db", kind: "call", text: "readPublishedCourses()" },
        { from: "db", to: "web", kind: "return", text: "Course Catalog" },
        { from: "cust", to: "web", kind: "call", text: "viewCourseDetails(courseId)" },
        { from: "cust", to: "web", kind: "call", text: "clickEnroll(courseId)" },
        { from: "web", to: "web", kind: "self", text: "checkSignedIn()" },
        { from: "cust", to: "web", kind: "call", text: "logInToAccount(email, password)" },
        { from: "web", to: "cust", kind: "return", text: "Payment Amount" },
        { from: "cust", to: "pay", kind: "call", text: "payWithGCashOrMaya(amount)" },
        { from: "pay", to: "cust", kind: "return", text: "Payment Reference" },
        { from: "cust", to: "web", kind: "call", text: "submitPaymentReference(method, reference)" },
        { from: "web", to: "web", kind: "self", text: "validateReferenceNumber()" },
        { from: "web", to: "cust", kind: "return", text: "Payment Error Message" },
        { from: "web", to: "db", kind: "call", text: "writeCustomerPayment()" },
        { from: "web", to: "web", kind: "self", text: "enrollFreeCourse()" },
        { from: "web", to: "db", kind: "call", text: "writeEnrolleeDetails()" },
        { from: "web", to: "cust", kind: "return", text: "Course Access and Lessons" },
      ],
      fragments: [
        { kind: "opt", guard: "not signed in", from: 7, to: 7 },
        { kind: "alt", guard: "premium course", from: 8, to: 15, elseFrom: 15, elseGuard: "free course" },
        { kind: "loop", guard: "while the reference number is invalid", from: 11, to: 13 },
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
    /* As the booking page now works: the calendar is public, a request
       carries up to three preferred times, and it is answered once —
       pick a time and send the link (which approves it), or reject it
       with a reason. There is no separate confirm step. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("cal", 1, 0, "View Booking Calendar", "Customer"),
        a("load", 2, 0, "Load Booked and Blocked Times", "System"),
        mg("mpick", 3, 0),
        a("pick", 4, 0, "Select Date", "Customer"),
        d("free", 5, 0),
        a("none", 6, 1, "Show Times Unavailable", "System"),
        a("times", 6, 0, "Select Up to Three Times", "Customer"),
        d("signed", 7, 0),
        a("login", 8, 1, "Log In to Account", "Customer"),
        mg("mreq", 9, 0),
        a("req", 10, 0, "Submit Booking Request", "Customer"),
        a("save", 11, 0, "Save Pending Request", "System"),
        a("vb", 12, 0, "View Pending Request", "Admin"),
        d("decide", 13, 0),
        a("reason", 14, -1, "Enter Rejection Reason", "Admin"),
        a("time", 14, 0, "Pick Preferred Time", "Admin"),
        a("sendrej", 15, -1, "Send Rejection", "Admin"),
        a("link", 15, 0, "Enter Meeting Link", "Admin"),
        a("rej", 16, -1, "Mark Request Rejected", "System"),
        a("send", 16, 0, "Send Link", "Admin"),
        a("notrej", 17, -1, "Notify Customer of Rejection", "System"),
        a("approve", 17, 0, "Mark Request Approved", "System"),
        a("notify", 18, 0, "Notify Customer of Approval", "System"),
        mg("m", 19, 0),
        a("status", 20, 0, "View Appointment Status", "Customer"),
        en("e", 21, 0),
      ],
      edges: [
        e("s", "cal"), e("cal", "load"), e("load", "mpick"), e("mpick", "pick"), e("pick", "free"),
        e("free", "times", "open times left"),
        e("free", "none", "day fully booked"),
        e("none", "mpick"),
        e("times", "signed"),
        e("signed", "mreq", "signed in"),
        e("signed", "login", "not signed in"),
        e("login", "mreq"),
        e("mreq", "req"), e("req", "save"), e("save", "vb"), e("vb", "decide"),
        e("decide", "time", "a time works"),
        e("decide", "reason", "none of the times work"),
        e("time", "link"), e("link", "send"), e("send", "approve"), e("approve", "notify"), e("notify", "m"),
        e("reason", "sendrej"), e("sendrej", "rej"), e("rej", "notrej"), e("notrej", "m"),
        e("m", "status"), e("status", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, ADMIN, WEB, DB, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "viewBookingCalendar(month)" },
        { from: "web", to: "db", kind: "call", text: "readBookedAndBlockedTimes()" },
        { from: "db", to: "web", kind: "return", text: "Unavailable Days and Times" },
        { from: "cust", to: "web", kind: "call", text: "selectDate(date)" },
        { from: "web", to: "cust", kind: "return", text: "Times Unavailable Message" },
        { from: "cust", to: "web", kind: "call", text: "selectUpToThreeTimes(times)" },
        { from: "web", to: "web", kind: "self", text: "checkSignedIn()" },
        { from: "cust", to: "web", kind: "call", text: "logInToAccount(email, password)" },
        { from: "cust", to: "web", kind: "call", text: "submitBookingRequest(date, times, concern)" },
        { from: "web", to: "db", kind: "call", text: "writePendingRequest()" },
        { from: "admin", to: "web", kind: "call", text: "viewPendingRequest(bookingId)" },
        { from: "web", to: "db", kind: "call", text: "readBookingRequests()" },
        { from: "db", to: "web", kind: "return", text: "Pending Requests" },
        { from: "admin", to: "web", kind: "call", text: "pickPreferredTime(time)" },
        { from: "admin", to: "web", kind: "call", text: "sendLink(provider, link)" },
        { from: "web", to: "db", kind: "call", text: "writeApprovedAppointment()" },
        { from: "web", to: "mail", kind: "call", text: "notifyCustomerOfApproval(time, link)" },
        { from: "mail", to: "cust", kind: "call", text: "Approval and Meeting Link" },
        { from: "admin", to: "web", kind: "call", text: "enterRejectionReason(reason)" },
        { from: "admin", to: "web", kind: "call", text: "sendRejection()" },
        { from: "web", to: "db", kind: "call", text: "writeRejectedRequest()" },
        { from: "web", to: "mail", kind: "call", text: "notifyCustomerOfRejection(reason)" },
        { from: "mail", to: "cust", kind: "call", text: "Rejection Reason" },
        { from: "cust", to: "web", kind: "call", text: "viewAppointmentStatus()" },
        { from: "web", to: "cust", kind: "return", text: "Appointment Status" },
      ],
      fragments: [
        { kind: "loop", guard: "while the chosen day is fully booked", from: 4, to: 5 },
        { kind: "opt", guard: "not signed in", from: 8, to: 8 },
        { kind: "alt", guard: "a time works", from: 14, to: 23, elseFrom: 19, elseGuard: "none of the times work" },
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
    /* The team's own diagram, with its structure kept — a no-show is
       rescheduled and goes round again, a meeting that happened forks
       into sharing the documents and recording the minutes, and progress
       is updated once both are done — and now drawn in detail: the
       system's saves and checks, a date set for each session, and the
       loop back for the next session until every contracted one has
       been delivered. Both loops come back into a merge, never into a
       box, so the first session isn't left waiting for a second input. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("lead", 1, 0, "Add New Project Lead", "Admin"),
        a("savel", 2, 0, "Save Project Lead", "System"),
        a("contract", 3, 0, "Attach Project Contract", "Admin"),
        a("vc", 4, 0, "Verify Contract Details", "System"),
        a("sharec", 5, 0, "Share Contract with Accountant", "System"),
        a("plan", 6, 0, "Set Meeting Plan", "Admin"),
        mg("next", 7, 0),
        mg("again", 8, 0),
        a("sched", 9, 0, "Set Session Date and Time", "Admin"),
        a("attend", 10, 0, "Record Meeting Attendance", "Admin"),
        d("present", 11, 0),
        a("resched", 12, 1, "Reschedule Session", "Admin"),
        fk("both", 13, 0),
        a("share", 14, -1, "Share Project Document", "Admin to Customer"),
        a("minutes", 14, 1, "Record Session Minutes", "Admin"),
        d("useai", 15, 1),
        a("sum", 16, 2, "Summarize Session Minutes", "AI Service"),
        mg("m1", 17, 1),
        jn("done", 18, 0),
        a("prog", 19, 0, "Update Project Progress", "System"),
        d("more", 20, 0),
        a("vlist", 21, 0, "View Project List", "Customer"),
        a("vdoc", 22, 0, "View Project Document", "Customer"),
        en("e", 23, 0),
      ],
      edges: [
        e("s", "lead"), e("lead", "savel"), e("savel", "contract"), e("contract", "vc"),
        e("vc", "sharec"), e("sharec", "plan"), e("plan", "next"), e("next", "again"),
        e("again", "sched"), e("sched", "attend"), e("attend", "present"),
        e("present", "resched", "no show"),
        e("resched", "again"),
        e("present", "both", "present"),
        e("both", "share"), e("both", "minutes"),
        e("minutes", "useai"),
        e("useai", "sum", "use AI summarizer"),
        e("useai", "m1", "keep minutes as written"),
        e("sum", "m1"),
        e("share", "done"), e("m1", "done"),
        e("done", "prog"), e("prog", "more"),
        e("more", "next", "sessions remaining"),
        e("more", "vlist", "all sessions delivered"),
        e("vlist", "vdoc"), e("vdoc", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, CUST, ACCT, WEB, DB, AI],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "addNewProjectLead(client, details)" },
        { from: "web", to: "db", kind: "call", text: "writeProjectDetails()" },
        { from: "admin", to: "web", kind: "call", text: "attachProjectContract(file)" },
        { from: "web", to: "web", kind: "self", text: "verifyContractDetails()" },
        { from: "web", to: "db", kind: "call", text: "writeProjectDocumentDetails()" },
        { from: "web", to: "acct", kind: "call", text: "Shared Contract" },
        { from: "admin", to: "web", kind: "call", text: "setMeetingPlan(sessionCount)" },
        { from: "admin", to: "web", kind: "call", text: "setSessionDateTime(sessionId, dateTime)" },
        { from: "web", to: "db", kind: "call", text: "writeSessionSchedule()" },
        { from: "admin", to: "web", kind: "call", text: "recordMeetingAttendance(attendance)" },
        { from: "web", to: "db", kind: "call", text: "writeAttendanceDetails()" },
        { from: "admin", to: "web", kind: "call", text: "shareProjectDocument(file)" },
        { from: "web", to: "db", kind: "call", text: "writeDocumentDetails()" },
        { from: "admin", to: "web", kind: "call", text: "recordSessionMinutes(notes)" },
        { from: "web", to: "ai", kind: "call", text: "summarizeSessionMinutes(notes)" },
        { from: "ai", to: "web", kind: "return", text: "Summary and Next Session Recommendation" },
        { from: "web", to: "db", kind: "call", text: "writeSessionMinutesRecords()" },
        { from: "admin", to: "web", kind: "call", text: "rescheduleSession(sessionId)" },
        { from: "web", to: "web", kind: "self", text: "updateProjectProgress()" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedProjectStatus()" },
        { from: "cust", to: "web", kind: "call", text: "viewProjectList()" },
        { from: "web", to: "db", kind: "call", text: "readProjectRecords()" },
        { from: "db", to: "web", kind: "return", text: "Stored Project Records" },
        { from: "cust", to: "web", kind: "call", text: "viewProjectDocument(projectId)" },
        { from: "web", to: "cust", kind: "return", text: "Project Progress and Documents" },
      ],
      fragments: [
        { kind: "loop", guard: "for every contracted session", from: 8, to: 20 },
        { kind: "alt", guard: "present", from: 12, to: 18, elseFrom: 18, elseGuard: "no show" },
        { kind: "opt", guard: "use the AI summarizer", from: 15, to: 16 },
      ],
    },
  },

  /* ── MP-08 ───────────────────────────────────────────────────────── */
  {
    num: "MP-08",
    name: "Content Management",
    covers: ["11.0"],
    what: "Publishing what the public site shows, and reading back who responded to it.",
    /* Newsletter posts, events and courses are all composed the same
       way from the compose bar, so they share one branch here. A course
       can be kept as a draft; publishing puts anything on the public
       site at once, tagged new for its first week. */
    activity: {
      nodes: [
        st("s", 0, 0),
        d("what", 1, 0),
        a("vsub", 2, -1, "View Subscribers and Feedback", "Admin"),
        mg("mcomp", 2, 1),
        a("vreg", 3, -1, "View Event Registrants", "Admin"),
        a("compose", 3, 1, "Compose Post, Event or Course", "Admin"),
        a("varch", 4, -1, "View Archived Events", "Admin"),
        a("vcontent", 4, 1, "Validate Required Fields", "System"),
        a("venr", 5, -1, "View Course Enrollees", "Admin"),
        d("okc", 5, 1),
        d("dpub", 6, 1),
        a("errc", 6, 2, "Show Missing Fields", "System"),
        a("draft", 7, 0, "Save as Draft", "System"),
        a("publish", 7, 1, "Publish to Public Site", "System"),
        a("tag", 8, 1, "Mark as New for One Week", "System"),
        mg("mp", 9, 1),
        mg("mend", 10, 0),
        en("e", 11, 0),
      ],
      edges: [
        e("s", "what"),
        e("what", "mcomp", "publish content"),
        e("what", "vsub", "review responses"),
        e("mcomp", "compose"), e("compose", "vcontent"), e("vcontent", "okc"),
        e("okc", "dpub", "fields complete"),
        e("okc", "errc", "fields missing"),
        e("errc", "mcomp"),
        e("dpub", "publish", "publish now"),
        e("dpub", "draft", "keep as draft"),
        e("publish", "tag"), e("tag", "mp"), e("draft", "mp"), e("mp", "mend"),
        e("vsub", "vreg"), e("vreg", "varch"), e("varch", "venr"), e("venr", "mend"),
        e("mend", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, WEB, DB],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "composeContent(type, details)" },
        { from: "web", to: "web", kind: "self", text: "validateRequiredFields()" },
        { from: "web", to: "admin", kind: "return", text: "Missing Fields Message" },
        { from: "web", to: "db", kind: "call", text: "writeContentDraft()" },
        { from: "admin", to: "web", kind: "call", text: "publishContent(contentId)" },
        { from: "web", to: "db", kind: "call", text: "writePublishedContent(publishedAt)" },
        { from: "web", to: "admin", kind: "return", text: "Published Content, Tagged New" },
        { from: "web", to: "admin", kind: "return", text: "Saved as Draft" },
        { from: "admin", to: "web", kind: "call", text: "viewSubscribersAndFeedback()" },
        { from: "web", to: "db", kind: "call", text: "readSubscribersAndComments()" },
        { from: "db", to: "web", kind: "return", text: "Subscriber and Feedback Details" },
        { from: "admin", to: "web", kind: "call", text: "viewEventRegistrants(eventId)" },
        { from: "admin", to: "web", kind: "call", text: "viewCourseEnrollees(courseId)" },
        { from: "web", to: "db", kind: "call", text: "readRegistrantsAndEnrollees()" },
        { from: "db", to: "web", kind: "return", text: "Registrant and Enrollee Details" },
        { from: "web", to: "admin", kind: "return", text: "Response Lists" },
      ],
      fragments: [
        { kind: "alt", guard: "publish content", from: 1, to: 16, elseFrom: 9, elseGuard: "review the responses" },
        { kind: "loop", guard: "while required fields are missing", from: 2, to: 3 },
        { kind: "alt", guard: "publish now", from: 5, to: 8, elseFrom: 8, elseGuard: "keep as draft" },
      ],
    },
  },

  /* ── MP-09 ───────────────────────────────────────────────────────── */
  {
    num: "MP-09",
    name: "User Account Management",
    covers: ["10.0"],
    what: "Deciding who can sign in, and stopping the people who have left.",
    /* Its own activity diagram, but its interactions are drawn on the
       same sequence diagram as MP-01: the account the admin creates is
       the account that signs in, and deactivating it is what stops the
       sign-in. See SEQUENCE_SHEETS below. */
    sequenceOn: "MP-01",
    sequenceWhy:
      "One account's life, in the order it happens: it is created — by the customer registering or the admin adding a staff member — it signs in, and the admin edits it or deactivates it, which is what the sign-in checks. Book an Appointment and Manage Appointment are paired the same way.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("view", 1, 0, "Open User Accounts", "Admin"),
        a("load", 2, 0, "Load User Account List", "System"),
        d("what", 3, 0),
        a("sel", 4, 0, "Select User Account", "Admin"),
        mg("madd", 4, 1),
        d("d2", 5, 0),
        a("add", 5, 1, "Enter New Account Details", "Admin"),
        a("deact", 6, -1, "Deactivate User Account", "Admin"),
        a("edit", 6, 0, "Edit Account Details", "Admin"),
        a("vadd", 6, 1, "Validate Account Details", "System"),
        a("revoke", 7, -1, "Revoke Sign-In Access", "System"),
        a("role", 7, 0, "Update Role and Access", "System"),
        d("okadd", 7, 1),
        a("create", 8, 1, "Create User Account", "System"),
        a("aerr", 8, 2, "Show Duplicate Email Error", "System"),
        a("invite", 9, 1, "Send Account Invitation", "System"),
        mg("m", 10, 0),
        a("save", 11, 0, "Save to User Records", "System"),
        a("confirm", 12, 0, "Show Updated Account List", "System"),
        en("e", 13, 0),
      ],
      edges: [
        e("s", "view"), e("view", "load"), e("load", "what"),
        e("what", "madd", "new staff member"),
        e("what", "sel", "existing account"),
        e("madd", "add"), e("add", "vadd"), e("vadd", "okadd"),
        e("okadd", "create", "details valid"),
        e("okadd", "aerr", "email already in use"),
        e("aerr", "madd"),
        e("create", "invite"), e("invite", "m"),
        e("sel", "d2"),
        e("d2", "edit", "details changed"),
        e("d2", "deact", "staff member has left"),
        e("edit", "role"), e("deact", "revoke"),
        e("role", "m"), e("revoke", "m"),
        e("m", "save"), e("save", "confirm"), e("confirm", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, USER, WEB, DB, MAIL],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "openUserAccounts()" },
        { from: "web", to: "db", kind: "call", text: "readUserRecords()" },
        { from: "db", to: "web", kind: "return", text: "Stored User Records" },
        { from: "web", to: "admin", kind: "return", text: "User Account List" },
        { from: "admin", to: "web", kind: "call", text: "addUserAccount(firstName, lastName, email, role)" },
        { from: "web", to: "web", kind: "self", text: "validateAccountDetails()" },
        { from: "web", to: "admin", kind: "return", text: "Duplicate Email Error" },
        { from: "web", to: "db", kind: "call", text: "writeNewUserAccount()" },
        { from: "web", to: "mail", kind: "call", text: "sendAccountInvitation(email)" },
        { from: "mail", to: "user", kind: "call", text: "Account Invitation" },
        { from: "admin", to: "web", kind: "call", text: "editUserAccount(userId, changes)" },
        { from: "admin", to: "web", kind: "call", text: "updateRoleAndAccess(userId, role)" },
        { from: "admin", to: "web", kind: "call", text: "deactivateUserAccount(userId)" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedUserRecords()" },
        { from: "web", to: "admin", kind: "return", text: "Updated Account List" },
      ],
      fragments: [
        { kind: "alt", guard: "new staff member", from: 5, to: 13, elseFrom: 11, elseGuard: "existing account" },
        { kind: "loop", guard: "while the email is already in use", from: 5, to: 7 },
        { kind: "alt", guard: "details changed", from: 11, to: 13, elseFrom: 13, elseGuard: "staff member has left" },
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
     * The team's structure, kept, with the system's steps drawn in.
     *
     * How the money came in is asked once the money is there, and not
     * before. Cash or online is a property of a payment, so the question
     * only has an answer on the [payment received] side of the first
     * decision — on the other side there is nothing to classify.
     *
     * The two rails then differ in who does the work: an online payment
     * arrives with the customer's own reference against it and the
     * accountant confirms it, while cash reaches the system only when
     * the accountant keys it in. They meet again at the receipt, because
     * one receipt series covers both — and the balance that's left then
     * decides whether the invoice is settled.
     */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("contract", 1, 0, "View Project Document", "Accountant"),
        a("enc", 2, 0, "Encode Invoice", "Accountant"),
        a("calc", 3, 0, "Compute Invoice Total", "System"),
        d("inst", 4, 0),
        a("plan", 5, 1, "Set Payment Plan", "Accountant"),
        mg("m", 6, 0),
        a("issue", 7, 0, "Issue Invoice", "Accountant"),
        a("notify", 8, 0, "Notify Customer of Invoice", "System"),
        a("cust", 9, 0, "View Issued Invoice", "Customer"),
        a("list", 10, 0, "View Payment List", "Accountant"),
        d("paid", 11, 0),
        d("how", 12, 0),
        a("wait", 12, 2, "Leave Balance Outstanding", "System"),
        a("online", 13, -1, "Verify Online Payment", "Accountant"),
        a("cash", 13, 1, "Encode Cash Payment", "Accountant"),
        mg("m3", 14, 0),
        a("rcpt", 15, 0, "Generate Receipt", "System"),
        a("bal", 16, 0, "Update Remaining Balance", "System"),
        d("settled", 17, 0),
        a("close", 18, -1, "Mark Invoice Paid", "System"),
        mg("m2", 19, 0),
        en("e", 20, 0),
      ],
      edges: [
        e("s", "contract"), e("contract", "enc"), e("enc", "calc"), e("calc", "inst"),
        e("inst", "m", "paid in full"),
        e("inst", "plan", "paid by instalments"),
        e("plan", "m"),
        e("m", "issue"), e("issue", "notify"), e("notify", "cust"), e("cust", "list"), e("list", "paid"),
        e("paid", "how", "payment received"),
        e("paid", "wait", "nothing received yet"),
        e("how", "online", "paid online"),
        e("how", "cash", "paid in cash"),
        e("online", "m3"), e("cash", "m3"),
        e("m3", "rcpt"), e("rcpt", "bal"), e("bal", "settled"),
        e("settled", "close", "fully settled"),
        e("settled", "m2", "balance remaining"),
        e("close", "m2"),
        e("wait", "m2"), e("m2", "e"),
      ],
    },
    sequence: {
      lifelines: [ACCT, CUST, WEB, DB, PAY],
      messages: [
        { from: "acct", to: "web", kind: "call", text: "viewProjectDocument()" },
        { from: "web", to: "db", kind: "call", text: "readProjectDocument()" },
        { from: "db", to: "web", kind: "return", text: "Shared Project Document" },
        { from: "acct", to: "web", kind: "call", text: "encodeInvoice(lineItems)" },
        { from: "web", to: "web", kind: "self", text: "computeInvoiceTotal()" },
        { from: "acct", to: "web", kind: "call", text: "setPaymentPlan(schedule)" },
        { from: "acct", to: "web", kind: "call", text: "issueInvoice()" },
        { from: "web", to: "db", kind: "call", text: "writeInvoiceDetails()" },
        { from: "web", to: "cust", kind: "call", text: "notifyCustomerOfInvoice()" },
        { from: "cust", to: "web", kind: "call", text: "viewIssuedInvoice()" },
        { from: "web", to: "cust", kind: "return", text: "Issued Invoice" },
        { from: "acct", to: "web", kind: "call", text: "viewPaymentList()" },
        { from: "web", to: "db", kind: "call", text: "readSubmittedPayment()" },
        { from: "db", to: "web", kind: "return", text: "Submitted Payment" },
        { from: "cust", to: "pay", kind: "call", text: "payOnline(amount)" },
        { from: "pay", to: "web", kind: "return", text: "Payment Confirmation" },
        { from: "acct", to: "web", kind: "call", text: "verifyOnlinePayment(paymentId)" },
        { from: "acct", to: "web", kind: "call", text: "encodeCashPayment(amount, orNumber)" },
        { from: "web", to: "db", kind: "call", text: "writeCustomerPayment()" },
        { from: "web", to: "web", kind: "self", text: "generateReceipt()" },
        { from: "web", to: "db", kind: "call", text: "writeUpdatedInvoiceBalance()" },
        { from: "web", to: "db", kind: "call", text: "markInvoicePaid()" },
        { from: "web", to: "acct", kind: "return", text: "Balance Outstanding" },
        { from: "web", to: "acct", kind: "return", text: "Receipt and Remaining Balance" },
      ],
      fragments: [
        { kind: "opt", guard: "paid by instalments", from: 6, to: 6 },
        { kind: "alt", guard: "payment received", from: 15, to: 23, elseFrom: 23, elseGuard: "nothing received yet" },
        { kind: "alt", guard: "paid online", from: 15, to: 18, elseFrom: 18, elseGuard: "paid in cash" },
        { kind: "opt", guard: "fully settled", from: 22, to: 22 },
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
        a("open", 1, 0, "Open Reports", "Accountant"),
        mg("mper", 2, 0),
        a("period", 3, 0, "Select Report Period", "Accountant"),
        a("vper", 4, 0, "Validate Date Range", "System"),
        d("okp", 5, 0),
        a("perr", 6, 1, "Show Date Range Error", "System"),
        a("read", 6, 0, "Read Payments and Invoices", "System"),
        a("compile", 7, 0, "Compile Sales Data", "System"),
        d("any", 8, 0),
        a("none", 9, -1, "Show No Records for Period", "System"),
        a("gen", 9, 0, "Generate Sales Report", "System"),
        a("chart", 10, 0, "Show Revenue by Month and Source", "System"),
        d("dexp", 11, 0),
        a("exp", 12, 1, "Export Sales Report", "Accountant"),
        mg("m", 13, 0),
        en("e", 14, 0),
      ],
      edges: [
        e("s", "open"), e("open", "mper"), e("mper", "period"), e("period", "vper"), e("vper", "okp"),
        e("okp", "read", "valid range"),
        e("okp", "perr", "invalid range"),
        e("perr", "mper"),
        e("read", "compile"), e("compile", "any"),
        e("any", "gen", "records found"),
        e("any", "none", "no records in period"),
        e("none", "m"),
        e("gen", "chart"), e("chart", "dexp"),
        e("dexp", "exp", "export to file"),
        e("dexp", "m", "view on screen"),
        e("exp", "m"), e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [ACCT, WEB, DB],
      messages: [
        { from: "acct", to: "web", kind: "call", text: "openReports()" },
        { from: "acct", to: "web", kind: "call", text: "selectReportPeriod(from, to)" },
        { from: "web", to: "web", kind: "self", text: "validateDateRange()" },
        { from: "web", to: "acct", kind: "return", text: "Date Range Error" },
        { from: "web", to: "db", kind: "call", text: "readCustomerPayment(range)" },
        { from: "db", to: "web", kind: "return", text: "Customer Payment" },
        { from: "web", to: "db", kind: "call", text: "readInvoiceDetails(range)" },
        { from: "db", to: "web", kind: "return", text: "Invoice Details" },
        { from: "web", to: "web", kind: "self", text: "compileSalesData()" },
        { from: "web", to: "acct", kind: "return", text: "Sales Report and Revenue by Month" },
        { from: "acct", to: "web", kind: "call", text: "exportSalesReport(format)" },
        { from: "web", to: "acct", kind: "return", text: "Exported Report File" },
        { from: "web", to: "acct", kind: "return", text: "No Records for Period" },
      ],
      fragments: [
        { kind: "loop", guard: "while the date range is invalid", from: 2, to: 4 },
        { kind: "alt", guard: "records found", from: 10, to: 13, elseFrom: 13, elseGuard: "no records in period" },
        { kind: "opt", guard: "export to file", from: 11, to: 12 },
      ],
    },
  },
];

/* ─── Sequence sheets ────────────────────────────────────────────────── */

/**
 * One sequence diagram per major process — except where two are one
 * lifecycle, and the team asked for them on one sheet. MP-09 (User
 * Account Management) is drawn on MP-01's (Account Access), the way
 * Book an Appointment and Manage Appointment share MP-06's. The activity
 * diagrams stay one per major process, with their numbers unchanged.
 */
export type SequenceSheet = {
  /** File slug: sequence-<key>.svg */
  key: string;
  num: string;
  name: string;
  /** The major processes whose interactions are on this sheet. */
  majors: string[];
  covers: string[];
  shares?: string[];
  what: string;
  why?: string;
  sequence: { lifelines: SLifeline[]; messages: SMessage[]; fragments?: SFragment[] };
};

function buildSheets(): SequenceSheet[] {
  const sheets: SequenceSheet[] = [];
  for (const mp of MAJORS) {
    if (mp.sequenceOn) continue;
    const riders = MAJORS.filter((m) => m.sequenceOn === mp.num);
    const all = [mp, ...riders];
    // Actors first, in the order they appear; then the system's parts.
    const seen = new Map<string, SLifeline>();
    for (const m of all) for (const l of m.sequence.lifelines) if (!seen.has(l.id)) seen.set(l.id, l);
    const lifelines = [
      ...[...seen.values()].filter((l) => l.actor),
      ...[...seen.values()].filter((l) => !l.actor),
    ];
    sheets.push({
      key: mp.num.toLowerCase(),
      num: all.map((m) => m.num).join(" + "),
      name: riders.length
        ? `${mp.name} and ${riders.map((r) => r.name).join(" and ")}`
        : mp.name,
      majors: all.map((m) => m.num),
      covers: all.flatMap((m) => m.covers),
      shares: all.flatMap((m) => m.shares ?? []),
      what: all.map((m) => m.what).join(" "),
      why: riders.length ? riders.map((r) => r.sequenceWhy).filter(Boolean).join(" ") : mp.why,
      sequence: {
        lifelines,
        messages: all.flatMap((m) => m.sequence.messages),
        /* A rider's fragments are numbered against its own messages, so
           they shift by however many messages come before it on the
           shared sheet. */
        fragments: all.flatMap((m, i) => {
          const shift = all.slice(0, i).reduce((n, p) => n + p.sequence.messages.length, 0);
          return (m.sequence.fragments ?? []).map((f) => ({
            ...f,
            from: f.from + shift,
            to: f.to + shift,
            elseFrom: f.elseFrom === undefined ? undefined : f.elseFrom + shift,
          }));
        }),
      },
    });
  }
  return sheets;
}

export const SEQUENCE_SHEETS: SequenceSheet[] = buildSheets();

/* ─── Deployment ─────────────────────────────────────────────────────── */

/* The deployment diagram has its own model, in its own file: it is the
   one sheet in the chapter that is not derived from the processes, and
   it is drawn in the subject's node / execution environment / artifact
   notation rather than in this file's boxes. Re-exported so the page
   and the renderer still read the chapter from one place. */
export { DEPLOYMENT, DEPLOYMENT_LEGEND, type DNode, type DLink } from "./deployment";
