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
  /**
   * alt only: every branch after the first — the message it starts at, and
   * its condition. Two for a three-way choice, like the dashboard a user
   * lands on by role.
   */
  elses?: { from: number; guard: string }[];
};

/* ─── One major process ──────────────────────────────────────────────── */

export type Major = {
  num: string;
  name: string;
  /** Level-1 processes this diagram is the whole of. */
  covers: string[];
  /**
   * Set on each of two major processes that split one level-1 process
   * between them on purpose — 1.0 LOG IN is MP-01 Register and MP-02
   * Login — so the coverage check accepts both owners.
   */
  split?: boolean;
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

/*
 * Thirteen since revision 5 (27 September): the team asked for Register
 * and Login as two diagrams, MP-01 and MP-02, and for Send Payment to be
 * a diagram of its own, MP-07; the rest moved up to make room. Before
 * that, the eleven as the team drew them (Untitled design (2)) — their
 * names, their steps, their branches. Each sequence diagram below
 * follows its activity diagram step for step — every step is a message
 * with the same name, each decision is an alt or opt, each loop a loop —
 * with the database call a step needs where it reads or stores something.
 *
 * Two places differ from the drawing, both notation:
 *   MP-01  the registration check had no guards on its two branches, and
 *          UML needs one on every branch of a decision
 *   MP-09  the two parallel branches (share the document, record the
 *          minutes) came back together at a diamond; a fork is closed by a
 *          join bar, or the flow carries on twice
 */
export const MAJORS: Major[] = [
  /* ── MP-01 ───────────────────────────────────────────────────────── */
  {
    num: "MP-01",
    name: "Register",
    covers: ["1.0"],
    split: true,
    what: "A customer without an account making one: filling in the form, having the details checked, and confirming the email address it was made with.",
    why: "Register and Login were one diagram until the team asked for them apart. Level 1 still has one box for both, 1.0 LOG IN, so the two share it: this sheet is its Register figure at level 2 (1.1–1.2), MP-02 its Log In figure (1.3–1.6).",
    /* Only customers register; the admin makes staff accounts in Manage
       User Account (MP-11). A form that fails the check comes back to be
       corrected, which is the one loop; the account exists from the
       moment it is created, and confirming the email is what makes it
       usable. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("open", 1, 0, "Open Registration Page", "Customer"),
        mg("mreg", 2, 0),
        a("reg", 3, 0, "Enter Registration Details", "Customer"),
        a("vreg", 4, 0, "Validate Registration Details", "System"),
        d("regok", 5, 0),
        a("create", 6, 0, "Create Customer Account", "System"),
        a("rerr", 6, 1, "Show Registration Error", "System"),
        a("conf", 7, 0, "Send Account Confirmation", "System"),
        a("verify", 8, 0, "Confirm Email Address", "Customer"),
        a("activate", 9, 0, "Activate Customer Account", "System"),
        en("e", 10, 0),
      ],
      edges: [
        e("s", "open"), e("open", "mreg"), e("mreg", "reg"), e("reg", "vreg"), e("vreg", "regok"),
        e("regok", "create", "details valid"),
        e("regok", "rerr", "invalid or email in use"),
        e("rerr", "mreg"),
        e("create", "conf"), e("conf", "verify"), e("verify", "activate"), e("activate", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, WEB, DB, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "openRegistrationPage()" },
        { from: "cust", to: "web", kind: "call", text: "enterRegistrationDetails(firstName, lastName, email, password)" },
        { from: "web", to: "db", kind: "call", text: "readStoredUserRecords(email)" },
        { from: "db", to: "web", kind: "return", text: "Stored User Records" },
        { from: "web", to: "web", kind: "self", text: "validateRegistrationDetails()" },
        { from: "web", to: "cust", kind: "return", text: "Registration Error" },
        { from: "web", to: "db", kind: "call", text: "createCustomerAccount()" },
        { from: "web", to: "mail", kind: "call", text: "sendAccountConfirmation(email)" },
        { from: "mail", to: "cust", kind: "call", text: "Account Confirmation" },
        { from: "cust", to: "web", kind: "call", text: "confirmEmailAddress(token)" },
        { from: "web", to: "db", kind: "call", text: "activateCustomerAccount()" },
        { from: "web", to: "cust", kind: "return", text: "Registration Complete" },
      ],
      fragments: [
        { kind: "loop", guard: "while the registration details are invalid", from: 2, to: 6 },
        { kind: "opt", guard: "invalid or email in use", from: 6, to: 6 },
      ],
    },
  },

  /* ── MP-02 ───────────────────────────────────────────────────────── */
  {
    num: "MP-02",
    name: "Login",
    covers: ["1.0"],
    split: true,
    what: "Getting into the system — signing in, being sent to the console the account's role allows, and getting back in after forgetting the password.",
    why: "The other half of 1.0 LOG IN: its Log In figure at level 2 (1.3–1.6), with Register (MP-01) as the first.",
    /* "User" is whoever is signing in: a customer, the admin or the
       accountant all come through the same page, and the role is only
       known once the credentials check out. Two merges on the way into
       the sign-in, so the return after a reset and the retry after a
       wrong password each arrive at their own. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("open", 1, 0, "Open the Web System", "User"),
        mg("mreset", 2, 0),
        mg("mretry", 3, 0),
        a("creds", 4, 0, "Enter Login Credentials", "User"),
        a("check", 5, 0, "Validate Credentials", "System"),
        d("valid", 6, 0),
        a("role", 7, 0, "Authenticate User Roles", "System"),
        a("err", 7, 2, "Show Login Error", "System"),
        d("which", 8, 0),
        d("retry", 8, 2),
        a("cd", 9, -1, "Open Customer Dashboard", "System"),
        a("ac", 9, 0, "Open Admin Console", "System"),
        a("fc", 9, 1, "Open Finance Console", "System"),
        a("fp", 9, 2, "Request Password Reset", "User"),
        mg("m3", 10, 0),
        mg("mcode", 10, 2),
        en("e", 11, 0),
        a("sendc", 11, 2, "Send Verification Code via Email", "System"),
        a("entc", 12, 2, "Enter Verification Code", "User"),
        a("valc", 13, 2, "Validate Verification Code", "System"),
        d("codeok", 14, 2),
        a("newpw", 15, 2, "Set New Password", "User"),
        a("cerr", 15, 3, "Show Invalid Code", "System"),
        a("upw", 16, 2, "Update Password", "System"),
      ],
      /* The loops back up are listed innermost last, so each takes a lane
         of the gutter that keeps it clear of the others. */
      edges: [
        e("s", "open"), e("open", "mreset"), e("mreset", "mretry"), e("mretry", "creds"),
        e("creds", "check"), e("check", "valid"),
        e("valid", "role", "credentials match"),
        e("valid", "err", "credentials wrong"),
        e("role", "which"),
        e("which", "cd", "customer"),
        e("which", "ac", "admin"),
        e("which", "fc", "accountant"),
        e("cd", "m3"), e("ac", "m3"), e("fc", "m3"), e("m3", "e"),
        e("err", "retry"),
        e("retry", "mretry", "try again"),
        e("retry", "fp", "forgot the password"),
        e("fp", "mcode"), e("mcode", "sendc"), e("sendc", "entc"), e("entc", "valc"),
        e("valc", "codeok"),
        e("codeok", "newpw", "correct code"),
        e("codeok", "cerr", "invalid code"),
        e("newpw", "upw"),
        // The reset ends where it started: back at the sign-in, with the
        // new password.
        e("upw", "mreset"),
        e("cerr", "mcode"),
      ],
    },
    sequence: {
      lifelines: [USER, WEB, DB, MAIL],
      messages: [
        { from: "user", to: "web", kind: "call", text: "openWebSystem()" },
        { from: "user", to: "web", kind: "call", text: "enterLoginCredentials(email, password)" },
        { from: "web", to: "db", kind: "call", text: "validateCredentials(email, password)" },
        { from: "db", to: "web", kind: "return", text: "Stored User Record" },
        { from: "web", to: "web", kind: "self", text: "authenticateUserRoles()" },
        { from: "web", to: "user", kind: "return", text: "Customer Dashboard" },
        { from: "web", to: "user", kind: "return", text: "Admin Console" },
        { from: "web", to: "user", kind: "return", text: "Finance Console" },
        { from: "web", to: "user", kind: "return", text: "Login Error" },
        { from: "user", to: "web", kind: "call", text: "requestPasswordReset(email)" },
        { from: "web", to: "mail", kind: "call", text: "sendVerificationCode(email)" },
        { from: "mail", to: "user", kind: "call", text: "Verification Code" },
        { from: "user", to: "web", kind: "call", text: "enterVerificationCode(code)" },
        { from: "web", to: "web", kind: "self", text: "validateVerificationCode()" },
        { from: "web", to: "user", kind: "return", text: "Invalid Code" },
        { from: "user", to: "web", kind: "call", text: "setNewPassword(newPassword)" },
        { from: "web", to: "db", kind: "call", text: "updatePassword()" },
      ],
      fragments: [
        { kind: "loop", guard: "until the credentials match", from: 2, to: 17 },
        { kind: "alt", guard: "credentials match", from: 5, to: 17, elses: [{ from: 9, guard: "credentials wrong" }] },
        {
          kind: "alt",
          guard: "customer",
          from: 6,
          to: 8,
          elses: [
            { from: 7, guard: "admin" },
            { from: 8, guard: "accountant" },
          ],
        },
        { kind: "opt", guard: "forgot the password", from: 10, to: 17 },
        { kind: "loop", guard: "while the code is invalid", from: 11, to: 15 },
      ],
    },
  },

  /* ── MP-03 ───────────────────────────────────────────────────────── */
  {
    num: "MP-03",
    name: "View Services Content",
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
        a("sfb", 8, 1, "Save Feedback", "System"),
        a("show", 9, 1, "Show Feedback Under Content", "System"),
        mg("m2", 10, 0),
        en("e", 11, 0),
      ],
      edges: [
        e("s", "browse"), e("browse", "view"), e("view", "dsub"),
        e("dsub", "sub", "wants updates"),
        e("dsub", "m1", "not subscribing"),
        e("sub", "m1"),
        e("m1", "dfb"),
        e("dfb", "fb", "has feedback to give"),
        e("dfb", "m2", "no feedback"),
        e("fb", "sfb"), e("sfb", "show"), e("show", "m2"),
        e("m2", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, WEB, DB],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "browseServicesContent()" },
        { from: "web", to: "db", kind: "call", text: "readPublishedContent()" },
        { from: "db", to: "web", kind: "return", text: "Published Content" },
        { from: "cust", to: "web", kind: "call", text: "viewContentDetails(contentId)" },
        { from: "cust", to: "web", kind: "call", text: "subscribeToUpdates()" },
        { from: "web", to: "db", kind: "call", text: "writeSubscriber(accountEmail)" },
        { from: "cust", to: "web", kind: "call", text: "submitFeedback(contentId, comment)" },
        { from: "web", to: "db", kind: "call", text: "saveFeedback()" },
        { from: "web", to: "cust", kind: "return", text: "Feedback Shown Under Content" },
      ],
      fragments: [
        { kind: "opt", guard: "wants updates", from: 5, to: 6 },
        { kind: "opt", guard: "has feedback to give", from: 7, to: 9 },
      ],
    },
  },

  /* ── MP-04 ───────────────────────────────────────────────────────── */
  {
    num: "MP-04",
    name: "Utilize AI Assistance and send Inquiry",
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
        a("rec", 5, 1, "Send Chatbot Recommendation", "AI Service"),
        d("helped", 6, 1),
        mg("mesc", 6, 0),
        en("eok", 7, 1),
        a("form", 7, 0, "Fill In Inquiry Form", "Customer"),
        a("send", 8, 0, "Send Inquiry to Admin", "Customer"),
        a("record", 9, 0, "Record Inquiry Details", "System"),
        a("view", 10, 0, "View Inquiry", "Admin"),
        a("resp", 11, 0, "Send Inquiry Response", "Admin"),
        a("email", 12, 0, "Send Email Response", "System"),
        en("e", 13, 0),
      ],
      edges: [
        e("s", "ask"), e("ask", "read"), e("read", "search"), e("search", "found"),
        e("found", "rec", "answer found in content"),
        e("found", "mesc", "cannot fully answer"),
        e("rec", "helped"),
        e("helped", "eok", "question answered"),
        e("helped", "mesc", "still needs help"),
        e("mesc", "form"), e("form", "send"), e("send", "record"), e("record", "view"),
        e("view", "resp"), e("resp", "email"), e("email", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, ADMIN, WEB, DB, AI, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "askAIAssistance(question)" },
        { from: "web", to: "ai", kind: "call", text: "readInquiry(question)" },
        { from: "ai", to: "ai", kind: "self", text: "searchPublishedContent()" },
        { from: "ai", to: "web", kind: "return", text: "Chatbot Recommendation" },
        { from: "web", to: "cust", kind: "return", text: "Chatbot Recommendation" },
        { from: "cust", to: "web", kind: "call", text: "fillInInquiryForm(reason, message)" },
        { from: "cust", to: "web", kind: "call", text: "sendInquiryToAdmin()" },
        { from: "web", to: "db", kind: "call", text: "recordInquiryDetails()" },
        { from: "admin", to: "web", kind: "call", text: "viewInquiry(inquiryId)" },
        { from: "web", to: "db", kind: "call", text: "readInquiryDetails()" },
        { from: "db", to: "web", kind: "return", text: "Inquiry Details" },
        { from: "admin", to: "web", kind: "call", text: "sendInquiryResponse(reply)" },
        { from: "web", to: "mail", kind: "call", text: "sendEmailResponse(reply)" },
        { from: "mail", to: "cust", kind: "call", text: "Inquiry Response" },
      ],
      fragments: [
        { kind: "opt", guard: "answer found in content", from: 4, to: 5 },
        { kind: "opt", guard: "cannot fully answer, or still needs help", from: 6, to: 14 },
      ],
    },
  },

  /* ── MP-05 ───────────────────────────────────────────────────────── */
  {
    num: "MP-05",
    name: "Register Event",
    covers: ["5.0"],
    shares: ["11.0"],
    what: "Taking a seat at a free webinar, and receiving the meeting link the admin sends to the registrants.",
    why: "The admin's send is the second half of the customer's registration: the registrant list is what decides who the link goes to. Managing the event itself belongs to Manage Content (MP-10); only the two steps that finish a registration are drawn here.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("view", 1, 0, "View Events", "Customer"),
        a("sel", 2, 0, "Select Event", "Customer"),
        d("slot", 3, 0),
        a("sub", 4, 0, "Submit Event Registration", "Customer"),
        a("un", 4, 1, "Show Event Unavailable", "System"),
        a("val", 5, 0, "Validate Event Registration", "System"),
        a("save", 6, 0, "Save Event Registrant Details", "System"),
        a("conf", 7, 0, "Send Registration Confirmation", "System"),
        a("vreg", 8, 0, "View Event Registration", "Admin"),
        a("link", 9, 0, "Send Meeting Link by email", "Admin"),
        mg("m", 10, 0),
        en("e", 11, 0),
      ],
      edges: [
        e("s", "view"), e("view", "sel"), e("sel", "slot"),
        e("slot", "sub", "slot available"),
        e("slot", "un", "event closed or full"),
        e("un", "m"),
        e("sub", "val"), e("val", "save"), e("save", "conf"), e("conf", "vreg"), e("vreg", "link"),
        e("link", "m"), e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, ADMIN, WEB, DB, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "viewEvents()" },
        { from: "web", to: "db", kind: "call", text: "readOpenEvents()" },
        { from: "db", to: "web", kind: "return", text: "Open Events" },
        { from: "cust", to: "web", kind: "call", text: "selectEvent(eventId)" },
        { from: "cust", to: "web", kind: "call", text: "submitEventRegistration(firstName, lastName, email)" },
        { from: "web", to: "web", kind: "self", text: "validateEventRegistration()" },
        { from: "web", to: "db", kind: "call", text: "saveEventRegistrantDetails()" },
        { from: "web", to: "mail", kind: "call", text: "sendRegistrationConfirmation(email)" },
        { from: "mail", to: "cust", kind: "call", text: "Registration Confirmation" },
        { from: "admin", to: "web", kind: "call", text: "viewEventRegistration(eventId)" },
        { from: "web", to: "db", kind: "call", text: "readEventRegistrants()" },
        { from: "db", to: "web", kind: "return", text: "Event Registrants" },
        { from: "admin", to: "web", kind: "call", text: "sendMeetingLinkByEmail(link)" },
        { from: "web", to: "mail", kind: "call", text: "sendMeetingLink(registrants, link)" },
        { from: "mail", to: "cust", kind: "call", text: "Meeting Link" },
        { from: "web", to: "cust", kind: "return", text: "Event Unavailable" },
      ],
      fragments: [
        { kind: "alt", guard: "slot available", from: 5, to: 16, elses: [{ from: 16, guard: "event closed or full" }] },
      ],
    },
  },

  /* ── MP-06 ───────────────────────────────────────────────────────── */
  {
    num: "MP-06",
    name: "Enroll Course",
    covers: ["6.0"],
    shares: ["7.0"],
    what: "Enrolling in a course, paying for it when it is a premium one, and getting access.",
    why: "A premium enrolment is not finished until it is paid for, so the payment is drawn in the middle of it — the three payment steps are Send Payment's (MP-07), which draws them in full.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("view", 1, 0, "View Course", "Customer"),
        a("search", 2, 0, "Search Published Content", "Customer"),
        a("select", 3, 0, "Select Course", "Customer"),
        d("tier", 4, 0),
        a("free", 5, -1, "Enroll Free Course", "Customer"),
        a("prem", 5, 0, "Enroll Premium Course", "Customer"),
        a("amt", 6, 0, "Check Payment Amount", "Customer"),
        a("pay", 7, 0, "Pay Online", "Customer"),
        a("conf", 8, 0, "Confirm Payment", "Payment Gateway"),
        d("paid", 9, 0),
        mg("m1", 10, 0),
        a("notc", 10, 1, "Show Payment Not Completed", "System"),
        a("grant", 11, 0, "Grant Course Access", "System"),
        a("save", 12, 0, "Save Enrollee Details", "System"),
        mg("m2", 13, 0),
        en("e", 14, 0),
      ],
      edges: [
        e("s", "view"), e("view", "search"), e("search", "select"), e("select", "tier"),
        e("tier", "prem", "premium course"),
        e("tier", "free", "free course"),
        e("free", "m1"),
        e("prem", "amt"), e("amt", "pay"), e("pay", "conf"), e("conf", "paid"),
        e("paid", "m1", "payment recorded"),
        e("paid", "notc", "payment not completed"),
        e("notc", "m2"),
        e("m1", "grant"), e("grant", "save"), e("save", "m2"), e("m2", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, WEB, DB, PAY],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "viewCourse()" },
        { from: "web", to: "db", kind: "call", text: "readPublishedCourses()" },
        { from: "db", to: "web", kind: "return", text: "Published Courses" },
        { from: "cust", to: "web", kind: "call", text: "searchPublishedContent(keyword)" },
        { from: "cust", to: "web", kind: "call", text: "selectCourse(courseId)" },
        { from: "cust", to: "web", kind: "call", text: "enrollFreeCourse(courseId)" },
        { from: "cust", to: "web", kind: "call", text: "enrollPremiumCourse(courseId)" },
        { from: "cust", to: "web", kind: "call", text: "checkPaymentAmount()" },
        { from: "web", to: "cust", kind: "return", text: "Payment Amount" },
        { from: "cust", to: "pay", kind: "call", text: "payOnline(amount)" },
        { from: "pay", to: "web", kind: "call", text: "confirmPayment(reference)" },
        { from: "web", to: "web", kind: "self", text: "grantCourseAccess()" },
        { from: "web", to: "db", kind: "call", text: "saveEnrolleeDetails()" },
        { from: "web", to: "cust", kind: "return", text: "Payment Not Completed" },
      ],
      fragments: [
        { kind: "alt", guard: "free course", from: 6, to: 11, elses: [{ from: 7, guard: "premium course" }] },
        {
          kind: "alt",
          guard: "free course, or payment recorded",
          from: 12,
          to: 14,
          elses: [{ from: 14, guard: "payment not completed" }],
        },
      ],
    },
  },

  /* ── MP-07 ───────────────────────────────────────────────────────── */
  {
    num: "MP-07",
    name: "Send Payment",
    covers: ["7.0"],
    what: "Paying for something on the site — a premium course, or an instalment of an invoice — through GCash or Maya, and getting a receipt for it.",
    why: "Its own diagram at the team's request. Enroll Course (MP-06) and Manage Invoice (MP-12) both reach this point, and it is the same payment either way: the amount is checked, the money is sent, the reference is given, and the payment is recorded.",
    /* One loop, for a reference that is missing or too short to trace;
       the gateway's answer then decides whether there is a payment to
       record at all. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("item", 1, 0, "Select Item to Pay", "Customer"),
        a("amt", 2, 0, "Check Payment Amount", "Customer"),
        a("method", 3, 0, "Choose Payment Method", "Customer"),
        a("pay", 4, 0, "Pay Online", "Customer"),
        mg("mref", 5, 0),
        a("ref", 6, 0, "Enter Payment Reference", "Customer"),
        a("vref", 7, 0, "Validate Payment Reference", "System"),
        d("refok", 8, 0),
        a("conf", 9, 0, "Confirm Payment", "Payment Gateway"),
        a("rerr", 9, 1, "Show Reference Error", "System"),
        d("paid", 10, 0),
        a("rec", 11, 0, "Record Customer Payment", "System"),
        a("notc", 11, 1, "Show Payment Not Completed", "System"),
        a("rcpt", 12, 0, "Generate Receipt", "System"),
        a("pconf", 13, 0, "Send Payment Confirmation", "System"),
        mg("m", 14, 0),
        en("e", 15, 0),
      ],
      edges: [
        e("s", "item"), e("item", "amt"), e("amt", "method"), e("method", "pay"),
        e("pay", "mref"), e("mref", "ref"), e("ref", "vref"), e("vref", "refok"),
        e("refok", "conf", "reference complete"),
        e("refok", "rerr", "missing or too short"),
        e("rerr", "mref"),
        e("conf", "paid"),
        e("paid", "rec", "payment recorded"),
        e("paid", "notc", "payment not completed"),
        e("rec", "rcpt"), e("rcpt", "pconf"), e("pconf", "m"),
        e("notc", "m"), e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, WEB, DB, PAY],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "selectItemToPay(itemId)" },
        { from: "cust", to: "web", kind: "call", text: "checkPaymentAmount()" },
        { from: "web", to: "db", kind: "call", text: "readAmountDue(itemId)" },
        { from: "db", to: "web", kind: "return", text: "Amount Due" },
        { from: "web", to: "cust", kind: "return", text: "Payment Amount" },
        { from: "cust", to: "web", kind: "call", text: "choosePaymentMethod(wallet)" },
        { from: "cust", to: "pay", kind: "call", text: "payOnline(amount)" },
        { from: "pay", to: "cust", kind: "return", text: "Transaction Reference" },
        { from: "cust", to: "web", kind: "call", text: "enterPaymentReference(reference)" },
        { from: "web", to: "web", kind: "self", text: "validatePaymentReference()" },
        { from: "web", to: "cust", kind: "return", text: "Reference Error" },
        { from: "pay", to: "web", kind: "call", text: "confirmPayment(reference)" },
        { from: "web", to: "db", kind: "call", text: "recordCustomerPayment()" },
        { from: "web", to: "db", kind: "call", text: "generateReceipt()" },
        { from: "web", to: "cust", kind: "return", text: "Payment Confirmation" },
        { from: "web", to: "cust", kind: "return", text: "Payment Not Completed" },
      ],
      fragments: [
        { kind: "loop", guard: "while the reference is missing or too short", from: 9, to: 11 },
        { kind: "opt", guard: "missing or too short", from: 11, to: 11 },
        {
          kind: "alt",
          guard: "payment recorded",
          from: 13,
          to: 16,
          elses: [{ from: 16, guard: "payment not completed" }],
        },
      ],
    },
  },

  /* ── MP-08 ───────────────────────────────────────────────────────── */
  {
    num: "MP-08",
    name: "Book an Appointment",
    covers: ["8.0", "13.0"],
    what: "Asking for a consultation slot, and the admin deciding on it.",
    why: "A booking request without a decision is not a booking. The customer's half and the admin's half are one workflow with a wait in the middle, and the rejection reason and the meeting link are both answers to the same request.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("check", 1, 0, "Check Availability", "Customer"),
        d("slot", 2, 0),
        a("sel", 3, 0, "Select Date and Time", "Customer"),
        a("none", 3, 1, "Show No Available Slot", "System"),
        a("sub", 4, 0, "Submit Booking Request", "Customer"),
        a("vb", 5, 0, "View Booking Request", "Admin"),
        d("dec", 6, 0),
        a("rej", 7, -1, "Mark Request Rejected", "Admin"),
        a("appr", 7, 0, "Mark Request Approved", "Admin"),
        a("reason", 8, -1, "Enter Rejection Reason", "Admin"),
        a("sched", 8, 0, "Schedule Virtual Meeting", "Admin"),
        a("sendr", 9, -1, "Send Decision via Email", "System"),
        a("pick", 9, 0, "Pick Preferred Time", "Admin"),
        a("senda", 10, 0, "Send Decision via Email", "System"),
        mg("m1", 11, 0),
        a("status", 12, 0, "View Appointment Status", "Customer"),
        mg("m2", 13, 0),
        en("e", 14, 0),
      ],
      edges: [
        e("s", "check"), e("check", "slot"),
        e("slot", "sel", "slot available"),
        e("slot", "none", "no slot available"),
        e("none", "m2"),
        e("sel", "sub"), e("sub", "vb"), e("vb", "dec"),
        e("dec", "appr", "approved"),
        e("dec", "rej", "rejected"),
        e("rej", "reason"), e("reason", "sendr"), e("sendr", "m1"),
        e("appr", "sched"), e("sched", "pick"), e("pick", "senda"), e("senda", "m1"),
        e("m1", "status"), e("status", "m2"), e("m2", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, ADMIN, WEB, DB, MAIL],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "checkAvailability(month)" },
        { from: "web", to: "db", kind: "call", text: "readBookedAndBlockedTimes()" },
        { from: "db", to: "web", kind: "return", text: "Available Slots" },
        { from: "cust", to: "web", kind: "call", text: "selectDateAndTime(date, time)" },
        { from: "cust", to: "web", kind: "call", text: "submitBookingRequest(date, time, concern)" },
        { from: "web", to: "db", kind: "call", text: "saveBookingRequest()" },
        { from: "admin", to: "web", kind: "call", text: "viewBookingRequest(bookingId)" },
        { from: "web", to: "db", kind: "call", text: "readBookingRequest()" },
        { from: "db", to: "web", kind: "return", text: "Booking Request" },
        { from: "admin", to: "web", kind: "call", text: "markRequestApproved(bookingId)" },
        { from: "admin", to: "web", kind: "call", text: "scheduleVirtualMeeting(link)" },
        { from: "admin", to: "web", kind: "call", text: "pickPreferredTime(time)" },
        { from: "web", to: "db", kind: "call", text: "saveApprovedAppointment()" },
        { from: "web", to: "mail", kind: "call", text: "sendDecisionViaEmail(approved, time, link)" },
        { from: "mail", to: "cust", kind: "call", text: "Approval and Meeting Link" },
        { from: "admin", to: "web", kind: "call", text: "markRequestRejected(bookingId)" },
        { from: "admin", to: "web", kind: "call", text: "enterRejectionReason(reason)" },
        { from: "web", to: "db", kind: "call", text: "saveRejectedRequest(reason)" },
        { from: "web", to: "mail", kind: "call", text: "sendDecisionViaEmail(rejected, reason)" },
        { from: "mail", to: "cust", kind: "call", text: "Rejection Reason" },
        { from: "cust", to: "web", kind: "call", text: "viewAppointmentStatus()" },
        { from: "web", to: "cust", kind: "return", text: "Appointment Status" },
        { from: "web", to: "cust", kind: "return", text: "No Available Slot" },
      ],
      fragments: [
        { kind: "alt", guard: "slot available", from: 4, to: 23, elses: [{ from: 23, guard: "no slot available" }] },
        { kind: "alt", guard: "approved", from: 10, to: 20, elses: [{ from: 16, guard: "rejected" }] },
      ],
    },
  },

  /* ── MP-09 ───────────────────────────────────────────────────────── */
  {
    num: "MP-09",
    name: "Manage Project Lead",
    covers: ["9.0"],
    what: "Running an engagement end to end: the admin opens it, holds the meetings and shares what comes out of them, and the customer reads the progress and the documents.",
    why: "Both roles are in this one diagram because View Project Lead was merged into Manage Project Lead: the customer's two steps at the end are 9.8 and 9.9 on the level-2 sheet.",
    /* A no-show is rescheduled and the meeting plan set again; a meeting
       that happened updates the progress and forks into sharing the
       document and recording the minutes; and the whole round repeats
       while contracted sessions remain. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("add", 1, 0, "Add New Project", "Admin"),
        a("attach", 2, 0, "Attach Project Contract", "Admin"),
        mg("mplan", 3, 0),
        a("plan", 4, 0, "Set Meeting Plan", "Admin"),
        mg("mnext", 5, 0),
        a("attend", 6, 0, "Record Meeting Attendance", "Admin"),
        d("present", 7, 0),
        a("prog", 8, 0, "Update Project Progress", "System"),
        a("resched", 8, 1, "Reschedule Session", "Admin"),
        fk("both", 9, 0),
        a("share", 10, -1, "Share Project Document", "Admin"),
        a("minutes", 10, 1, "Record Session Minutes", "Admin"),
        d("useai", 11, 1),
        a("sum", 12, 2, "Summarize Session Minutes", "AI Service"),
        mg("m1", 13, 1),
        jn("done", 14, 0),
        d("more", 15, 0),
        a("vlist", 16, 0, "View Project List", "Customer"),
        a("vdoc", 17, 0, "View Project Document", "Customer"),
        en("e", 18, 0),
      ],
      edges: [
        e("s", "add"), e("add", "attach"), e("attach", "mplan"), e("mplan", "plan"),
        e("plan", "mnext"), e("mnext", "attend"), e("attend", "present"),
        e("present", "prog", "present"),
        e("present", "resched", "no show"),
        e("prog", "both"),
        e("both", "share"), e("both", "minutes"),
        e("minutes", "useai"),
        e("useai", "sum", "use AI summarizer"),
        e("useai", "m1", "keep minutes as written"),
        e("sum", "m1"),
        e("share", "done"), e("m1", "done"),
        e("done", "more"),
        e("more", "vlist", "sessions completed"),
        e("more", "mnext", "sessions remaining"),
        e("resched", "mplan"),
        e("vlist", "vdoc"), e("vdoc", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, CUST, WEB, DB, AI],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "addNewProject(client, details)" },
        { from: "web", to: "db", kind: "call", text: "saveProjectDetails()" },
        { from: "admin", to: "web", kind: "call", text: "attachProjectContract(file)" },
        { from: "web", to: "db", kind: "call", text: "saveProjectContract()" },
        { from: "admin", to: "web", kind: "call", text: "setMeetingPlan(sessionCount, dates)" },
        { from: "web", to: "db", kind: "call", text: "saveMeetingPlan()" },
        { from: "admin", to: "web", kind: "call", text: "recordMeetingAttendance(attendance)" },
        { from: "web", to: "db", kind: "call", text: "updateProjectProgress()" },
        { from: "admin", to: "web", kind: "call", text: "shareProjectDocument(file)" },
        { from: "web", to: "db", kind: "call", text: "saveProjectDocument()" },
        { from: "admin", to: "web", kind: "call", text: "recordSessionMinutes(notes)" },
        { from: "web", to: "ai", kind: "call", text: "summarizeSessionMinutes(notes)" },
        { from: "ai", to: "web", kind: "return", text: "Session Summary" },
        { from: "web", to: "db", kind: "call", text: "saveSessionMinutes()" },
        { from: "admin", to: "web", kind: "call", text: "rescheduleSession(sessionId)" },
        { from: "admin", to: "web", kind: "call", text: "setMeetingPlan(updatedDates)" },
        { from: "web", to: "db", kind: "call", text: "saveMeetingPlan()" },
        { from: "cust", to: "web", kind: "call", text: "viewProjectList()" },
        { from: "web", to: "db", kind: "call", text: "readProjectList()" },
        { from: "db", to: "web", kind: "return", text: "Project List" },
        { from: "cust", to: "web", kind: "call", text: "viewProjectDocument(projectId)" },
        { from: "web", to: "cust", kind: "return", text: "Project Document" },
      ],
      fragments: [
        { kind: "loop", guard: "while sessions remain", from: 7, to: 17 },
        { kind: "alt", guard: "present", from: 8, to: 17, elses: [{ from: 15, guard: "no show" }] },
        { kind: "opt", guard: "use AI summarizer", from: 12, to: 13 },
      ],
    },
  },

  /* ── MP-10 ───────────────────────────────────────────────────────── */
  {
    num: "MP-10",
    name: "Manage Content",
    covers: ["11.0"],
    what: "Publishing what the public site shows, and reading back who responded to it.",
    /* The three response lists are looked at side by side, so they are a
       fork; newsletter posts, events and courses are composed the same
       way, so they share one branch. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("manage", 1, 0, "Manage Content", "Admin"),
        d("what", 2, 0),
        fk("look", 3, 0),
        a("compose", 3, 1, "Compose Newsletter, Event, or Course", "Admin"),
        a("venr", 4, -2, "View Course Enrollee", "Admin"),
        a("vsub", 4, -1, "View Subscriber and Feedback", "Admin"),
        a("vreg", 4, 0, "View Event Registrant", "Admin"),
        d("dpub", 4, 1),
        jn("seen", 5, 0),
        a("publish", 5, 1, "Publish to the public site", "System"),
        a("draft", 5, 2, "Save as Draft", "System"),
        a("tag", 6, 1, "Mark as New for one week", "System"),
        mg("mp", 7, 1),
        a("edit", 8, 1, "Edit or Delete Event", "Admin"),
        mg("mend", 9, 0),
        en("e", 10, 0),
      ],
      edges: [
        e("s", "manage"), e("manage", "what"),
        e("what", "look", "review the responses"),
        e("what", "compose", "publish or change content"),
        e("look", "venr"), e("look", "vsub"), e("look", "vreg"),
        e("venr", "seen"), e("vsub", "seen"), e("vreg", "seen"),
        e("seen", "mend"),
        e("compose", "dpub"),
        e("dpub", "publish", "publish now"),
        e("dpub", "draft", "keep as draft"),
        e("publish", "tag"), e("tag", "mp"), e("draft", "mp"),
        e("mp", "edit"), e("edit", "mend"),
        e("mend", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, WEB, DB],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "manageContent()" },
        { from: "admin", to: "web", kind: "call", text: "viewCourseEnrollee(courseId)" },
        { from: "admin", to: "web", kind: "call", text: "viewSubscriberAndFeedback()" },
        { from: "admin", to: "web", kind: "call", text: "viewEventRegistrant(eventId)" },
        { from: "web", to: "db", kind: "call", text: "readResponses()" },
        { from: "db", to: "web", kind: "return", text: "Enrollees, Subscribers, Feedback and Registrants" },
        { from: "admin", to: "web", kind: "call", text: "composeNewsletterEventOrCourse(details)" },
        { from: "web", to: "db", kind: "call", text: "publishToPublicSite()" },
        { from: "web", to: "web", kind: "self", text: "markAsNewForOneWeek()" },
        { from: "web", to: "db", kind: "call", text: "saveAsDraft()" },
        { from: "admin", to: "web", kind: "call", text: "editOrDeleteEvent(eventId)" },
        { from: "web", to: "db", kind: "call", text: "saveEventChanges()" },
      ],
      fragments: [
        {
          kind: "alt",
          guard: "review the responses",
          from: 2,
          to: 12,
          elses: [{ from: 7, guard: "publish or change content" }],
        },
        { kind: "alt", guard: "publish now", from: 8, to: 10, elses: [{ from: 10, guard: "keep as draft" }] },
      ],
    },
  },

  /* ── MP-11 ───────────────────────────────────────────────────────── */
  {
    num: "MP-11",
    name: "Manage User Account",
    covers: ["10.0"],
    what: "Deciding who can sign in, and stopping the people who have left.",
    why: "The admin's own workflow, started and finished in the console: it does not wait on anyone signing in, so it is not the next step of Login. The account it creates is the one that signs in on MP-02, and the deactivation is what that sign-in is refused by.",
    /* Drawn as the team drew it, mirrored: the new-staff branch is on the
       right here, because a loop back up always runs down the right-hand
       side of these sheets. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("manage", 1, 0, "Manage User Account", "Admin"),
        a("list", 2, 0, "Display Account List", "System"),
        d("what", 3, 0),
        a("sel", 4, 0, "Select User Account", "Admin"),
        mg("madd", 4, 1),
        d("dchg", 5, 0),
        a("enter", 5, 1, "Enter New Account Details", "Admin"),
        a("deact", 6, -1, "Deactivate User Account", "Admin"),
        a("edit", 6, 0, "Edit Account Details", "Admin"),
        a("vadd", 6, 1, "Validate Account Details", "System"),
        a("revoke", 7, -1, "Revoke Sign-In Access", "System"),
        a("role", 7, 0, "Update Role and Access", "Admin"),
        d("okadd", 7, 1),
        a("create", 8, 1, "Create User Account", "System"),
        a("missing", 8, 2, "Show Missing Fields", "System"),
        mg("m", 9, 0),
        a("save", 10, 0, "Save to User Records", "System"),
        a("shown", 11, 0, "Display Updated Account List", "System"),
        en("e", 12, 0),
      ],
      edges: [
        e("s", "manage"), e("manage", "list"), e("list", "what"),
        e("what", "madd", "new staff member"),
        e("what", "sel", "existing account"),
        e("madd", "enter"), e("enter", "vadd"), e("vadd", "okadd"),
        e("okadd", "create", "details valid"),
        e("okadd", "missing", "fields missing"),
        e("missing", "madd"),
        e("create", "m"),
        e("sel", "dchg"),
        e("dchg", "edit", "details changed"),
        e("dchg", "deact", "staff member has left"),
        e("edit", "role"), e("deact", "revoke"),
        e("role", "m"), e("revoke", "m"),
        e("m", "save"), e("save", "shown"), e("shown", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, WEB, DB],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "manageUserAccount()" },
        { from: "web", to: "db", kind: "call", text: "readUserAccounts()" },
        { from: "db", to: "web", kind: "return", text: "User Accounts" },
        { from: "web", to: "admin", kind: "return", text: "Account List" },
        { from: "admin", to: "web", kind: "call", text: "enterNewAccountDetails(firstName, lastName, email, role)" },
        { from: "web", to: "web", kind: "self", text: "validateAccountDetails()" },
        { from: "web", to: "admin", kind: "return", text: "Missing Fields" },
        { from: "web", to: "web", kind: "self", text: "createUserAccount()" },
        { from: "admin", to: "web", kind: "call", text: "selectUserAccount(userId)" },
        { from: "admin", to: "web", kind: "call", text: "editAccountDetails(changes)" },
        { from: "admin", to: "web", kind: "call", text: "updateRoleAndAccess(role)" },
        { from: "admin", to: "web", kind: "call", text: "deactivateUserAccount(userId)" },
        { from: "web", to: "web", kind: "self", text: "revokeSignInAccess()" },
        { from: "web", to: "db", kind: "call", text: "saveToUserRecords()" },
        { from: "web", to: "admin", kind: "return", text: "Updated Account List" },
      ],
      fragments: [
        { kind: "alt", guard: "new staff member", from: 5, to: 13, elses: [{ from: 9, guard: "existing account" }] },
        { kind: "loop", guard: "while fields are missing", from: 5, to: 7 },
        { kind: "alt", guard: "details changed", from: 10, to: 13, elses: [{ from: 12, guard: "staff member has left" }] },
      ],
    },
  },

  /* ── MP-12 ───────────────────────────────────────────────────────── */
  {
    num: "MP-12",
    name: "Manage Invoice",
    covers: ["14.0"],
    what: "Billing an engagement against its contract, and following the payments in.",
    /* How the money came in is asked once the money is there: cash or
       online is a property of a payment, so that question only exists on
       the [payment received] side. Both rails meet at the receipt, and the
       balance left then decides whether the invoice is settled. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("doc", 1, 0, "View Project Document", "Accountant"),
        a("enc", 2, 0, "Encode Invoice", "Accountant"),
        d("inst", 3, 0),
        a("plan", 4, 1, "Set Payment Plan", "Accountant"),
        mg("m1", 5, 0),
        a("issue", 6, 0, "Issue Invoice", "Accountant"),
        a("notify", 7, 0, "Notify Customer of Invoice", "System"),
        a("cust", 8, 0, "View Issued Invoice", "Customer"),
        a("send", 9, 0, "Send Payment", "Customer"),
        a("list", 10, 0, "View Payment List", "Accountant"),
        d("paid", 11, 0),
        d("how", 12, 0),
        a("wait", 12, 2, "Leave Balance Outstanding", "System"),
        a("online", 13, -1, "Encode Online Payment", "Accountant"),
        a("cash", 13, 1, "Encode Cash Payment", "Accountant"),
        en("ewait", 13, 2),
        mg("m3", 14, 0),
        a("rcpt", 15, 0, "Generate Receipt", "System"),
        d("settled", 16, 0),
        a("close", 17, -1, "Mark Invoice as Paid", "System"),
        mg("m4", 18, 0),
        a("bal", 19, 0, "Update Remaining Balance", "System"),
        en("e", 20, 0),
      ],
      edges: [
        e("s", "doc"), e("doc", "enc"), e("enc", "inst"),
        e("inst", "plan", "paid by instalments"),
        e("inst", "m1", "settled in full"),
        e("plan", "m1"),
        e("m1", "issue"), e("issue", "notify"), e("notify", "cust"), e("cust", "send"), e("send", "list"),
        e("list", "paid"),
        e("paid", "how", "payment received"),
        e("paid", "wait", "nothing received yet"),
        e("wait", "ewait"),
        e("how", "online", "paid online"),
        e("how", "cash", "paid in cash"),
        e("online", "m3"), e("cash", "m3"),
        e("m3", "rcpt"), e("rcpt", "settled"),
        e("settled", "close", "fully settled"),
        e("settled", "m4", "has remaining balance"),
        e("close", "m4"),
        e("m4", "bal"), e("bal", "e"),
      ],
    },
    sequence: {
      lifelines: [ACCT, CUST, WEB, DB],
      messages: [
        { from: "acct", to: "web", kind: "call", text: "viewProjectDocument(projectId)" },
        { from: "web", to: "db", kind: "call", text: "readProjectDocument()" },
        { from: "db", to: "web", kind: "return", text: "Project Document" },
        { from: "acct", to: "web", kind: "call", text: "encodeInvoice(lineItems)" },
        { from: "acct", to: "web", kind: "call", text: "setPaymentPlan(schedule)" },
        { from: "acct", to: "web", kind: "call", text: "issueInvoice()" },
        { from: "web", to: "db", kind: "call", text: "saveInvoice()" },
        { from: "web", to: "cust", kind: "call", text: "notifyCustomerOfInvoice()" },
        { from: "cust", to: "web", kind: "call", text: "viewIssuedInvoice()" },
        { from: "web", to: "cust", kind: "return", text: "Issued Invoice" },
        { from: "cust", to: "web", kind: "call", text: "sendPayment(method, amount)" },
        { from: "acct", to: "web", kind: "call", text: "viewPaymentList()" },
        { from: "web", to: "db", kind: "call", text: "readPayments()" },
        { from: "db", to: "web", kind: "return", text: "Payment List" },
        { from: "acct", to: "web", kind: "call", text: "encodeOnlinePayment(reference)" },
        { from: "acct", to: "web", kind: "call", text: "encodeCashPayment(amount, orNumber)" },
        { from: "web", to: "db", kind: "call", text: "generateReceipt()" },
        { from: "web", to: "db", kind: "call", text: "markInvoiceAsPaid()" },
        { from: "web", to: "db", kind: "call", text: "updateRemainingBalance()" },
        { from: "web", to: "acct", kind: "return", text: "Balance Outstanding" },
      ],
      fragments: [
        { kind: "opt", guard: "paid by instalments", from: 5, to: 5 },
        { kind: "alt", guard: "payment received", from: 15, to: 20, elses: [{ from: 20, guard: "nothing received yet" }] },
        { kind: "alt", guard: "paid online", from: 15, to: 16, elses: [{ from: 16, guard: "paid in cash" }] },
        { kind: "opt", guard: "fully settled", from: 18, to: 18 },
      ],
    },
  },

  /* ── MP-13 ───────────────────────────────────────────────────────── */
  {
    num: "MP-13",
    name: "Generate Report",
    covers: ["15.0"],
    what: "Turning the ledger into a sales report for a chosen period.",
    why: "Kept apart from invoicing on purpose. A report is not the next step after an invoice — it is a different job, done at a different time, over every invoice at once. Combining them would only be to cut the diagram count.",
    activity: {
      nodes: [
        st("s", 0, 0),
        a("period", 1, 0, "Select Report Period", "Accountant"),
        d("any", 2, 0),
        a("compile", 3, 0, "Compile Data", "System"),
        a("none", 3, 1, "Show No Records for Period", "System"),
        a("gen", 4, 0, "Generate Sales Report", "System"),
        a("print", 5, 0, "Print Sales Report", "Accountant"),
        mg("m", 6, 0),
        en("e", 7, 0),
      ],
      edges: [
        e("s", "period"), e("period", "any"),
        e("any", "compile", "records found"),
        e("any", "none", "no records in period"),
        e("compile", "gen"), e("gen", "print"), e("print", "m"),
        e("none", "m"), e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [ACCT, WEB, DB],
      messages: [
        { from: "acct", to: "web", kind: "call", text: "selectReportPeriod(from, to)" },
        { from: "web", to: "db", kind: "call", text: "readSalesRecords(from, to)" },
        { from: "db", to: "web", kind: "return", text: "Sales Records" },
        { from: "web", to: "web", kind: "self", text: "compileData()" },
        { from: "web", to: "web", kind: "self", text: "generateSalesReport()" },
        { from: "web", to: "acct", kind: "return", text: "Sales Report" },
        { from: "acct", to: "web", kind: "call", text: "printSalesReport()" },
        { from: "web", to: "acct", kind: "return", text: "No Records for Period" },
      ],
      fragments: [
        { kind: "alt", guard: "records found", from: 4, to: 8, elses: [{ from: 8, guard: "no records in period" }] },
      ],
    },
  },
];

/* ─── Sequence sheets ────────────────────────────────────────────────── */

/**
 * One sequence diagram per major process, numbered to match: MP-01 to
 * MP-13, thirteen sheets, no gaps. A major process can still be drawn on
 * another's sheet by setting `sequenceOn` — Manage User Account was, on
 * the sign-in's, until the missing sheet 9 was the first thing anyone
 * noticed about the set.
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
            elses: f.elses?.map((x) => ({ ...x, from: x.from + shift })),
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
