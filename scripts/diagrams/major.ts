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
 * the customer asks the assistant and the consultant answers, the customer
 * books and the consultant decides, the customer enrols and then pays.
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
 * in truth the consultant runs the engagement, the accountant receives the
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
/**
 * Whoever is signing in — a customer, the consultant or the accountant.
 * Every role is written out under USER on the sheet (the panel, 8
 * December 2026; laid out as the team's sample, 9 December).
 */
const USER: SLifeline = { id: "user", name: "USER\n(CUSTOMER, CONSULTANT, ACCOUNTANT)", actor: true };
const ADMIN: SLifeline = { id: "admin", name: "CONSULTANT", actor: true };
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
 * The client's list of 11 October 2026: MP-06 shows the e-certificate and
 * downloads it as a PDF; MP-08 picks three times and one or more topics;
 * MP-09 finds the contact person among the registered users, adds
 * registered users to the roster, and lists the attendees of a held
 * session; MP-11 reads Deactivate / Activate; MP-14 opens from Manage
 * profile.
 *
 * The client's list of 10 October 2026: MP-06 opens a shared course with
 * the code shown at the session (which records the attendee's check-in)
 * and ends at the certificate; MP-08 picks the rejection reason from a
 * list; MP-09 issues a held session's course code, writes up minutes with
 * the AI's recommendations, and gives a session that didn't push through a
 * no-show report drafted by the AI; MP-11 adds accountants only, keeps
 * customers as a list to read, and blocks or unblocks staff from Edit
 * (Deactivate / Activate since 11 October).
 *
 * The client's list of 9 October 2026 redrew two: MP-08 picks a
 * discussion topic (or Others and a description), opens the consultant's day
 * list, disables the other choices once a time is picked, and loops a
 * rejected request back to the calendar with its details saved; MP-09
 * starts from the contract — read, or encoded by hand when it can't be —
 * picks the customer from the registered users, schedules each session,
 * and records why a session didn't push through before rescheduling it.
 *
 * Fourteen since the "major changes" list of 7 October 2026: MP-14 Manage
 * Profile is new; MP-06 Enroll Course and MP-11 Manage User Account are
 * redrawn for what the system does now (courses shared through a
 * project's roster, lessons ticked done; customer and staff lists,
 * deactivating staff, deleted accounts); MP-09 gains the team roster and
 * connected courses, MP-10 granting a course to companies; MP-01 asks the
 * new registration details; MP-02 lands the customer on My profile, refuses
 * a deactivated account and resets the password through the emailed link
 * the site really sends. Names follow the paper — Manage Project Progress,
 * Manage Services Content, Manage Invoice and Payment, Generate Sales
 * Report — and so do the level-1 numbers they cover (model.ts).
 *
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
    what: "A customer without an account making one: filling in the form — first and last name, email, country or region, company (optional), the password twice — having the details checked, and confirming the email address it was made with.",
    why: "Register and Login were one diagram until the team asked for them apart; level 1 has them as 1.0 REGISTER and 2.0 LOG IN.",
    /* Only customers register; the consultant makes staff accounts in Manage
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
        { from: "cust", to: "web", kind: "call", text: "enterRegistrationDetails(name, email, country, company, password)" },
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
    covers: ["2.0"],
    what: "Getting into the system — signing in, being sent to the page the account's role allows (the customer's My profile, the consultant's console, the finance console), being refused when the consultant has blocked or deactivated the account, and getting back in through the emailed reset link after forgetting the password. A customer accepts the Terms and Conditions at every log-in before the site opens (client, 9 November 2026).",
    why: "Its own diagram since the team asked for Register and Login apart: 2.0 LOG IN at level 1.",
    /* "User" is whoever is signing in: a customer, the consultant or the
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
        // Every customer log-in shows the Terms and Conditions first, and
        // the site opens only once they are accepted (client, 9 Nov 2026).
        a("terms", 9, -1, "Show Terms and Conditions", "System"),
        a("accept", 10, -1, "Accept Terms and Conditions", "User"),
        a("cd", 11, -1, "Open My Profile", "System"),
        a("ac", 9, 0, "Open Consultant Console", "System"),
        a("fc", 9, 1, "Open Finance Console", "System"),
        a("fp", 9, 2, "Request Password Reset", "User"),
        mg("m3", 12, 0),
        mg("mcode", 10, 2),
        en("e", 13, 0),
        a("sendc", 11, 2, "Send Reset Link via Email", "System"),
        a("entc", 12, 2, "Open Password Reset Link", "User"),
        a("valc", 13, 2, "Validate Reset Link", "System"),
        d("codeok", 14, 2),
        a("newpw", 15, 2, "Set New Password", "User"),
        a("cerr", 15, 3, "Show Expired Link", "System"),
        a("upw", 16, 2, "Update Password", "System"),
      ],
      /* The loops back up are listed innermost last, so each takes a lane
         of the gutter that keeps it clear of the others. */
      edges: [
        e("s", "open"), e("open", "mreset"), e("mreset", "mretry"), e("mretry", "creds"),
        e("creds", "check"), e("check", "valid"),
        e("valid", "role", "credentials match"),
        e("valid", "err", "wrong, blocked or deactivated"),
        e("role", "which"),
        e("which", "terms", "customer"),
        e("terms", "accept"),
        e("accept", "cd"),
        e("which", "ac", "consultant"),
        e("which", "fc", "accountant"),
        e("cd", "m3"), e("ac", "m3"), e("fc", "m3"), e("m3", "e"),
        e("err", "retry"),
        e("retry", "mretry", "try again"),
        e("retry", "fp", "forgot the password"),
        e("fp", "mcode"), e("mcode", "sendc"), e("sendc", "entc"), e("entc", "valc"),
        e("valc", "codeok"),
        e("codeok", "newpw", "link valid"),
        e("codeok", "cerr", "link expired"),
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
        { from: "user", to: "web", kind: "call", text: "enterLoginCredentials(email, password)" },
        { from: "web", to: "db", kind: "call", text: "validateCredentials(email, password)" },
        { from: "db", to: "web", kind: "return", text: "Validation Result" },
        { from: "web", to: "web", kind: "self", text: "authenticateUserRoles()" },
        { from: "web", to: "user", kind: "return", text: "Terms and Conditions" },
        { from: "user", to: "web", kind: "call", text: "acceptTermsAndConditions()" },
        { from: "web", to: "user", kind: "return", text: "Redirect to My Profile" },
        { from: "web", to: "user", kind: "return", text: "Redirect to Consultant Console" },
        { from: "web", to: "user", kind: "return", text: "Redirect to Finance Console" },
        { from: "web", to: "user", kind: "return", text: "Display Login Failed" },
        { from: "user", to: "web", kind: "call", text: "enterLoginCredentials(email, password)" },
        { from: "user", to: "web", kind: "call", text: "requestPasswordReset()" },
        { from: "web", to: "user", kind: "return", text: "Password Reset Form" },
        { from: "user", to: "web", kind: "call", text: "enterEmail(email)" },
        { from: "web", to: "db", kind: "call", text: "checkEmail(email)" },
        { from: "db", to: "web", kind: "return", text: "Email Check Result" },
        { from: "web", to: "mail", kind: "call", text: "sendPasswordResetLink(email)" },
        { from: "mail", to: "user", kind: "call", text: "Password Reset Link" },
        { from: "user", to: "web", kind: "call", text: "openPasswordResetLink(token)" },
        { from: "web", to: "web", kind: "self", text: "validateResetLink()" },
        { from: "web", to: "user", kind: "return", text: "New Password Form" },
        { from: "user", to: "web", kind: "call", text: "submitNewPassword(newPassword)" },
        { from: "web", to: "db", kind: "call", text: "updateUserRecord()" },
        { from: "db", to: "web", kind: "return", text: "Password Updated" },
        { from: "web", to: "user", kind: "return", text: "Password Reset Confirmation" },
        { from: "user", to: "web", kind: "call", text: "enterLoginCredentials(email, password)" },
        { from: "web", to: "user", kind: "return", text: "Display Expired Link" },
      ],
      fragments: [
        // Laid out as the team's sample (9 December 2026): the result of the
        // check, then retry or reset, then the reset itself with its own
        // valid / expired branches. The emailed link stands where the
        // sample has an OTP, because that is how the system resets.
        { kind: "alt", guard: "login successful", from: 4, to: 12, elses: [{ from: 10, guard: "login failed: wrong, blocked or deactivated" }] },
        {
          kind: "alt",
          guard: "customer",
          from: 5,
          to: 9,
          elses: [
            { from: 8, guard: "consultant" },
            { from: 9, guard: "accountant" },
          ],
        },
        { kind: "alt", guard: "retry", from: 11, to: 12, elses: [{ from: 12, guard: "reset password" }] },
        { kind: "opt", guard: "reset password", from: 13, to: 27 },
        { kind: "alt", guard: "link valid", from: 21, to: 27, elses: [{ from: 27, guard: "link expired" }] },
      ],
    },
  },

  /* ── MP-03 ───────────────────────────────────────────────────────── */
  {
    num: "MP-03",
    name: "View Services Content",
    covers: ["3.0", "4.0"],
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
    covers: ["5.0", "13.0"],
    what: "Asking the AI assistant a question, and the consultant answering it when the assistant cannot: the inquiry list, the inquiry with its chat conversation, marking it read, and the reply by email.",
    why: "One continuous workflow with a handover in the middle. The inquiry the consultant opens is the same thread the customer started with the assistant, transcript and all — drawn apart, the transcript would arrive from nowhere.",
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
        a("send", 8, 0, "Send Inquiry to Consultant", "Customer"),
        a("record", 9, 0, "Record Inquiry Details", "System"),
        a("list", 10, 0, "View Inquiry List", "Consultant"),
        a("view", 11, 0, "View Inquiry", "Consultant"),
        a("mark", 12, 0, "Mark Inquiry as Read", "Consultant"),
        a("resp", 13, 0, "Send Inquiry Response", "Consultant"),
        a("email", 14, 0, "Send Email Response", "Email Service"),
        en("e", 15, 0),
      ],
      edges: [
        e("s", "ask"), e("ask", "read"), e("read", "search"), e("search", "found"),
        e("found", "rec", "answer found in content"),
        e("found", "mesc", "cannot fully answer"),
        e("rec", "helped"),
        e("helped", "eok", "question answered"),
        e("helped", "mesc", "still needs help"),
        e("mesc", "form"), e("form", "send"), e("send", "record"), e("record", "list"),
        e("list", "view"), e("view", "mark"), e("mark", "resp"), e("resp", "email"), e("email", "e"),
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
        { from: "cust", to: "web", kind: "call", text: "sendInquiryToConsultant()" },
        { from: "web", to: "db", kind: "call", text: "recordInquiryDetails()" },
        { from: "web", to: "cust", kind: "return", text: "Confirmation Message" },
        { from: "admin", to: "web", kind: "call", text: "viewInquiryList()" },
        { from: "web", to: "db", kind: "call", text: "readInquiries()" },
        { from: "db", to: "web", kind: "return", text: "Inquiries" },
        { from: "web", to: "admin", kind: "return", text: "Inquiry List, Escalated Ones Tagged" },
        { from: "admin", to: "web", kind: "call", text: "viewInquiry(inquiryId)" },
        { from: "web", to: "db", kind: "call", text: "readInquiryDetails(inquiryId)" },
        { from: "db", to: "web", kind: "return", text: "Inquiry Details and Chat Conversation" },
        { from: "web", to: "admin", kind: "return", text: "Inquiry Details" },
        { from: "admin", to: "web", kind: "call", text: "markInquiryAsRead(inquiryId)" },
        { from: "web", to: "admin", kind: "return", text: "Inquiry Marked as Read" },
        { from: "admin", to: "web", kind: "call", text: "sendInquiryResponse(inquiryId)" },
        { from: "web", to: "admin", kind: "return", text: "Email Addressed to Customer" },
        { from: "admin", to: "mail", kind: "call", text: "sendEmailResponse(reply)" },
        { from: "mail", to: "cust", kind: "call", text: "Inquiry Response" },
      ],
      fragments: [
        { kind: "opt", guard: "answer found in content", from: 4, to: 5 },
        { kind: "opt", guard: "cannot fully answer, or still needs help", from: 6, to: 23 },
      ],
    },
  },

  /* ── MP-05 ───────────────────────────────────────────────────────── */
  {
    num: "MP-05",
    name: "Register Event",
    covers: ["6.0"],
    shares: ["12.0"],
    what: "Taking a seat at a free webinar, and receiving the meeting link the consultant sends to the registrants.",
    why: "The consultant's send is the second half of the customer's registration: the registrant list is what decides who the link goes to. Managing the event itself belongs to Manage Services Content (MP-10); only the two steps that finish a registration are drawn here.",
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
        a("vreg", 8, 0, "View Event Registration", "Consultant"),
        a("link", 9, 0, "Send Meeting Link by email", "Consultant"),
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
    covers: ["7.0"],
    what: "Taking a course the customer's company's project shares with them, from the Learning Hub in My profile — an asynchronous course opens at once and is taken at the customer's own pace; a synchronous one opens with the code the consultant gives out at that day's session, which is also the attendance — ticking each lesson done, which is the progress the consultant reads in the project's team roster, and the e-certificate once it is finished.",
    why: "Redrawn for the client's reviews of 3 and 4 October 2026. Courses are no longer bought, so there is no payment in it: a course opens for the people on an active project's roster when the course is connected to that project.",
    /* Only shared courses are listed. A course opens with the code shown
       at a session (client, 10 October 2026): a wrong code is shown and
       asked for again; a right one records the attendee's check-in. Then
       the lessons, ticked one at a time, and the certificate at the end. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("open", 1, 0, "Open Learning Hub", "Customer"),
        a("list", 2, 0, "Display Shared Courses", "System"),
        d("any", 3, 0),
        a("none", 4, -1, "Show No Shared Courses", "System"),
        a("sel", 4, 0, "Select Course", "Customer"),
        d("locked", 5, 0),
        mg("mcode", 6, 1),
        a("code", 7, 1, "Enter Session Code", "Customer"),
        a("verify", 8, 1, "Verify Session Code", "System"),
        d("valid", 9, 1),
        a("bad", 10, 2, "Show Invalid Code", "System"),
        a("checkin", 10, 1, "Record Session Attendance", "System"),
        mg("mopen", 11, 0),
        a("start", 12, 0, "Start Course", "Customer"),
        a("save", 13, 0, "Save Enrollee Details", "System"),
        mg("mles", 14, 0),
        a("take", 15, 0, "Take Lesson", "Customer"),
        a("mark", 16, 0, "Mark Lesson Done", "Customer"),
        a("prog", 17, 0, "Update Course Progress", "System"),
        d("more", 18, 0),
        a("cert", 19, 0, "View E-Certificate", "Customer"),
        d("dl", 20, 0),
        a("pdf", 21, 1, "Download E-Certificate", "Customer"),
        mg("m", 22, 0),
        en("e", 23, 0),
      ],
      edges: [
        e("s", "open"), e("open", "list"), e("list", "any"),
        e("any", "sel", "courses shared"),
        e("any", "none", "no courses shared"),
        e("none", "m"),
        e("sel", "locked"),
        e("locked", "mopen", "asynchronous course"),
        e("locked", "mcode", "synchronous course"),
        e("mcode", "code"), e("code", "verify"), e("verify", "valid"),
        e("valid", "checkin", "code valid"),
        e("valid", "bad", "code invalid"),
        e("bad", "mcode"),
        e("checkin", "mopen"),
        e("mopen", "start"), e("start", "save"), e("save", "mles"), e("mles", "take"),
        e("take", "mark"), e("mark", "prog"), e("prog", "more"),
        e("more", "cert", "all lessons done"),
        e("more", "mles", "lessons remaining"),
        e("cert", "dl"),
        e("dl", "pdf", "download"),
        e("dl", "m", "view only"),
        e("pdf", "m"),
        e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, WEB, DB],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "openLearningHub()" },
        { from: "web", to: "db", kind: "call", text: "readSharedCourses(email)" },
        { from: "db", to: "web", kind: "return", text: "Shared Courses" },
        { from: "web", to: "cust", kind: "return", text: "Learning Hub" },
        { from: "cust", to: "web", kind: "call", text: "selectCourse(courseId)" },
        { from: "cust", to: "web", kind: "call", text: "enterSessionCode(code)" },
        { from: "web", to: "db", kind: "call", text: "readHeldSessionCodes()" },
        { from: "db", to: "web", kind: "return", text: "Session Codes" },
        { from: "web", to: "web", kind: "self", text: "verifySessionCode()" },
        { from: "web", to: "cust", kind: "return", text: "Invalid Code" },
        { from: "web", to: "db", kind: "call", text: "recordSessionAttendance(email)" },
        { from: "cust", to: "web", kind: "call", text: "startCourse()" },
        { from: "web", to: "db", kind: "call", text: "saveEnrolleeDetails()" },
        { from: "cust", to: "web", kind: "call", text: "markLessonDone(lesson)" },
        { from: "web", to: "db", kind: "call", text: "saveLessonProgress(lesson)" },
        { from: "web", to: "web", kind: "self", text: "updateCourseProgress()" },
        { from: "web", to: "cust", kind: "return", text: "Course Progress" },
        { from: "cust", to: "web", kind: "call", text: "viewECertificate(courseId)" },
        { from: "web", to: "cust", kind: "return", text: "E-Certificate" },
        { from: "cust", to: "web", kind: "call", text: "downloadECertificatePdf(courseId)" },
        { from: "web", to: "web", kind: "self", text: "generateCertificatePdf()" },
        { from: "web", to: "cust", kind: "return", text: "E-Certificate PDF" },
        { from: "web", to: "cust", kind: "return", text: "No Shared Courses" },
      ],
      fragments: [
        { kind: "alt", guard: "courses shared", from: 4, to: 23, elses: [{ from: 23, guard: "no courses shared" }] },
        { kind: "opt", guard: "synchronous course", from: 6, to: 11 },
        { kind: "loop", guard: "while the code is invalid", from: 6, to: 10 },
        { kind: "opt", guard: "code invalid", from: 10, to: 10 },
        { kind: "loop", guard: "while lessons remain", from: 14, to: 17 },
        { kind: "opt", guard: "all lessons done", from: 18, to: 22 },
        { kind: "opt", guard: "download", from: 20, to: 22 },
      ],
    },
  },

  /* ── MP-07 ───────────────────────────────────────────────────────── */
  {
    num: "MP-07",
    name: "Send Invoice Payment",
    covers: ["8.0"],
    what: "Opening an invoice issued on the customer's project and, if the customer wants to, paying it online — the whole of it or the next instalment — by GCash or Maya, and getting a receipt for it.",
    why: "Its own diagram at the team's request, and purely the invoice since the team's paper of 13 October 2026: it was Send Payment, with enrollment and the invoice together. The customer reaches it from My profile → Project and Billing, and the accountant follows it in the payment list (MP-12). Courses take no payment.",
    /* The gateway confirms the payment to the customer, with a reference
       number the customer then submits: the system never talks to GCash or
       Maya — the paper's Enroll Course sequence, and the code. One loop,
       for a reference number that is missing or too short to trace. Step
       names are the paper's (Submit Reference Number, Validate Reference
       Number, Record Customer Payment). The issued invoice offers the two
       ways to pay, GCash or Maya, as the system does (team, 13 October
       2026). */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("list", 1, 0, "View Issued Invoices", "Customer"),
        a("item", 2, 0, "Select Issued Invoice", "Customer"),
        a("amt", 3, 0, "Display Invoice Details and Balance", "System"),
        d("paynow", 4, 0),
        en("eview", 5, -2),
        a("method", 5, 0, "Choose Payment Method", "Customer"),
        d("wallet", 6, 0),
        a("gcash", 7, -1, "Pay via GCash", "Customer"),
        a("maya", 7, 1, "Pay via Maya", "Customer"),
        mg("mpay", 8, 0),
        a("conf", 9, 0, "Confirm Payment", "Payment Gateway"),
        mg("mref", 10, 0),
        a("ref", 11, 0, "Submit Reference Number", "Customer"),
        a("vref", 12, 0, "Validate Reference Number", "System"),
        d("refok", 13, 0),
        a("rec", 14, 0, "Record Customer Payment", "System"),
        a("rerr", 14, 1, "Show Payment Error", "System"),
        a("rcpt", 15, 0, "Generate Receipt", "System"),
        a("pconf", 16, 0, "Send Payment Confirmation", "System"),
        en("e", 17, 0),
      ],
      edges: [
        e("s", "list"), e("list", "item"), e("item", "amt"), e("amt", "paynow"),
        e("paynow", "method", "pay online"),
        e("paynow", "eview", "view only"),
        e("method", "wallet"),
        e("wallet", "gcash", "GCash"),
        e("wallet", "maya", "Maya"),
        e("gcash", "mpay"), e("maya", "mpay"),
        e("mpay", "conf"), e("conf", "mref"), e("mref", "ref"), e("ref", "vref"), e("vref", "refok"),
        e("refok", "rec", "reference number valid"),
        e("refok", "rerr", "missing or too short"),
        e("rerr", "mref"),
        e("rec", "rcpt"), e("rcpt", "pconf"), e("pconf", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, WEB, DB, PAY],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "selectIssuedInvoice(invoiceId)" },
        { from: "web", to: "db", kind: "call", text: "readInvoiceBalance(invoiceId)" },
        { from: "db", to: "web", kind: "return", text: "Invoice Balance" },
        { from: "web", to: "cust", kind: "return", text: "Invoice Details, Pay by GCash or Maya" },
        { from: "cust", to: "web", kind: "call", text: "choosePaymentMethod(method)" },
        { from: "cust", to: "pay", kind: "call", text: "payViaGCash(amount)" },
        { from: "pay", to: "cust", kind: "return", text: "GCash Reference Number" },
        { from: "cust", to: "pay", kind: "call", text: "payViaMaya(amount)" },
        { from: "pay", to: "cust", kind: "return", text: "Maya Reference Number" },
        { from: "cust", to: "web", kind: "call", text: "submitReferenceNumber(reference)" },
        { from: "web", to: "web", kind: "self", text: "validateReferenceNumber()" },
        { from: "web", to: "cust", kind: "return", text: "Payment Error" },
        { from: "web", to: "db", kind: "call", text: "recordCustomerPayment()" },
        { from: "web", to: "db", kind: "call", text: "generateReceipt()" },
        { from: "web", to: "cust", kind: "return", text: "Payment Confirmation" },
      ],
      fragments: [
        { kind: "opt", guard: "pay online", from: 5, to: 15 },
        { kind: "alt", guard: "GCash", from: 6, to: 9, elses: [{ from: 8, guard: "Maya" }] },
        { kind: "loop", guard: "while the reference number is missing or too short", from: 10, to: 12 },
        { kind: "opt", guard: "missing or too short", from: 12, to: 12 },
      ],
    },
  },

  /* ── MP-08 ───────────────────────────────────────────────────────── */
  {
    num: "MP-08",
    name: "Book an Appointment",
    covers: ["9.0"],
    what: "Asking for a 30-minute online meeting with Coach Tina — a date, three preferred times and what it's about — then following the request in My Profile: the meeting link once approved, or booking again with the saved details once rejected.",
    why: "The customer's half of booking. The consultant's half — deciding on the request and blocking times — is MP-15 Manage Appointment since the team's list of 15 October 2026; the two meet at the pending request. The topic list and booking again after a rejection came with the client's list of 9 October 2026, and exactly three times with the list of 11 October.",
    /* The customer picks a topic from the list, or Others and says what.
       The decision itself is MP-15's; the customer sees it in My Profile
       (the system does not email it). A rejected request loops back to
       the calendar with its details saved; one still pending ends here
       until the consultant decides. */
    activity: {
      nodes: [
        st("s", 0, 0),
        mg("mstart", 1, 0),
        a("check", 2, 0, "Check Availability", "Customer"),
        d("slot", 3, 0),
        a("sel", 4, 0, "Select Date and Three Times", "Customer"),
        a("none", 4, 1, "Show No Available Slot", "System"),
        a("topic", 5, 0, "Select Discussion Topics", "Customer"),
        en("e2", 5, 1),
        d("other", 6, 0),
        a("desc", 7, -1, "Describe Reason for Booking", "Customer"),
        mg("mtopic", 8, 0),
        a("sub", 9, 0, "Submit Booking Request", "Customer"),
        a("save", 10, 0, "Save Booking Request as Pending", "System"),
        a("status", 11, 0, "View Appointment Status", "Customer"),
        d("again", 12, 0),
        a("link", 13, -1, "View Meeting Link", "Customer"),
        a("rebook", 13, 1, "Book Again with Saved Details", "Customer"),
        mg("mfin", 14, 0),
        en("e", 15, 0),
      ],
      edges: [
        e("s", "mstart"), e("mstart", "check"), e("check", "slot"),
        e("slot", "sel", "slot available"),
        e("slot", "none", "no slot available"),
        e("none", "e2"),
        e("sel", "topic"), e("topic", "other"),
        e("other", "mtopic", "topics on the list"),
        e("other", "desc", "Others"),
        e("desc", "mtopic"),
        e("mtopic", "sub"), e("sub", "save"), e("save", "status"), e("status", "again"),
        e("again", "link", "approved"),
        e("again", "mfin", "still pending"),
        e("again", "rebook", "rejected"),
        e("link", "mfin"),
        e("rebook", "mstart"),
        e("mfin", "e"),
      ],
    },
    sequence: {
      lifelines: [CUST, ADMIN, WEB, DB],
      messages: [
        { from: "cust", to: "web", kind: "call", text: "checkAvailability(month)" },
        { from: "web", to: "db", kind: "call", text: "readBookedAndBlockedTimes()" },
        { from: "db", to: "web", kind: "return", text: "Available Slots" },
        { from: "cust", to: "web", kind: "call", text: "selectDateAndThreeTimes(date, times)" },
        { from: "cust", to: "web", kind: "call", text: "selectDiscussionTopics(topics)" },
        { from: "cust", to: "web", kind: "call", text: "describeReasonForBooking(description)" },
        { from: "cust", to: "web", kind: "call", text: "submitBookingRequest(date, times, topics, description)" },
        { from: "web", to: "db", kind: "call", text: "saveBookingRequestAsPending()" },
        { from: "web", to: "cust", kind: "return", text: "Booking Request Pending" },
        { from: "web", to: "admin", kind: "call", text: "notifyPendingBookingRequest()" },
        { from: "cust", to: "web", kind: "call", text: "viewAppointmentStatus()" },
        { from: "web", to: "db", kind: "call", text: "readAppointmentStatus()" },
        { from: "db", to: "web", kind: "return", text: "Appointment Status" },
        { from: "web", to: "cust", kind: "return", text: "Approved Time and Meeting Link" },
        { from: "web", to: "cust", kind: "return", text: "Rejection Reason" },
        { from: "cust", to: "web", kind: "call", text: "bookAgainWithSavedDetails(bookingId)" },
        { from: "web", to: "db", kind: "call", text: "readSavedBookingDetails(bookingId)" },
        { from: "web", to: "cust", kind: "return", text: "Calendar with Saved Details" },
        { from: "web", to: "cust", kind: "return", text: "No Available Slot" },
      ],
      fragments: [
        { kind: "loop", guard: "while the request is rejected", from: 1, to: 19 },
        { kind: "alt", guard: "slot available", from: 4, to: 19, elses: [{ from: 19, guard: "no slot available" }] },
        { kind: "opt", guard: "Others", from: 6, to: 6 },
        { kind: "alt", guard: "approved", from: 14, to: 18, elses: [{ from: 15, guard: "rejected" }] },
        { kind: "opt", guard: "books again", from: 16, to: 18 },
      ],
    },
  },

  /* ── MP-09 ───────────────────────────────────────────────────────── */
  {
    num: "MP-09",
    name: "Manage Project Progress",
    covers: ["10.0"],
    what: "Running an engagement end to end: the consultant opens it from the signed contract and a registered customer, keeps the team roster and connects courses to it, sets each session's schedule, records whether it was held — or why it didn't push through and its new date — shares what comes out of it, reads how far the team is through the courses, and the customer reads the progress and the documents.",
    why: "Both roles are in this one diagram because View Project Lead was merged into it: the customer's two steps at the end are 10.15 and 10.16 on the level-2 sheet. The roster, the connected courses and the team's course progress came with the client's reviews of 3 and 4 October 2026; the contract coming first, the customer picked from the registered users, the session schedule and the reasons a session didn't push through with the list of 9 October; the course code, the AI's recommendations and the no-show report with the list of 10 October.",
    /* The contract comes first and is read; what it can't tell, the consultant
       encodes. Each session is scheduled, then marked. Held: the progress
       is updated and the session's course code issued, then the document
       is shared and the minutes written up — the AI adding a summary and
       recommendations. Didn't push through: rescheduled, and a no-show
       report written from the ticked reasons, drafted by the AI. Both come
       together before "sessions remaining?". */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("attach", 1, 0, "Attach Project Contract", "Consultant"),
        a("readc", 2, 0, "Read Contract Details", "System"),
        d("dread", 3, 0),
        a("encode", 4, 1, "Encode Project Details", "Consultant"),
        mg("mread", 5, 0),
        a("selcust", 6, 0, "Search Contact Person in Registered Users", "Consultant"),
        a("add", 7, 0, "Add New Project", "Consultant"),
        a("roster", 8, 0, "Add Registered Employees to Team Roster", "Consultant"),
        a("connect", 9, 0, "Connect Course to Project", "Consultant"),
        a("plan", 10, 0, "Set Meeting Plan", "Consultant"),
        mg("mnext", 11, 0),
        a("setsch", 12, 0, "Set Session Schedule", "Consultant"),
        a("attend", 13, 0, "Record Meeting Attendance", "Consultant"),
        d("present", 14, 0),
        a("prog", 15, 0, "Update Project Progress", "System"),
        a("resched", 15, -2, "Reschedule Session", "Consultant"),
        a("setc", 16, 0, "Set Synchronous Course for Session", "Consultant"),
        a("reasons", 16, -2, "Select No-Show Reasons", "Consultant"),
        a("code", 17, 0, "Issue Course Code", "System"),
        a("draft", 17, -2, "Draft No-Show Report", "AI Service"),
        a("att", 18, 0, "View Session Attendees", "Consultant"),
        a("sharer", 18, -2, "Share No-Show Report", "Consultant"),
        fk("both", 19, 0),
        a("share", 20, -1, "Share Project Document", "Consultant"),
        a("minutes", 20, 1, "Record Session Minutes", "Consultant"),
        d("useai", 21, 1),
        a("sum", 22, 2, "Summarize Minutes with Recommendations", "AI Service"),
        mg("m1", 23, 1),
        jn("done", 24, 0),
        mg("mout", 25, 0),
        d("more", 26, 0),
        a("team", 27, 0, "View Team Course Progress", "Consultant"),
        a("vlist", 28, 0, "View Project List", "Customer"),
        a("vdoc", 29, 0, "View Project Document", "Customer"),
        en("e", 30, 0),
      ],
      edges: [
        e("s", "attach"), e("attach", "readc"), e("readc", "dread"),
        e("dread", "mread", "details read"),
        e("dread", "encode", "details unreadable"),
        e("encode", "mread"),
        e("mread", "selcust"), e("selcust", "add"), e("add", "roster"), e("roster", "connect"),
        e("connect", "plan"), e("plan", "mnext"),
        e("mnext", "setsch"), e("setsch", "attend"), e("attend", "present"),
        e("present", "prog", "held"),
        e("present", "resched", "didn't push through"),
        e("resched", "reasons"), e("reasons", "draft"), e("draft", "sharer"),
        e("sharer", "mout"),
        e("prog", "setc"), e("setc", "code"), e("code", "att"), e("att", "both"),
        e("both", "share"), e("both", "minutes"),
        e("minutes", "useai"),
        e("useai", "sum", "use AI summarizer"),
        e("useai", "m1", "keep minutes as written"),
        e("sum", "m1"),
        e("share", "done"), e("m1", "done"),
        e("done", "mout"),
        e("mout", "more"),
        e("more", "team", "sessions completed"),
        e("team", "vlist"),
        e("more", "mnext", "sessions remaining"),
        e("vlist", "vdoc"), e("vdoc", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, CUST, WEB, DB, AI],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "attachProjectContract(file)" },
        { from: "web", to: "web", kind: "self", text: "readContractDetails()" },
        { from: "admin", to: "web", kind: "call", text: "encodeProjectDetails(details)" },
        { from: "web", to: "db", kind: "call", text: "readRegisteredUsers()" },
        { from: "db", to: "web", kind: "return", text: "Registered Users" },
        { from: "admin", to: "web", kind: "call", text: "searchContactPersonInRegisteredUsers(name)" },
        { from: "admin", to: "web", kind: "call", text: "addNewProject(details)" },
        { from: "web", to: "db", kind: "call", text: "saveProjectAndContract()" },
        { from: "admin", to: "web", kind: "call", text: "addRegisteredEmployeesToTeamRoster(users)" },
        { from: "admin", to: "web", kind: "call", text: "connectCourseToProject(courseIds)" },
        { from: "web", to: "db", kind: "call", text: "saveRosterAndConnectedCourses()" },
        { from: "admin", to: "web", kind: "call", text: "setMeetingPlan(sessionCount)" },
        { from: "web", to: "db", kind: "call", text: "saveMeetingPlan()" },
        { from: "admin", to: "web", kind: "call", text: "setSessionSchedule(sessionId, date, time)" },
        { from: "web", to: "db", kind: "call", text: "saveSessionSchedule()" },
        { from: "admin", to: "web", kind: "call", text: "recordMeetingAttendance(attendance)" },
        { from: "web", to: "db", kind: "call", text: "updateProjectProgress()" },
        { from: "admin", to: "web", kind: "call", text: "setSynchronousCourseForSession(courseId)" },
        { from: "web", to: "db", kind: "call", text: "issueCourseCode()" },
        { from: "admin", to: "web", kind: "call", text: "viewSessionAttendees(sessionId)" },
        { from: "web", to: "db", kind: "call", text: "readSessionCheckIns(sessionId)" },
        { from: "db", to: "web", kind: "return", text: "Session Attendees" },
        { from: "admin", to: "web", kind: "call", text: "shareProjectDocument(file)" },
        { from: "admin", to: "web", kind: "call", text: "recordSessionMinutes(notes)" },
        { from: "web", to: "ai", kind: "call", text: "summarizeMinutesWithRecommendations(notes)" },
        { from: "ai", to: "web", kind: "return", text: "Summary and Recommendations" },
        { from: "web", to: "db", kind: "call", text: "saveDocumentAndMinutes()" },
        { from: "admin", to: "web", kind: "call", text: "rescheduleSession(newDate)" },
        { from: "admin", to: "web", kind: "call", text: "selectNoShowReasons(reasons)" },
        { from: "web", to: "ai", kind: "call", text: "draftNoShowReport(reasons, session)" },
        { from: "ai", to: "web", kind: "return", text: "No-Show Report" },
        { from: "admin", to: "web", kind: "call", text: "shareNoShowReport(report)" },
        { from: "web", to: "db", kind: "call", text: "saveRescheduleAndReport()" },
        { from: "admin", to: "web", kind: "call", text: "viewTeamCourseProgress()" },
        { from: "web", to: "db", kind: "call", text: "readRosterProgress()" },
        { from: "db", to: "web", kind: "return", text: "Team Course Progress" },
        { from: "cust", to: "web", kind: "call", text: "viewProjectList()" },
        { from: "web", to: "db", kind: "call", text: "readProjectList()" },
        { from: "db", to: "web", kind: "return", text: "Project List" },
        { from: "cust", to: "web", kind: "call", text: "viewProjectDocument(projectId)" },
        { from: "web", to: "cust", kind: "return", text: "Project Document" },
      ],
      fragments: [
        { kind: "opt", guard: "details unreadable", from: 3, to: 3 },
        { kind: "loop", guard: "while sessions remain", from: 14, to: 33 },
        { kind: "alt", guard: "held", from: 17, to: 33, elses: [{ from: 28, guard: "didn't push through" }] },
        { kind: "opt", guard: "use AI summarizer", from: 25, to: 26 },
      ],
    },
  },

  /* ── MP-10 ───────────────────────────────────────────────────────── */
  {
    num: "MP-10",
    name: "Manage Services Content",
    covers: ["12.0"],
    what: "Publishing what the public site shows — a course set as asynchronous or synchronous before it is posted — reading back who responded to it, and sharing a course with the companies whose teams may take it.",
    /* The three response lists are looked at side by side, so they are a
       fork; newsletter posts, events and courses are composed the same
       way, so they share one branch. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("manage", 1, 0, "Manage Content", "Consultant"),
        d("what", 2, 0),
        a("grant", 3, -3, "Grant Course Access to Companies", "Consultant"),
        fk("look", 3, 0),
        a("compose", 3, 3, "Compose Newsletter, Event, or Course", "Consultant"),
        a("sync", 4, -3, "Save Connected Courses", "System"),
        a("venr", 4, -1, "View Course Enrollee", "Consultant"),
        a("vsub", 4, 0, "View Subscriber and Feedback", "Consultant"),
        a("vreg", 4, 1, "View Event Registrant", "Consultant"),
        d("kind", 4, 3),
        jn("seen", 5, 0),
        a("deliv", 5, 4, "Set Course as Asynchronous or Synchronous", "Consultant"),
        mg("mkind", 6, 3),
        d("dpub", 7, 3),
        a("publish", 8, 3, "Publish to the public site", "System"),
        a("draft", 8, 4, "Save as Draft", "System"),
        a("tag", 9, 3, "Mark as New for one week", "System"),
        mg("mp", 10, 3),
        a("edit", 11, 3, "Edit or Delete Event", "Consultant"),
        mg("mend", 12, 0),
        en("e", 13, 0),
      ],
      edges: [
        e("s", "manage"), e("manage", "what"),
        e("what", "look", "review the responses"),
        e("what", "compose", "publish or change content"),
        e("what", "grant", "share a course"),
        e("grant", "sync"), e("sync", "mend"),
        e("look", "venr"), e("look", "vsub"), e("look", "vreg"),
        e("venr", "seen"), e("vsub", "seen"), e("vreg", "seen"),
        e("seen", "mend"),
        e("compose", "kind"),
        e("kind", "deliv", "course"),
        e("kind", "mkind", "newsletter or event"),
        e("deliv", "mkind"), e("mkind", "dpub"),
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
        { from: "admin", to: "web", kind: "call", text: "setCourseAsAsynchronousOrSynchronous(delivery)" },
        { from: "web", to: "db", kind: "call", text: "publishToPublicSite()" },
        { from: "web", to: "web", kind: "self", text: "markAsNewForOneWeek()" },
        { from: "web", to: "db", kind: "call", text: "saveAsDraft()" },
        { from: "admin", to: "web", kind: "call", text: "editOrDeleteEvent(eventId)" },
        { from: "web", to: "db", kind: "call", text: "saveEventChanges()" },
        { from: "admin", to: "web", kind: "call", text: "grantCourseAccessToCompanies(courseId, companies)" },
        { from: "web", to: "db", kind: "call", text: "readActiveProjects()" },
        { from: "db", to: "web", kind: "return", text: "Active Projects" },
        { from: "web", to: "db", kind: "call", text: "saveConnectedCourses()" },
      ],
      fragments: [
        {
          kind: "alt",
          guard: "review the responses",
          from: 2,
          to: 17,
          elses: [
            { from: 7, guard: "publish or change content" },
            { from: 14, guard: "share a course" },
          ],
        },
        { kind: "opt", guard: "course", from: 8, to: 8 },
        { kind: "alt", guard: "publish now", from: 9, to: 11, elses: [{ from: 11, guard: "keep as draft" }] },
      ],
    },
  },

  /* ── MP-11 ───────────────────────────────────────────────────────── */
  {
    num: "MP-11",
    name: "Manage User Account",
    covers: ["11.0"],
    what: "Seeing every account — customers and staff listed apart — adding an accountant and editing a staff account, force-blocking a customer account or unblocking it, deactivating a staff account or activating it, and reading the accounts customers have deleted.",
    why: "The consultant opens it from the profile menu (the client's lists of 7 and 8 October 2026). Add or edit, block or unblock, and deactivate or activate are the three extensions on the team's use case diagram of 13 October 2026: a customer is blocked, a staff account is deactivated, and either can be switched back on. A new account signs in on Login (MP-02) with the temporary password set here, and a blocked or deactivated one is what that sign-in refuses. A customer deletes their own account in Manage Profile (MP-14), which is what puts it on the deleted list and rings the consultant's bell.",
    /* Four ways in from the lists: select a customer account and block or
       unblock it, after a confirmation (the team's paper, 13 October
       2026); select a staff account and edit it — Deactivate or Activate
       sits at the foot of the form; add an accountant; or read the
       deleted accounts. A new account that fails the check ends with the
       error — the form stays open to fix it. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("open", 1, 0, "Open Manage User Accounts", "Consultant"),
        a("list", 2, 0, "Display Customer and Staff Lists", "System"),
        d("what", 3, 0),
        a("vd", 4, -5, "View Deleted Accounts", "Consultant"),
        a("sela", 4, 0, "Select Account", "Consultant"),
        a("enter", 4, 2, "Enter Accountant Details", "Consultant"),
        d("type", 5, 0),
        a("vadd", 5, 2, "Validate Account Details", "System"),
        a("conf", 6, -3, "Confirm Block or Unblock", "Consultant"),
        a("edit", 6, 0, "Edit Account Details", "Consultant"),
        d("okadd", 6, 2),
        d("cst", 7, -3),
        d("act", 7, 0),
        a("create", 7, 2, "Create Accountant Account", "System"),
        a("aerr", 7, 3, "Show Account Error", "System"),
        a("bc", 8, -4, "Block Customer Account", "Consultant"),
        a("uc", 8, -3, "Unblock Customer Account", "Consultant"),
        d("dst", 8, -1),
        a("revc", 9, -4, "Revoke Sign-In Access", "System"),
        a("resc", 9, -3, "Restore Sign-In Access", "System"),
        a("unblock", 9, -2, "Activate Staff Account", "Consultant"),
        a("block", 9, -1, "Deactivate Staff Account", "Consultant"),
        mg("mc", 10, -3),
        a("restore", 10, -2, "Restore Sign-In Access", "System"),
        a("revoke", 10, -1, "Revoke Sign-In Access", "System"),
        mg("mstat", 11, -1),
        mg("m", 12, 0),
        a("save", 13, 0, "Save to User Records", "System"),
        a("shown", 14, 0, "Display Updated Account List", "System"),
        mg("mend", 15, 0),
        en("e", 16, 0),
      ],
      edges: [
        e("s", "open"), e("open", "list"), e("list", "what"),
        e("what", "sela", "select an account"),
        e("what", "enter", "add an account"),
        e("what", "vd", "deleted accounts"),
        e("sela", "type"),
        e("type", "conf", "customer account"),
        e("type", "edit", "staff account"),
        e("conf", "cst"),
        e("cst", "bc", "account active"),
        e("cst", "uc", "account blocked"),
        e("bc", "revc"), e("revc", "mc"),
        e("uc", "resc"), e("resc", "mc"),
        e("mc", "m"),
        e("edit", "act"),
        e("act", "m", "save changes"),
        e("act", "dst", "deactivate or activate"),
        e("dst", "block", "account active"),
        e("dst", "unblock", "account deactivated"),
        e("block", "revoke"), e("revoke", "mstat"),
        e("unblock", "restore"), e("restore", "mstat"),
        e("mstat", "m"),
        e("enter", "vadd"), e("vadd", "okadd"),
        e("okadd", "create", "details valid"),
        e("okadd", "aerr", "email in use or details missing"),
        e("create", "m"),
        e("m", "save"), e("save", "shown"), e("shown", "mend"),
        e("vd", "mend"), e("aerr", "mend"),
        e("mend", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, WEB, DB],
      messages: [
        { from: "admin", to: "web", kind: "call", text: "openManageUserAccounts()" },
        { from: "web", to: "db", kind: "call", text: "readUserAccounts()" },
        { from: "db", to: "web", kind: "return", text: "User Accounts" },
        { from: "web", to: "admin", kind: "return", text: "Customer and Staff Lists" },
        { from: "admin", to: "web", kind: "call", text: "selectCustomerAccount(userId)" },
        { from: "admin", to: "web", kind: "call", text: "blockCustomerAccount(userId)" },
        { from: "web", to: "web", kind: "self", text: "revokeSignInAccess()" },
        { from: "admin", to: "web", kind: "call", text: "unblockCustomerAccount(userId)" },
        { from: "web", to: "web", kind: "self", text: "restoreSignInAccess()" },
        { from: "web", to: "db", kind: "call", text: "saveToUserRecords()" },
        { from: "web", to: "admin", kind: "return", text: "Updated Account List" },
        { from: "admin", to: "web", kind: "call", text: "selectStaffAccount(userId)" },
        { from: "admin", to: "web", kind: "call", text: "editAccountDetails(name, email, company)" },
        { from: "admin", to: "web", kind: "call", text: "deactivateStaffAccount(userId)" },
        { from: "web", to: "web", kind: "self", text: "revokeSignInAccess()" },
        { from: "admin", to: "web", kind: "call", text: "activateStaffAccount(userId)" },
        { from: "web", to: "web", kind: "self", text: "restoreSignInAccess()" },
        { from: "web", to: "db", kind: "call", text: "saveToUserRecords()" },
        { from: "web", to: "admin", kind: "return", text: "Updated Account List" },
        { from: "admin", to: "web", kind: "call", text: "enterAccountantDetails(name, email, country, company, password)" },
        { from: "web", to: "web", kind: "self", text: "validateAccountDetails()" },
        { from: "web", to: "db", kind: "call", text: "createAccountantAccount()" },
        { from: "web", to: "admin", kind: "return", text: "Updated Account List" },
        { from: "web", to: "admin", kind: "return", text: "Account Error" },
        { from: "admin", to: "web", kind: "call", text: "viewDeletedAccounts()" },
        { from: "web", to: "admin", kind: "return", text: "Deleted Account List" },
      ],
      fragments: [
        {
          kind: "alt",
          guard: "select a customer account",
          from: 5,
          to: 26,
          elses: [
            { from: 12, guard: "select a staff account" },
            { from: 20, guard: "add an account" },
            { from: 25, guard: "deleted accounts" },
          ],
        },
        { kind: "alt", guard: "account active", from: 6, to: 9, elses: [{ from: 8, guard: "account blocked" }] },
        {
          kind: "alt",
          guard: "save changes",
          from: 13,
          to: 17,
          elses: [
            { from: 14, guard: "deactivate an active account" },
            { from: 16, guard: "activate a deactivated account" },
          ],
        },
        { kind: "alt", guard: "details valid", from: 22, to: 24, elses: [{ from: 24, guard: "email in use or details missing" }] },
      ],
    },
  },

  /* ── MP-12 ───────────────────────────────────────────────────────── */
  {
    num: "MP-12",
    name: "Manage Invoice and Payment",
    covers: ["15.0"],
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
        a("send", 9, 0, "Send Invoice Payment", "Customer"),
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
        { from: "web", to: "cust", kind: "return", text: "Issued Invoices" },
        { from: "cust", to: "web", kind: "call", text: "sendInvoicePayment(invoiceId)" },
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
    name: "Generate Sales Report",
    covers: ["16.0"],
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

  /* ── MP-14 ───────────────────────────────────────────────────────── */
  {
    num: "MP-14",
    name: "Manage Profile",
    covers: ["17.0"],
    what: "Each person's own account. Every role changes its own password; the customer also sees their profile and its progress — bookings, registered events, learning courses, and the project with its invoices — adds their company, and can delete the account after a confirmation pop-up.",
    why: "New with the client's list of 7 October 2026, and drawn on the team's own diagram since 15 October: their branches as they drew them, with the customer's profile progress (bookings, events, courses, project and billing — the tabs of My Profile) and Add Company added. One diagram for all three roles because it is the same page reached from each role's profile menu; what differs is which branches a role may take, written on the guards.",
    /* "User" is whoever opened it. The customer's profile shows its
       summary and project progress first, then its four tabs, looked at
       side by side — a fork, as the response lists are in MP-10. The
       wrong-password branch ends rather than looping: the form simply
       stays open with the error. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("open", 1, 0, "Open Manage Profile", "User"),
        a("disp", 2, 0, "Display Profile Details", "System"),
        d("what", 3, 0),
        a("myp", 4, -3, "View My Profile and Progress", "Customer"),
        a("cur", 4, 0, "Enter Current and New Password", "User"),
        a("del", 4, 2, "Delete Account", "Customer"),
        a("psum", 5, -3, "Display Profile Summary and Project Progress", "System"),
        a("val", 5, 0, "Validate Current Password", "System"),
        d("sure", 5, 2),
        fk("pf", 6, -3),
        d("ok", 6, 0),
        a("arch", 6, 3, "Archive Account and Sign Out", "System"),
        a("vbk", 7, -5, "View Bookings and Appointment Status", "Customer"),
        a("vev", 7, -4, "View Registered Events", "Customer"),
        a("vcr", 7, -3, "View Learning Courses and Certificates", "Customer"),
        a("vpb", 7, -2, "View Project Progress and Invoices", "Customer"),
        a("upd", 7, 0, "Update Password", "System"),
        a("err", 7, 1, "Show Password Error", "System"),
        a("notify", 7, 3, "Notify Consultant of Deletion", "System"),
        jn("pj", 8, -3),
        mg("mdel", 8, 2),
        d("dco", 9, -3),
        a("comp", 10, -4, "Add Company", "Customer"),
        a("savec", 11, -4, "Save Company", "System"),
        mg("mco", 12, -3),
        mg("m", 13, 0),
        en("e", 14, 0),
      ],
      edges: [
        e("s", "open"), e("open", "disp"), e("disp", "what"),
        e("what", "myp", "customer: my profile"),
        e("what", "cur", "change password"),
        e("what", "del", "customer: delete account"),
        e("myp", "psum"), e("psum", "pf"),
        e("pf", "vbk"), e("pf", "vev"), e("pf", "vcr"), e("pf", "vpb"),
        e("vbk", "pj"), e("vev", "pj"), e("vcr", "pj"), e("vpb", "pj"),
        e("pj", "dco"),
        e("dco", "comp", "adds company"),
        e("dco", "mco", "no change"),
        e("comp", "savec"), e("savec", "mco"), e("mco", "m"),
        e("cur", "val"), e("val", "ok"),
        e("ok", "upd", "right current password"),
        e("ok", "err", "wrong current password"),
        e("upd", "m"), e("err", "m"),
        e("del", "sure"),
        e("sure", "arch", "yes, delete"),
        e("sure", "mdel", "cancel"),
        e("arch", "notify"), e("notify", "mdel"), e("mdel", "m"),
        e("m", "e"),
      ],
    },
    sequence: {
      lifelines: [USER, ADMIN, WEB, DB],
      messages: [
        { from: "user", to: "web", kind: "call", text: "openManageProfile()" },
        { from: "web", to: "db", kind: "call", text: "readProfileDetails(userId)" },
        { from: "db", to: "web", kind: "return", text: "Profile Details" },
        { from: "web", to: "user", kind: "return", text: "Name, Email and Company" },
        { from: "user", to: "web", kind: "call", text: "viewMyProfileAndProgress()" },
        { from: "web", to: "db", kind: "call", text: "readProgressRecords(userId)" },
        { from: "db", to: "web", kind: "return", text: "Appointments, Events, Courses and Billing" },
        { from: "web", to: "user", kind: "return", text: "Profile Summary and Project Progress" },
        { from: "user", to: "web", kind: "call", text: "viewBookingsAndAppointmentStatus()" },
        { from: "web", to: "user", kind: "return", text: "Bookings and Appointment Status" },
        { from: "user", to: "web", kind: "call", text: "viewRegisteredEvents()" },
        { from: "web", to: "user", kind: "return", text: "Registered Events" },
        { from: "user", to: "web", kind: "call", text: "viewLearningCoursesAndCertificates()" },
        { from: "web", to: "user", kind: "return", text: "Course Progress and Certificates" },
        { from: "user", to: "web", kind: "call", text: "viewProjectProgressAndInvoices()" },
        { from: "web", to: "user", kind: "return", text: "Project Progress and Invoices" },
        { from: "user", to: "web", kind: "call", text: "addCompany(companyName)" },
        { from: "web", to: "db", kind: "call", text: "saveCompany()" },
        { from: "user", to: "web", kind: "call", text: "enterCurrentAndNewPassword(current, new)" },
        { from: "web", to: "db", kind: "call", text: "validateCurrentPassword()" },
        { from: "web", to: "db", kind: "call", text: "updatePassword()" },
        { from: "web", to: "user", kind: "return", text: "Password Error" },
        { from: "user", to: "web", kind: "call", text: "deleteAccount()" },
        { from: "web", to: "user", kind: "return", text: "Confirmation Pop-up" },
        { from: "user", to: "web", kind: "call", text: "confirmDeletion()" },
        { from: "web", to: "db", kind: "call", text: "archiveAccount()" },
        { from: "web", to: "admin", kind: "call", text: "Account Deletion Notice" },
        { from: "web", to: "user", kind: "return", text: "Signed Out" },
      ],
      fragments: [
        {
          kind: "alt",
          guard: "customer: my profile",
          from: 5,
          to: 28,
          elses: [
            { from: 19, guard: "change password" },
            { from: 23, guard: "customer: delete account" },
          ],
        },
        { kind: "opt", guard: "adds company", from: 17, to: 18 },
        { kind: "alt", guard: "right current password", from: 21, to: 22, elses: [{ from: 22, guard: "wrong current password" }] },
        { kind: "opt", guard: "yes, delete", from: 25, to: 28 },
      ],
    },
  },

  /* ── MP-15 ───────────────────────────────────────────────────────── */
  {
    num: "MP-15",
    name: "Manage Appointment",
    covers: ["14.0"],
    what: "The consultant's side of appointments: opening the bookings calendar and a date's list, approving a request at one of its three times with a meeting link or rejecting it with a reason, and blocking dates or times taken by other meetings.",
    why: "Its own diagram at the team's request (15 October 2026); it was the second half of MP-08. Block Schedule is drawn here for the first time. The decision is shown in the customer's My Profile — the system does not email it.",
    /* Two ways in from the day's list: a pending request, or a time to
       block. Approving fixes one of the customer's three times and greys
       out the other two; either decision is saved and shown to the
       customer. */
    activity: {
      nodes: [
        st("s", 0, 0),
        a("open", 1, 0, "Open Bookings Calendar", "Consultant"),
        a("vb", 2, 0, "View Bookings for Selected Date", "Consultant"),
        d("what", 3, 0),
        a("vreq", 4, 0, "View Booking Request", "Consultant"),
        a("blk", 4, 2, "Block Schedule", "Consultant"),
        d("dec", 5, 0),
        a("sblk", 5, 2, "Save Blocked Schedule", "System"),
        a("rej", 6, -1, "Mark Request Rejected", "Consultant"),
        a("appr", 6, 0, "Mark Request Approved", "Consultant"),
        a("reason", 7, -1, "Select Rejection Reason", "Consultant"),
        a("pick", 7, 0, "Pick Preferred Time", "Consultant"),
        a("srej", 8, -1, "Save Rejected Request", "System"),
        a("lock", 8, 0, "Disable Other Choices", "System"),
        a("sched", 9, 0, "Schedule Virtual Meeting", "Consultant"),
        a("sappr", 10, 0, "Save Approved Appointment", "System"),
        mg("m1", 11, 0),
        a("show", 12, 0, "Show Decision in Customer's Profile", "System"),
        mg("mend", 13, 0),
        en("e", 14, 0),
      ],
      edges: [
        e("s", "open"), e("open", "vb"), e("vb", "what"),
        e("what", "vreq", "review a request"),
        e("what", "blk", "block a time"),
        e("blk", "sblk"), e("sblk", "mend"),
        e("vreq", "dec"),
        e("dec", "appr", "approve"),
        e("dec", "rej", "reject"),
        e("appr", "pick"), e("pick", "lock"), e("lock", "sched"), e("sched", "sappr"), e("sappr", "m1"),
        e("rej", "reason"), e("reason", "srej"), e("srej", "m1"),
        e("m1", "show"), e("show", "mend"),
        e("mend", "e"),
      ],
    },
    sequence: {
      lifelines: [ADMIN, CUST, WEB, DB],
      messages: [
        { from: "web", to: "admin", kind: "call", text: "notifyPendingBookingRequest()" },
        { from: "admin", to: "web", kind: "call", text: "openBookingsCalendar()" },
        { from: "admin", to: "web", kind: "call", text: "viewBookingsForSelectedDate(date)" },
        { from: "web", to: "db", kind: "call", text: "readBookingsAndBlockedTimes(date)" },
        { from: "db", to: "web", kind: "return", text: "Pending, Approved and Blocked" },
        { from: "admin", to: "web", kind: "call", text: "viewBookingRequest(bookingId)" },
        { from: "web", to: "admin", kind: "return", text: "Request Details and Three Times" },
        { from: "admin", to: "web", kind: "call", text: "markRequestApproved(bookingId)" },
        { from: "admin", to: "web", kind: "call", text: "pickPreferredTime(time)" },
        { from: "web", to: "web", kind: "self", text: "disableOtherChoices()" },
        { from: "admin", to: "web", kind: "call", text: "scheduleVirtualMeeting(link)" },
        { from: "web", to: "db", kind: "call", text: "saveApprovedAppointment()" },
        { from: "admin", to: "web", kind: "call", text: "markRequestRejected(bookingId)" },
        { from: "admin", to: "web", kind: "call", text: "selectRejectionReason(reason)" },
        { from: "web", to: "db", kind: "call", text: "saveRejectedRequest(reason)" },
        { from: "admin", to: "web", kind: "call", text: "blockSchedule(date, time)" },
        { from: "web", to: "db", kind: "call", text: "saveBlockedSchedule()" },
        { from: "web", to: "admin", kind: "return", text: "Updated Calendar" },
      ],
      fragments: [
        { kind: "alt", guard: "review a request", from: 6, to: 18, elses: [{ from: 16, guard: "block a time" }] },
        { kind: "alt", guard: "approve", from: 8, to: 15, elses: [{ from: 13, guard: "reject" }] },
      ],
    },
  },

];

/* ─── Sequence sheets ────────────────────────────────────────────────── */

/**
 * The sequence diagrams, combined as the team asked (13 October 2026):
 * the processes that are one conversation share a sheet, and the sheet's
 * title says which ones — "Register and Login", "Manage Invoice and
 * Payment and Send Payment". Manage Services Content, Manage Project
 * Progress and Enroll Course are drawn three ways for the team to choose
 * from (options 1 to 3), with the sheet each option leaves on its own.
 * Book an Appointment wasn't on the list and keeps its own sheet.
 *
 * Every activity diagram is still one per major process; a combined sheet
 * is its processes' sequences one after the other, numbered through. Send
 * Payment is the exception: it happens in the middle of Manage Invoice and
 * Payment, so it is set in where the customer pays the issued invoice
 * (in place of that one step) rather than after the accountant's part.
 */
export type SequenceSheet = {
  /** File slug: sequence-<key>.svg */
  key: string;
  num: string;
  name: string;
  /** "Option 1" …, for the sheets drawn three ways. */
  option?: string;
  /** The major processes whose interactions are on this sheet. */
  majors: string[];
  covers: string[];
  shares?: string[];
  what: string;
  why?: string;
  sequence: { lifelines: SLifeline[]; messages: SMessage[]; fragments?: SFragment[] };
};

type SheetPlan = {
  key: string;
  /** The title: the processes on the sheet, by the paper's names. */
  title: string;
  majors: string[];
  option?: string;
  /** Splice the second process in at this message of the first, replacing it. */
  spliceAt?: number;
  why?: string;
};

export const SEQUENCE_PLAN: SheetPlan[] = [
  { key: "mp-01-02", title: "Register and Login", majors: ["MP-01", "MP-02"] },
  { key: "mp-03", title: "View Services Content and Submit Feedback", majors: ["MP-03"] },
  { key: "mp-04", title: "Utilize AI Assistance and Send Inquiry and Manage Inquiry", majors: ["MP-04"] },
  { key: "mp-05", title: "Register Event", majors: ["MP-05"] },
  {
    key: "mp-08-15",
    title: "Book an Appointment and Manage Appointment",
    majors: ["MP-08", "MP-15"],
    spliceAt: 10,
    why: "The consultant decides on the request while the customer waits, so Manage Appointment is set in where the pending request reaches the consultant.",
  },
  {
    key: "mp-10-09",
    title: "Manage Services Content and Manage Project Progress",
    option: "Option 1",
    majors: ["MP-10", "MP-09"],
    why: "Option 1: the consultant's content and the projects it is shared with, on one sheet; Enroll Course keeps its own.",
  },
  {
    key: "mp-06",
    title: "Enroll Course",
    option: "with Option 1",
    majors: ["MP-06"],
    why: "On its own when Option 1 is chosen.",
  },
  {
    key: "mp-09-06",
    title: "Manage Project Progress and Enroll Course",
    option: "Option 2",
    majors: ["MP-09", "MP-06"],
    why: "Option 2: the project and the courses its people open, on one sheet; Manage Services Content keeps its own.",
  },
  {
    key: "mp-10",
    title: "Manage Services Content",
    option: "with Option 2",
    majors: ["MP-10"],
    why: "On its own when Option 2 is chosen.",
  },
  {
    key: "mp-10-09-06",
    title: "Manage Services Content, Manage Project Progress and Enroll Course",
    option: "Option 3",
    majors: ["MP-10", "MP-09", "MP-06"],
    why: "Option 3: all three on one sheet.",
  },
  {
    key: "mp-12-07",
    title: "Manage Invoice and Payment and Send Invoice Payment",
    majors: ["MP-12", "MP-07"],
    spliceAt: 11,
    why: "The customer opens the issued invoice and may pay it online — GCash or Maya — in the middle of the accountant's billing, so Send Invoice Payment is set in at that step.",
  },
  { key: "mp-11", title: "Manage User Account", majors: ["MP-11"] },
  { key: "mp-13", title: "Generate Sales Report", majors: ["MP-13"] },
  { key: "mp-14", title: "Manage Profile", majors: ["MP-14"] },
];

const shiftFragment = (f: SFragment, by: number): SFragment => ({
  ...f,
  from: f.from + by,
  to: f.to + by,
  elses: f.elses?.map((x) => ({ ...x, from: x.from + by })),
});

function buildSheets(): SequenceSheet[] {
  return SEQUENCE_PLAN.map((plan) => {
    const all = plan.majors.map((n) => {
      const m = MAJORS.find((x) => x.num === n);
      if (!m) throw new Error(`${plan.key}: no major process ${n}`);
      return m;
    });
    // Actors first, in the order they appear; then the system's parts.
    const seen = new Map<string, SLifeline>();
    for (const m of all) for (const l of m.sequence.lifelines) if (!seen.has(l.id)) seen.set(l.id, l);
    const lifelines = [
      ...[...seen.values()].filter((l) => l.actor),
      ...[...seen.values()].filter((l) => !l.actor),
    ];

    let messages: SMessage[];
    let fragments: SFragment[];
    if (plan.spliceAt && all.length === 2) {
      // The second process in place of message spliceAt of the first.
      const [host, guest] = all;
      const at = plan.spliceAt;
      const gm = guest.sequence.messages;
      messages = [...host.sequence.messages.slice(0, at - 1), ...gm, ...host.sequence.messages.slice(at)];
      const grow = gm.length - 1;
      fragments = [
        ...(host.sequence.fragments ?? []).map((f) => {
          if (f.from <= at && at <= f.to && f.from === at && f.to === at) {
            throw new Error(`${plan.key}: a fragment covers only the spliced message`);
          }
          const move = (n: number) => (n > at ? n + grow : n);
          return {
            ...f,
            from: move(f.from),
            to: f.to >= at ? f.to + grow : f.to,
            elses: f.elses?.map((x) => ({ ...x, from: move(x.from) })),
          };
        }),
        ...(guest.sequence.fragments ?? []).map((f) => shiftFragment(f, at - 1)),
      ];
    } else {
      messages = all.flatMap((m) => m.sequence.messages);
      // Each process's fragments shift by the messages before it.
      fragments = all.flatMap((m, i) => {
        const shift = all.slice(0, i).reduce((n, q) => n + q.sequence.messages.length, 0);
        return (m.sequence.fragments ?? []).map((f) => shiftFragment(f, shift));
      });
    }

    return {
      key: plan.key,
      num: all.map((m) => m.num).join(" + "),
      name: plan.option ? `${plan.title} (${plan.option})` : plan.title,
      option: plan.option,
      majors: all.map((m) => m.num),
      covers: all.flatMap((m) => m.covers),
      shares: all.flatMap((m) => m.shares ?? []),
      what: all.map((m) => m.what).join(" "),
      why: plan.why ?? all[0].why,
      sequence: { lifelines, messages, fragments },
    };
  });
}

export const SEQUENCE_SHEETS: SequenceSheet[] = buildSheets();

/* ─── Deployment ─────────────────────────────────────────────────────── */

/* The deployment diagram has its own model, in its own file: it is the
   one sheet in the chapter that is not derived from the processes, and
   it is drawn in the subject's node / execution environment / artifact
   notation rather than in this file's boxes. Re-exported so the page
   and the renderer still read the chapter from one place. */
export { DEPLOYMENT, DEPLOYMENT_LEGEND, type DNode, type DLink } from "./deployment";
