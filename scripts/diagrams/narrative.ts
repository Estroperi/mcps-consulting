/**
 * The written half of the model: the event table, the product backlog,
 * and the use case descriptions.
 *
 * These sit beside the DFD rather than under it. A panel that asks for
 * two processes to be merged is asking for four documents to change, and
 * the ones that get missed are the prose ones — so they live next to the
 * diagram model and are published from the same page.
 *
 * Only the revised processes carry a full use case description here. The
 * eleven the panel left alone keep the descriptions already written up in
 * the paper, and restating them would invite the two copies to drift.
 */

export type EventRow = {
  num: string;
  /** Who or what starts it. */
  source: string;
  event: string;
  trigger: string;
  response: string;
  destination: string;
  /** Set when the panel's revisions changed this row. */
  changed?: "merged" | "new" | "reworded";
};

/**
 * The event table, in the order the DFD numbers its processes.
 *
 * An event table answers a narrower question than the DFD: not "what
 * flows where" but "what happens, and what does the system do about it".
 * Rows the revisions touched are marked, because the version in the paper
 * is the one being replaced and the difference is what a reader checks.
 */
export const EVENT_TABLE: EventRow[] = [
  {
    num: "1.0",
    source: "Customer",
    event: "Customer creates an account",
    trigger: "Registration details",
    response: "Account confirmation",
    destination: "Customer",
  },
  {
    num: "2.0",
    source: "Customer, Admin, Accountant",
    event: "A user signs in",
    trigger: "Login credentials",
    response: "Account confirmation",
    destination: "Customer, Admin, Accountant",
    changed: "reworded",
  },
  {
    num: "3.0",
    source: "Customer",
    event: "Customer browses the published site",
    trigger: "Page request",
    response: "Content list",
    destination: "Customer",
  },
  {
    num: "4.0",
    source: "Customer",
    event:
      "Customer asks the assistant a question, or sends an inquiry when it cannot answer",
    trigger: "Chatbot inquiry or inquiry message",
    response:
      "Chatbot recommendation, or an inquiry confirmation carrying the conversation",
    destination: "Customer, Admin",
    changed: "merged",
  },
  {
    num: "5.0",
    source: "Customer",
    event: "Customer registers for an event",
    trigger: "Event registration",
    response: "Registration confirmation",
    destination: "Customer",
  },
  {
    num: "6.0",
    source: "Customer",
    event: "Customer enrols in a course",
    trigger: "Course selection",
    response: "Course access",
    destination: "Customer",
  },
  {
    num: "7.0",
    source: "Customer",
    event: "Customer pays for a course or an invoice",
    trigger: "Payment details",
    response: "Payment confirmation",
    destination: "Customer",
  },
  {
    num: "8.0",
    source: "Customer",
    event: "Customer requests an appointment",
    trigger: "Preferred slot",
    response: "Current status",
    destination: "Customer",
  },
  {
    num: "9.0",
    source: "Admin, Customer",
    event:
      "Admin opens or updates an engagement; customer opens the engagement shared with them",
    trigger:
      "New project lead, attached document, meeting plan, attendance record, or selected project",
    response: "Project details, document list and progress",
    destination: "Admin, Accountant, Customer",
    changed: "merged",
  },
  {
    num: "10.0",
    source: "Admin",
    event: "Admin updates a user account",
    trigger: "Account update",
    response: "User account list",
    destination: "Admin",
  },
  {
    num: "11.0",
    source: "Admin",
    event: "Admin publishes or revises site content",
    trigger: "New content details",
    response: "Subscriber, registrant and enrollee lists",
    destination: "Admin",
  },
  {
    num: "12.0",
    source: "Admin",
    event: "Admin approves or declines an appointment request",
    trigger: "Approval decision",
    response: "Updated appointment details",
    destination: "Admin, Customer",
  },
  {
    num: "13.0",
    source: "Admin",
    event: "Admin answers an inquiry",
    trigger: "Addressed inquiry",
    response: "Inquiry response",
    destination: "Admin, Customer",
  },
  {
    num: "14.0",
    source: "Accountant",
    event: "Accountant raises an invoice, or verifies the payment settling it",
    trigger: "Encoded invoice or verification decision",
    response: "Payment list, and the invoice issued to the customer",
    destination: "Accountant, Customer",
    changed: "merged",
  },
  {
    num: "15.0",
    source: "Accountant",
    event: "Accountant asks for the sales figures for a period",
    trigger: "Report period",
    response: "Sales report",
    destination: "Accountant",
    changed: "new",
  },
];

export type BacklogItem = {
  id: string;
  role: string;
  story: string;
  /** Why this exists — the sentence a panelist asks for. */
  because: string;
  criteria: string[];
  changed?: "merged" | "new";
};

/**
 * The backlog entries the revisions rewrote.
 *
 * Written as stories rather than features because the merges only make
 * sense from the user's side: nobody sets out to "use the AI process" and
 * then separately to "use the inquiry process" — they set out to get an
 * answer, and the system either has one or finds them a person.
 */
export const BACKLOG: BacklogItem[] = [
  {
    id: "B-04",
    role: "customer",
    story:
      "As a customer, I want to ask a question and still reach a person when the assistant cannot answer it, so that I never have to start over.",
    because:
      "Two backlog items — one for the chatbot, one for the inquiry form — described a handover the customer was expected to perform. They perform no handover: they ask, and either it is answered or it is escalated with what they already said attached.",
    criteria: [
      "The assistant answers from published content where it can.",
      "Where it cannot, it says so and offers to submit a formal inquiry.",
      "Accepting carries the conversation into the inquiry form, pre-filled.",
      "The inquiry reaches the admin tagged as escalated, with the transcript.",
      "An inquiry can still be sent without using the assistant at all.",
    ],
    changed: "merged",
  },
  {
    id: "B-09",
    role: "admin",
    story:
      "As an admin, I want to run an engagement and have the customer see its state, so that neither of us is working from a private copy.",
    because:
      "Viewing and managing were two items, which implied two behaviours. They are one set of records read at two levels of authority — and modelling the reader separately is what produced a 'View Project Lead' process that transformed nothing.",
    criteria: [
      "Only an admin opens an engagement, sets its session plan and attaches its contract.",
      "Attendance is recorded once per session and cannot be revised afterwards.",
      "Progress is delivered sessions over contracted sessions.",
      "A missed session does not raise the contracted number; a replacement is added instead.",
      "The customer sees the schedule, their attendance, the progress and the shared files.",
      "The accountant reads the engagement but cannot change it.",
    ],
    changed: "merged",
  },
  {
    id: "B-14",
    role: "accountant",
    story:
      "As an accountant, I want to raise an invoice and settle it in the same place, so that the money and the paperwork cannot disagree.",
    because:
      "An invoice and the payment that clears it were separate items and therefore separate screens, which meant reconciling by moving between them. They are one ledger and the accountant works them together.",
    criteria: [
      "An invoice is raised against an engagement, with VAT and a due date.",
      "A payment is recorded against the invoice it settles.",
      "Verifying a payment updates the invoice balance without re-typing it.",
      "The customer receives the issued invoice.",
    ],
    changed: "merged",
  },
  {
    id: "B-15",
    role: "accountant",
    story:
      "As an accountant, I want the sales figures for a period as a statement, so that I can hand them over without rebuilding the totals by hand.",
    because:
      "New, on the panel's instruction. The ledger export already gave every row, which is right for reconciling and wrong for reporting — four hundred lines and the summing left to a spreadsheet is a second place for the arithmetic to go wrong.",
    criteria: [
      "The report covers a chosen period.",
      "It opens with the totals, then one line per month, then the transactions.",
      "Months with no activity still appear, so a gap reads as nothing happened.",
      "The figures are derived the same way as the ones on screen.",
      "It exports in a form that opens cleanly in Excel.",
    ],
    changed: "new",
  },
];

export type UseCase = {
  num: string;
  name: string;
  scenario: string;
  triggeringEvent: string;
  brief: string;
  actors: string;
  related: string;
  stakeholders: Array<{ who: string; wants: string }>;
  preconditions: string[];
  postconditions: string[];
  flow: Array<{ actor: string; system: string }>;
  exceptions: string[];
  changed: "merged" | "new";
};

/** Full descriptions for the four processes the revisions produced. */
export const USE_CASES: UseCase[] = [
  {
    num: "4.0",
    name: "Utilize AI Assistance and Send Inquiry",
    changed: "merged",
    scenario:
      "A customer asks the assistant something. It answers from published content where it can, and where it cannot it offers to pass the question to the team with the conversation attached.",
    triggeringEvent:
      "The customer opens the chat widget and types a question, or opens the contact form directly.",
    brief:
      "This use case covers one path with two endings. The assistant answers questions grounded in the site's own content. When it determines it cannot fully answer, it says so and offers to submit a formal inquiry; accepting carries the conversation into the inquiry form so the customer does not repeat themselves, and the admin receives the inquiry with that context attached.",
    actors: "Customer, Admin",
    related: "Manage Inquiry",
    stakeholders: [
      {
        who: "Customer",
        wants: "An answer, or a person, without explaining twice.",
      },
      {
        who: "Admin",
        wants:
          "Inquiries that arrive with enough context to answer without a round trip.",
      },
    ],
    preconditions: [
      "The site is published and its content is available to the assistant.",
      "The customer does not need an account to ask or to send an inquiry.",
    ],
    postconditions: [
      "An answer has been given, or an inquiry has been recorded.",
      "An escalated inquiry carries the conversation and is flagged as escalated.",
      "The customer has a confirmation.",
    ],
    flow: [
      {
        actor: "1. The customer opens the assistant and types a question.",
        system:
          "1.1 The system matches the question against published content and answers.",
      },
      {
        actor: "2. The customer asks something outside that content.",
        system:
          "2.1 The system states it does not have enough to answer fully, and offers to submit a formal inquiry.",
      },
      {
        actor: "3. The customer accepts the offer.",
        system:
          "3.1 The system confirms the conversation will travel with the inquiry, and offers a link to the form.",
      },
      {
        actor: "4. The customer opens the form.",
        system:
          "4.1 The system pre-fills the message with the original question and attaches the transcript.",
      },
      {
        actor: "5. The customer adds detail and submits.",
        system:
          "5.2 The system validates and records the inquiry, tagged as escalated from the assistant.",
      },
      {
        actor: "6. The customer receives confirmation.",
        system:
          "6.1 The system shows the confirmation and makes the inquiry available to the admin with its full context.",
      },
    ],
    exceptions: [
      "The customer declines to escalate: the conversation continues and nothing is recorded.",
      "The customer sends an inquiry without using the assistant: it is recorded with no transcript, which is not an error.",
      "The transcript cannot be carried (private browsing, storage blocked): the form still opens and can still be sent, without the attachment.",
    ],
  },
  {
    num: "9.0",
    name: "Manage Project Lead",
    changed: "merged",
    scenario:
      "An admin opens an engagement, plans the sessions it was contracted for, records who attended, and writes each one up. The customer sees where their programme stands; the accountant reads it in order to bill it.",
    triggeringEvent:
      "The admin opens the Project Leads page, or the customer opens their dashboard.",
    brief:
      "This use case covers an engagement from the signed contract to the last session. The admin opens it against a contract, sets how many sessions it bought, schedules them, records attendance once each, and writes up what was discussed. Progress is delivered sessions over contracted sessions. A missed session does not reduce what the client is owed; a replacement is added so the contracted number can still be delivered.",
    actors: "Admin, Customer, Accountant",
    related: "Manage Invoice and Payment",
    stakeholders: [
      {
        who: "Admin",
        wants: "To run the engagement and keep its record straight.",
      },
      {
        who: "Customer",
        wants: "To see what they have received and what is still to come.",
      },
      {
        who: "Accountant",
        wants: "To read the contract and documents the invoice is raised against.",
      },
    ],
    preconditions: [
      "The admin is signed in.",
      "A signed contract is available to attach — an engagement is not opened without one.",
    ],
    postconditions: [
      "The engagement exists with its contract attached and its session plan set.",
      "Attendance is recorded and cannot afterwards be altered.",
      "Progress reflects sessions actually delivered.",
      "Documents shared at a session are visible to the customer against that session.",
    ],
    flow: [
      {
        actor: "1. The admin opens the new project lead form and fills the details.",
        system: "1.1 The system displays the form and validates the entries.",
      },
      {
        actor: "2. The admin attaches the signed contract.",
        system:
          "2.1 The system reads the document, confirms it is a contract, and warns if it is not.",
      },
      {
        actor: "3. The admin confirms the number of sessions.",
        system:
          "3.1 The system reads the number from the contract where it is stated, and asks where it is not. 3.2 It creates one session per contracted meeting.",
      },
      {
        actor: "4. The admin sets a date for the first session.",
        system:
          "4.1 The system records the schedule and shows it on the engagement calendar.",
      },
      {
        actor: "5. After a session, the admin records who attended.",
        system:
          "5.1 The system saves the attendance, fixes it against further change, and recalculates progress.",
      },
      {
        actor: "6. The admin writes up the session and shares it.",
        system:
          "6.1 The system stores the minutes, closes them to further editing, and makes them and the session's files visible to the customer.",
      },
      {
        actor: "7. Where a session was missed, the admin adds a replacement.",
        system:
          "7.1 The system appends the session and links it to the one it replaces, without altering the contracted number.",
      },
    ],
    exceptions: [
      "The attached file is not a contract: the system warns and the admin may proceed deliberately, which is recorded.",
      "The contract does not state a session count: the system asks rather than assuming one.",
      "Attendance has already been recorded: the system refuses to change it and says why.",
      "The accountant attempts to open or alter an engagement: the system refuses; only an admin may.",
    ],
  },
  {
    num: "14.0",
    name: "Manage Invoice and Payment",
    changed: "merged",
    scenario:
      "The accountant raises an invoice against an engagement and records the payments that settle it, verifying each before it counts as money received.",
    triggeringEvent:
      "The accountant opens the Finance console to bill an engagement or to review a submitted payment.",
    brief:
      "This use case covers the money for an engagement in one place. The accountant raises an invoice with its line items, VAT and due date, and records payments against it — whether they arrive through the gateway or as cash handed over. Verifying a payment updates the balance rather than requiring it to be re-typed, and the customer receives the issued invoice.",
    actors: "Accountant, Customer",
    related: "Manage Project Lead, Generate Sales Report",
    stakeholders: [
      {
        who: "Accountant",
        wants: "One ledger where the invoice and its settlement agree.",
      },
      { who: "Customer", wants: "A clear invoice and confirmation of payment." },
      {
        who: "Admin",
        wants: "The engagement billed correctly without doing it themselves.",
      },
    ],
    preconditions: [
      "The accountant is signed in.",
      "An engagement exists with a contract to bill against.",
    ],
    postconditions: [
      "The invoice is recorded with a number that is issued once and never recalculated.",
      "Verified payments reduce the outstanding balance.",
      "The transaction is available to the sales report.",
      "Every verification is written to the audit log with the name attached.",
    ],
    flow: [
      {
        actor: "1. The accountant opens the engagement and raises an invoice.",
        system:
          "1.1 The system displays the invoice form with the customer and contract already filled in.",
      },
      {
        actor: "2. The accountant enters the line items and the due date.",
        system:
          "2.1 The system totals them, applies VAT at the rate stored on the invoice, and issues a number.",
      },
      {
        actor: "3. The customer pays, or the accountant encodes a cash payment.",
        system:
          "3.1 The system records the payment against the invoice and marks it pending.",
      },
      {
        actor: "4. The accountant verifies the payment.",
        system:
          "4.1 The system marks it verified, updates the balance, notifies the customer, and writes the decision to the audit log.",
      },
    ],
    exceptions: [
      "The reference has already been verified against another payment: the system refuses it rather than crediting the same receipt twice.",
      "The payment does not match: the accountant rejects it and the customer is told to re-submit.",
      "An admin attempts to verify a payment: the system refuses; money is the accountant's.",
    ],
  },
  {
    num: "15.0",
    name: "Generate Sales Report",
    changed: "new",
    scenario:
      "The accountant asks for the sales figures for a period and receives a statement: the totals, a line per month, and the transactions behind them.",
    triggeringEvent: "The accountant opens Reports and selects a period.",
    brief:
      "This use case produces the firm's sales figures for a chosen period. The report is derived from verified payments and the invoices they settle — it keeps no ledger of its own, which is why the same numbers appear here and on screen. It opens with the totals, breaks them down by month, and carries the transactions underneath for anyone checking the working.",
    actors: "Accountant",
    related: "Manage Invoice and Payment",
    stakeholders: [
      {
        who: "Accountant",
        wants: "Figures they can hand over without rebuilding them by hand.",
      },
      { who: "Admin", wants: "To see how the year is going." },
    ],
    preconditions: [
      "The accountant is signed in.",
      "There is at least one verified payment in the period.",
    ],
    postconditions: [
      "The report has been produced for the selected period.",
      "The export has been written to the audit log.",
      "No stored figure has been changed — the report only reads.",
    ],
    flow: [
      {
        actor: "1. The accountant opens Reports and selects a year.",
        system:
          "1.1 The system summarises the verified payments in that period and displays the totals and the monthly chart.",
      },
      {
        actor: "2. The accountant reviews the monthly breakdown.",
        system:
          "2.1 The system lists every month, including those with no activity.",
      },
      {
        actor: "3. The accountant exports the sales report.",
        system:
          "3.1 The system produces the statement — header, totals, monthly lines, then the transactions — and records the export in the audit log.",
      },
    ],
    exceptions: [
      "The period has no transactions: the system says so rather than producing an empty file.",
      "An admin or a customer attempts to open the report: the system refuses; the figures are the accountant's.",
    ],
  },
];
