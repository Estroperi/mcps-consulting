/**
 * Unified data store.
 *
 * Two backends, one interface:
 *   • Supabase (when NEXT_PUBLIC_SUPABASE_URL + service-role key are set)
 *   • Local JSON file at .data/store.json (fallback for dev / demo)
 *
 * Why this matters: the site stays fully functional the moment you
 * `npm run dev` — bookings, subscriptions, contact requests, and
 * enrollments all persist. When Wesly creates the Supabase project
 * and sets the env vars, every call automatically routes there instead.
 *
 * The file-store is dev-only and quite intentionally simple. It is NOT
 * safe under concurrent writes — Supabase is the production answer.
 */

import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { noStoreFetch } from "@/lib/supabase/no-store";
import { hashPassword, verifyPassword } from "@/lib/auth/passwords";
import { addDays, manilaHHMM, manilaInstant, manilaYmd } from "@/lib/time/manila";
import type { CourseDelivery } from "@/data/courses";
import { billing as billingDefaults } from "@/lib/site";

/* ─── Public types ───────────────────────────────────────────────────── */

export type DemoUser = {
  id: string;
  email: string;
  name: string;
  /** What registration asks for since the review of 7 October 2026. */
  first_name?: string;
  last_name?: string;
  country?: string;
  organization?: string;
  /** scrypt-hashed; never returned from any public API */
  password_hash: string;
  role: "client" | "employee" | "admin" | "accountant";
  /** Absent on accounts made before migration 027 — read as active. */
  status?: AccountStatus;
  deactivated_at?: string;
  deleted_at?: string;
  created_at: string;
};

/**
 * Where an account stands. A staff account the consultant switches off is
 * "deactivated" and a customer account the consultant force-blocks is
 * "blocked" (the team's paper, 13 October 2026) — either can be switched
 * back on, and neither can sign in meanwhile; a customer who deletes
 * their own account is "deleted", and it moves to the admin's archive.
 * deactivated_at records when a deactivated or blocked account went off.
 */
export type AccountStatus = "active" | "deactivated" | "blocked" | "deleted";

export type Subscriber = {
  id: string;
  email: string;
  /** The account's name, when they subscribed signed in. Migration 019. */
  name?: string | null;
  source: string;
  created_at: string;
};

export type Booking = {
  id: string;
  type: "discovery" | "coaching" | "consult" | "speaking";
  scheduled_at: string;     // ISO, UTC
  duration_minutes: number;
  name: string;
  email: string;
  organization?: string;
  notes?: string;
  status: "pending" | "confirmed" | "rejected" | "cancelled" | "completed";
  user_id?: string | null;
  /**
   * The customer's choices, "HH:MM" in the order picked, up to three. The
   * first is the slot `scheduled_at` holds when the request comes in; the
   * admin can confirm any of the others instead. See lib/schedule/preferred.ts.
   */
  preferred_times?: string[] | null;
  meeting_link?: string;
  meeting_provider?: "zoom" | "meet" | "other";
  rejection_reason?: string;
  created_at: string;
};

/**
 * Time Coach Tina's side has taken off the calendar.
 *
 * Separate from bookings on purpose: a block isn't a session anyone
 * requested, it's the absence of one. Leave (`time: null`) closes a
 * whole day; a single "HH:MM" closes one slot. Customers never see the
 * reason — only that the time isn't offered.
 */
export type ScheduleBlock = {
  id: string;
  /** Local YYYY-MM-DD. */
  date: string;
  /** "HH:MM" for one slot, null for the whole day. */
  time: string | null;
  reason?: string;
  created_by: string;
  created_at: string;
};

export type ContactRequest = {
  id: string;
  reason: "consult" | "training" | "speaking" | "media" | "other";
  name: string;
  email: string;
  message: string;
  /** Where the inquiry came from. Absent on rows written before this existed. */
  source?: "site" | "clairea";
  /**
   * The chat that led here, when Clairéa escalated the question.
   *
   * Stored rather than flattened into `message` so the team reads the
   * customer's own words as the message and the transcript as context —
   * pasting a whole conversation into the message body buries the ask.
   */
  ai_context?: ClaireaEscalation | null;
  created_at: string;
};

/** The conversation Clairéa hands over when it can't answer. */
export type ClaireaEscalation = {
  /** What the customer originally asked. */
  question: string;
  /** What Clairéa said before giving up. */
  reply: string;
  transcript: Array<{ role: "user" | "clairea"; text: string }>;
  escalated_at: string;
};

export type Enrollment = {
  id: string;
  user_id: string;
  course_id: string;
  progress: number;
  enrolled_at: string;
  /** Titles of the lessons marked done (migration 026); progress counts these. */
  completed_lessons?: string[];
  /** When the last lesson was ticked done (migration 033); null while unfinished. */
  completed_at?: string | null;
};

export type PaymentMethod =
  | "gcash"
  | "maya"
  | "bank_transfer"
  | "cash"
  | "other";
/**
 * Payments are auto-verified the moment the customer submits a GCash or
 * Maya reference, and the status never changes again — no approval, no
 * rejection, no reversal. The ledger is immutable; corrections go in the
 * internal note and the audit log rather than by rewriting a row.
 *
 * `pending` / `rejected` / `refunded` are retained so historical rows
 * (and the Supabase enum from migration 003) still parse, but nothing
 * in the app produces them any more.
 */
export type PaymentStatus = "pending" | "verified" | "rejected" | "refunded";

export type Payment = {
  id: string;
  /** Optional links — use whichever applies to the purchase. */
  user_id?: string | null;
  course_id?: string | null;
  booking_id?: string | null;
  /**
   * Set when the money settles an engagement invoice rather than a
   * catalog purchase. `installment_id` narrows it to one milestone of
   * the payment plan — that's what makes a running balance possible.
   */
  invoice_id?: string | null;
  installment_id?: string | null;
  /** Money — stored as whole PHP pesos for readability in the demo. */
  amount: number;
  currency: string;
  method: PaymentMethod;
  /** Customer-entered transaction reference from their GCash/Maya receipt. */
  reference: string;
  status: PaymentStatus;
  /** Human label for the line item, e.g. the course title. */
  description?: string;
  payer_name?: string;
  payer_email?: string;
  notes?: string;
  /** Who actioned the verification, and when. */
  reviewed_by?: string;
  reviewed_at?: string | null;
  created_at: string;
};

export type EventRegistration = {
  id: string;
  event_slug: string;
  email: string;
  name: string;
  organization?: string;
  notes?: string;
  attended?: boolean;
  user_id?: string | null;
  created_at: string;
};

export type ProjectLeadStatus = "active" | "draft" | "archived";

export type ProjectLeadDocKind = "pdf" | "doc" | "slide" | "sheet" | "video" | "image" | "other";

/**
 * What the document *is*, as opposed to its file format. Finance cares
 * that a file is the signed contract; the file happening to be a PDF is
 * incidental.
 */
export type ProjectLeadDocLabel =
  | "contract"
  | "invoice"
  | "receipt"
  | "proposal"
  | "brief"
  | "other";

export type ProjectLeadDoc = {
  id: string;
  name: string;
  size: string;        // human-readable, e.g. "2.4 MB"
  byte_size: number;
  kind: ProjectLeadDocKind;
  /** Optional so pre-existing rows keep parsing; use docLabel() to read it. */
  label?: ProjectLeadDocLabel;
  mime_type: string;
  /** base64-encoded payload — fine for the demo. Production lifts this to Supabase Storage. */
  data?: string;
  /** True when the doc has real bytes attached and is downloadable. */
  has_bytes?: boolean;
  /**
   * The session this was shared at, when it belongs to one. Null for the
   * contract and the proposal — those belong to the engagement, not to
   * any single meeting.
   */
  meetingId?: string | null;
  uploadedAt: string;
  uploadedBy: string;
};

export type ProjectLead = {
  id: string;
  title: string;
  customerName: string;
  customerEmail: string;
  organization: string;
  owner: string;
  status: ProjectLeadStatus;
  startedAt: string;
  summary: string;
  docs: ProjectLeadDoc[];
  /**
   * Sessions the contract bought. 0 means nobody has established it yet
   * — read as "unknown", never as "none", because it is the denominator
   * every progress figure on the engagement is divided by.
   */
  contractedMeetings: number;
  meetings: Meeting[];
  /** What the contract says beyond the basics (migration 030). */
  contract?: LeadContractInfo | null;
};

/**
 * The details the New Project form reads off the contract (client,
 * 10 October 2026, from the sample Twinbee proposal): who signed for the
 * client and where they are, the proposal's date, the investment and how
 * it is paid. Columns of project_leads since migration 030; empty before.
 */
export type LeadContractInfo = {
  contactPerson?: string | null;
  contactPosition?: string | null;
  companyAddress?: string | null;
  /** "YYYY-MM-DD", the date the proposal letter carries. */
  proposalDate?: string | null;
  /** Pesos, before taxes. */
  investmentAmount?: number | null;
  paymentTerms?: string | null;
};

export type MeetingAttendance = "present" | "no_show";

/**
 * One session in an engagement's plan.
 *
 * A meeting moves through three states, and each one unlocks the next:
 * planned (exists), booked (has a date), then resolved (attendance
 * recorded). Only a resolved meeting can be written up, because only a
 * resolved meeting has happened.
 */
export type Meeting = {
  id: string;
  leadId: string;
  /** 1-based position in the plan. */
  seq: number;
  title: string;
  scheduledAt?: string | null;
  attendance?: MeetingAttendance | null;
  /** Once set, attendance is fixed — enforced by a database trigger. */
  attendanceMarkedAt?: string | null;
  attendanceMarkedBy?: string | null;
  /** Set when this session makes up for one the client missed. */
  replacesMeetingId?: string | null;
  /**
   * Why a session didn't push through, from the console's list (or the
   * admin's own words after "Others: "). Migration 029; null for a session
   * that was held, or one marked before the reasons existed.
   */
  missedReason?: string | null;
  /**
   * The code attendees type to open the session's course (client,
   * 10 October 2026). Issued when the session is marked held; migration 030.
   */
  accessCode?: string | null;
  /** The connected course the code opens; null opens all of them. */
  courseId?: string | null;
  minutes?: string | null;
  aiSummary?: string | null;
  minutesLocked: boolean;
  createdAt: string;
};

/**
 * An invoice raised against a project lead.
 *
 * Payments in the ledger are consumer checkout (GCash/Maya, auto-cleared).
 * Invoices are the other half of the business: consulting engagements
 * billed to an organisation, entered by hand with line items. They are
 * deliberately separate from `payments` — different lifecycle, different
 * source of truth.
 */
export type InvoiceStatus = "draft" | "sent" | "paid" | "void";

export type InvoiceItem = {
  description: string;
  quantity: number;
  /** PHP per unit. */
  unit_amount: number;
  /**
   * What `quantity` counts. "hour" prints as RATE/HR × HOURS on the
   * invoice — the same arithmetic, said the way a time-and-materials
   * engagement is actually billed. Absent means "item", so invoices
   * raised before this existed keep reading correctly.
   */
  unit?: "item" | "hour";
};

/**
 * One milestone of a payment plan — the "hatian" on a signed contract.
 *
 * An invoice always has at least one: a single-instalment plan is just
 * the whole amount due on the invoice's due date. Amounts are stored
 * rather than derived from a percentage so an odd split (₱150,000 into
 * 3) can't drift by a peso between the schedule and the total.
 */
export type InvoiceInstallment = {
  id: string;
  /** e.g. "Downpayment", "Milestone 2 of 3". */
  label: string;
  amount: number;
  due_at: string;
};

export type Invoice = {
  id: string;
  /** Issued once at creation and never recalculated, e.g. INV-2026-0004. */
  number: string;
  lead_id: string;
  lead_title: string;
  customer_name: string;
  customer_email: string;
  organization: string;
  items: InvoiceItem[];
  /** Sum of the line items, before tax. */
  subtotal: number;
  /**
   * VAT rate this invoice was issued at, e.g. 0.12. Stored per invoice
   * rather than read from config at display time: a rate change, or the
   * business moving in or out of VAT registration, must not silently
   * rewrite what an already-issued invoice said.
   */
  vat_rate: number;
  /**
   * What the customer owes, tax included. Everything downstream —
   * instalments, payments, balances — works off this one number, so
   * turning VAT on doesn't need every balance calculation to learn
   * about tax.
   */
  amount: number;
  /**
   * The payment schedule. Always sums to `amount`; a one-line schedule
   * means "due in full on the due date".
   */
  installments: InvoiceInstallment[];
  currency: string;
  status: InvoiceStatus;
  issued_at: string;
  due_at: string;
  notes?: string;
  created_by: string;
  /** The signed contract this was billed against, when one is on file. */
  contract_doc_id?: string | null;
  /** Set when status moves to "paid". */
  paid_at?: string | null;
};

export type NewsletterDraft = {
  id: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  /** Topic tags, without the "#". Absent on drafts written before tags. */
  tags?: string[];
  status: "draft" | "published";
  created_at: string;
};

export type NewsletterComment = {
  id: string;
  post_slug: string;
  author_name: string;
  author_email?: string;
  body: string;
  created_at: string;
};

export type Notification = {
  id: string;
  user_id?: string | null;
  email?: string | null;
  kind:
    | "booking_requested"
    | "booking_confirmed"
    | "booking_rejected"
    | "booking_rescheduled"
    | "booking_reminder"
    | "session_link_ready"
    | "event_registered"
    | "event_reminder"
    | "contract_shared"
    | "payment_due"
    | "payment_received"
    | "general";
  title: string;
  body?: string;
  href?: string;
  ref_kind?: string;
  ref_id?: string;
  read_at?: string | null;
  created_at: string;
};

/**
 * Every consequential action in the Finance console.
 *
 * Payments no longer carry a human approve/reject decision, so the audit
 * log *is* the control: it's how you answer "who touched this, when, and
 * why" months later. Entries are append-only — nothing in the app
 * updates or deletes one.
 */
export type AuditAction =
  | "payment.recorded"
  | "payment.encoded"
  | "payment.note_added"
  | "lead.created"
  | "lead.document_attached"
  | "invoice.created"
  | "invoice.status_changed"
  | "receipt.viewed"
  | "ledger.exported"
  | "settings.ai_enabled"
  | "settings.ai_disabled"
  | "settings.payment_methods"
  | "lead.meeting_plan_set"
  | "lead.meeting_added"
  | "lead.attendance_marked"
  | "lead.minutes_shared"
  | "course.created"
  | "course.published"
  | "course.deleted"
  | "course.material_added";

export type AuditEvent = {
  id: string;
  at: string;
  /** Who did it. "System" for automated entries like auto-verification. */
  actor_name: string;
  actor_email?: string;
  actor_role: string;
  action: AuditAction;
  /** What it happened to. */
  entity_kind:
    | "payment"
    | "lead"
    | "document"
    | "ledger"
    | "invoice"
    | "setting"
    | "course";
  entity_id?: string;
  /** One-line human summary, written at log time so it never re-derives wrong. */
  summary: string;
  /** Money involved, when relevant — lets the log show a running column. */
  amount?: number;
  /** Free-form extras (reference, filename, filter querystring…). */
  meta?: Record<string, string>;
};

/* ─── Supabase admin client (server-only) ────────────────────────────── */

let supabaseAdmin: SupabaseClient | null | undefined;

function getSupabaseAdmin(): SupabaseClient | null {
  if (supabaseAdmin !== undefined) return supabaseAdmin;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    supabaseAdmin = null;
    return null;
  }
  supabaseAdmin = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    // Never answered from Next's cache — see lib/supabase/no-store.ts.
    global: { fetch: noStoreFetch },
  });
  return supabaseAdmin;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

/**
 * The demo snapshot, built fresh. Used by the Supabase seeder so the
 * hosted database starts with exactly the same data the file store has
 * always had, rather than a second, drifting copy of it.
 */
export function buildSeedSnapshot(): FileShape {
  return emptyStore();
}

/** Test accounts, for the Supabase seeder to create in auth.users. */
export function seedAccounts() {
  return SEED_ACCOUNTS;
}

export type StoreMode = "supabase" | "file" | "memory";

/**
 * Which backend is actually serving reads and writes right now.
 *
 * "memory" is the one that matters: on Vercel the filesystem is
 * read-only, so the demo store lives in module memory — and Next.js
 * runs API routes and page renders as *separate* serverless functions
 * with separate module state. A write made in an API route is therefore
 * invisible to the page that reads it back. The console surfaces this
 * (see StoreModeBanner) rather than silently losing the write.
 */
export function storeMode(): StoreMode {
  if (isSupabaseConfigured()) return "supabase";
  return isServerlessRuntime ? "memory" : "file";
}

/* ─── File-backed fallback store ─────────────────────────────────────────
 *
 * Three-tier resolution for the demo store (used only when Supabase isn't
 * configured):
 *   1. Local dev (filesystem writable): persist to .data/store.json so
 *      bookings survive `npm run dev` restarts.
 *   2. Vercel / serverless (read-only filesystem): persist to a module-
 *      level Map so the API never throws. Data won't survive cold starts,
 *      but the demo stays interactive.
 *   3. As soon as Supabase env is set, both fallbacks are bypassed.
 */

type FileShape = {
  users: DemoUser[];
  subscribers: Subscriber[];
  bookings: Booking[];
  schedule_blocks: ScheduleBlock[];
  contact_requests: ContactRequest[];
  enrollments: Enrollment[];
  event_registrations: EventRegistration[];
  payments: Payment[];
  notifications: Notification[];
  project_leads: ProjectLead[];
  newsletter_drafts: NewsletterDraft[];
  newsletter_comments: NewsletterComment[];
  audit_log: AuditEvent[];
  invoices: Invoice[];
  settings: AppSettings;
  /**
   * Courses authored in the console, as opposed to the seeded catalog in
   * data/courses.ts. Kept apart because the seeded eight are fixtures
   * the whole site reads from a static file, and turning them into
   * editable rows would mean rewriting fifteen call sites for a feature
   * that is about the courses Tina writes next.
   */
  managed_courses: ManagedCourse[];
  /** Delivery set on the built-in courses, which have no managed row here. */
  course_delivery?: Record<string, CourseDelivery>;
  /** Events the admin posted from the console — see ConsoleEvents. */
  console_events: StoredConsoleEvent[];
  /** Each project's roster of client employees — see ProjectAccess. */
  project_participants: ProjectParticipant[];
  /** Courses connected to each project — see ProjectAccess. */
  project_courses: ProjectCourseLink[];
  /** Attendees who typed a session's code — see SessionCheckins. */
  session_checkins?: SessionCheckin[];
  /** GCash / Maya / bank accounts and their QR codes — see PaymentChannels. */
  payment_channels?: PaymentChannel[];
  /** Learners' ratings of finished courses — see CourseRatings. */
  course_feedback?: CourseRating[];
};

/**
 * Runtime switches an admin can flip without a redeploy.
 *
 * `ai_enabled` is the master switch for the optional Claude layer in
 * lib/clairea. It ships **off**: the rule engines are the product, the
 * model is an upgrade, and an upgrade that has never been exercised
 * should not be live by default. Turning it on additionally requires
 * ANTHROPIC_API_KEY — the switch grants permission, the key grants
 * ability, and both have to agree before a request is ever made.
 */
export type AppSettings = {
  ai_enabled: boolean;
};

export function defaultSettings(): AppSettings {
  return { ai_enabled: false };
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "store.json");

/** Vercel sets VERCEL=1 in every runtime. AWS Lambda also sets AWS_LAMBDA_FUNCTION_NAME. */
const isServerlessRuntime =
  process.env.VERCEL === "1" ||
  Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
  process.env.NEXT_RUNTIME === "edge";

/** In-memory fallback used when filesystem isn't writable. */
let memoryStore: FileShape | null = null;

/** Test accounts auto-seeded on first read in demo mode. */
const SEED_ACCOUNTS: Array<{
  email: string;
  password: string;
  name: string;
  role: "client" | "employee" | "admin" | "accountant";
  organization?: string;
  country?: string;
}> = [
  {
    email: "admin@mcps.test",
    password: "admin123",
    name: "Tina Sioson",
    role: "admin",
  },
  {
    email: "employee@mcps.test",
    password: "employee123",
    name: "Wesly Dela Cruz",
    role: "employee",
  },
  {
    email: "accountant@mcps.test",
    password: "accountant123",
    name: "Joana Marquez",
    organization: "MCPS Finance",
    role: "accountant",
  },
  {
    email: "client@mcps.test",
    password: "client123",
    name: "Marcia Reyes",
    organization: "Aboitiz Group",
    country: "Philippines",
    role: "client",
  },
];

function seedUsers(): DemoUser[] {
  const now = new Date().toISOString();
  return SEED_ACCOUNTS.map((a) => ({
    id: `seed-${a.role}-${Buffer.from(a.email).toString("hex").slice(0, 8)}`,
    email: a.email,
    name: a.name,
    organization: a.organization,
    country: a.country,
    password_hash: hashPassword(a.password),
    role: a.role,
    created_at: now,
  }));
}

function emptyStore(): FileShape {
  const users = seedUsers();
  const client = users.find((u) => u.role === "client");
  const clientId = client?.id ?? null;
  const clientEmail = client?.email ?? null;

  // Built up front so the audit log can be derived from them — the log
  // must tell the same story as the ledger, not a parallel one.
  const project_leads = seedProjectLeads();
  const invoices = seedInvoices(project_leads);
  // Engagement money is part of the same ledger as checkout money — one
  // list, so a balance and a receipt read from the same rows.
  const payments = [
    ...(client ? seedPayments(client) : []),
    ...seedInvoicePayments(invoices),
  ];

  return {
    users,
    subscribers: seedSubscribers(),
    bookings: seedBookings(clientId),
    schedule_blocks: seedDemoScheduleBlocks(),
    contact_requests: seedContactRequests(),
    enrollments: clientId ? seedEnrollments(clientId) : [],
    event_registrations: [
      ...(clientEmail ? seedEventRegistrations(client!) : []),
      ...seedPublicEventRegistrations(),
    ],
    payments,
    notifications: seedNotifications(clientId),
    project_leads,
    newsletter_drafts: [],
    newsletter_comments: seedNewsletterComments(),
    audit_log: seedAuditLog(payments, project_leads),
    invoices,
    settings: defaultSettings(),
    // Nothing seeded: the console's job here is authoring new courses,
    // and a fixture pretending to be one Tina wrote would be in the way.
    managed_courses: [],
    console_events: [],
    project_participants: [],
    project_courses: [],
  };
}

/* ─── Demo seed data ─────────────────────────────────────────────────── */
/**
 * Seeds a believable snapshot of activity so the admin console shows real
 * shapes on first run. All timestamps are anchored relative to "now" so
 * the data feels current regardless of when the project is built.
 */
function daysFromNow(days: number, hour = 9, minute = 0): string {
  // Construct in PHT (UTC+8). Using setHours+local would render
  // wrong on a UTC server (Vercel) — seeded 10 AM PHT ended up
  // stored as 10 AM UTC, which renders as 6 PM PHT in the browser.
  // Force the offset explicitly so the seed works regardless of
  // where the server runs.
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour - 8, minute, 0, 0);
  return d.toISOString();
}

function seedSubscribers(): Subscriber[] {
  const sources = ["site", "events", "newsletter-cta", "footer"];
  const seeds = [
    "rcalderon@mariposa.ph",
    "marco.villaluz@tessera.io",
    "j.pacheco@altavista.com.ph",
    "k.bautista@northwave.ph",
    "miguel.ramos@kapitalpartners.com",
    "celine.ngo@onestopretail.ph",
    "iansantos@nu-fairview.edu.ph",
    "vania.cruz@sunlifefoundation.com",
    "abby.lim@globe-impact.com",
    "grace.delosreyes@bpi.com",
    "h.tanjuatco@apc.ph",
    "lorenzo.cruz@aboitiz.com",
  ];
  return seeds.map((email, i) => ({
    id: `sub-seed-${i}`,
    email,
    source: sources[i % sources.length]!,
    created_at: daysFromNow(-30 + i * 2, 11, 0),
  }));
}

function seedBookings(clientUserId: string | null): Booking[] {
  return [
    {
      id: "bk-seed-1",
      type: "discovery",
      scheduled_at: daysFromNow(2, 10, 0),
      duration_minutes: 30,
      name: "Reyna Calderon",
      email: "rcalderon@mariposa.ph",
      organization: "Mariposa Group",
      notes: "Looking to scale leadership academy to a third cohort.",
      status: "confirmed",
      user_id: null,
      meeting_link: "https://meet.google.com/abc-defg-hij",
      meeting_provider: "meet",
      created_at: daysFromNow(-3, 14, 22),
    },
    {
      id: "bk-seed-2",
      type: "coaching",
      scheduled_at: daysFromNow(4, 14, 0),
      duration_minutes: 60,
      name: "Marcia Reyes",
      email: "client@mcps.test",
      organization: "Aboitiz Group",
      status: "confirmed",
      user_id: clientUserId,
      meeting_link: "https://zoom.us/j/8392384234",
      meeting_provider: "zoom",
      created_at: daysFromNow(-1, 9, 5),
    },
    {
      id: "bk-seed-3",
      type: "consult",
      scheduled_at: daysFromNow(6, 11, 30),
      duration_minutes: 45,
      name: "Marco Villaluz",
      email: "marco.villaluz@tessera.io",
      organization: "Tessera Tech",
      notes: "Mid-engagement check-in for the culture diagnostic.",
      status: "pending",
      user_id: null,
      created_at: daysFromNow(0, 8, 4),
    },
    {
      id: "bk-seed-4",
      type: "speaking",
      scheduled_at: daysFromNow(11, 15, 0),
      duration_minutes: 90,
      name: "Joana Pacheco",
      email: "j.pacheco@altavista.com.ph",
      organization: "Altavista Capital",
      notes: "Keynote at the Q3 town hall.",
      status: "pending",
      user_id: null,
      created_at: daysFromNow(0, 9, 12),
    },
    {
      id: "bk-seed-5",
      type: "coaching",
      scheduled_at: daysFromNow(-7, 14, 0),
      duration_minutes: 60,
      name: "Marcia Reyes",
      email: "client@mcps.test",
      organization: "Aboitiz Group",
      status: "completed",
      user_id: clientUserId,
      created_at: daysFromNow(-21, 14, 0),
    },
    {
      id: "bk-seed-6",
      type: "discovery",
      scheduled_at: daysFromNow(-14, 10, 0),
      duration_minutes: 30,
      name: "Lorenzo Cruz",
      email: "lorenzo.cruz@aboitiz.com",
      organization: "Aboitiz",
      status: "completed",
      user_id: null,
      created_at: daysFromNow(-30, 9, 0),
    },
  ];
}

/**
 * The same example availability as migration 018, for a fresh local
 * store: a few upcoming weekdays booked out and several more partly
 * taken, counted from today so they are never in the past. Plain blocks
 * rather than invented bookings — see the migration for why.
 */
function seedDemoScheduleBlocks(): ScheduleBlock[] {
  const plan: Record<number, (string | null)[]> = {
    2: ["08:00", "09:30", "10:00", "13:30", "15:00"],
    3: [null],
    5: ["08:00", "08:30", "09:00", "11:00", "11:30", "14:00", "14:30", "16:30"],
    7: [null],
    9: ["10:30", "13:00", "16:00"],
    11: [null],
    12: ["08:00", "08:30", "09:30", "10:00", "10:30", "11:00", "11:30",
         "13:00", "14:00", "14:30", "15:00", "16:00", "16:30"],
    14: ["13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30"],
  };
  const out: ScheduleBlock[] = [];
  const now = new Date().toISOString();
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  for (let n = 0; n < 14; ) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    n++;
    for (const time of plan[n] ?? []) {
      const date = ymd(d);
      out.push({
        id: `blk-demo-${date.replace(/-/g, "")}-${time ? time.replace(":", "") : "day"}`,
        date,
        time,
        reason: "Fully booked",
        created_by: "demo-seed",
        created_at: now,
      });
    }
  }
  return out;
}

function seedContactRequests(): ContactRequest[] {
  return [
    {
      id: "cr-seed-1",
      reason: "consult",
      name: "Karen Bautista",
      email: "k.bautista@northwave.ph",
      message:
        "Hi! We're a 60-person logistics firm and looking for someone to help us shape a leadership academy. Do you take engagements at our scale?",
      created_at: daysFromNow(0, 8, 14),
    },
    {
      id: "cr-seed-2",
      reason: "training",
      name: "Vania Cruz",
      email: "vania.cruz@sunlifefoundation.com",
      message:
        "We'd like to scope a feedback fluency workshop for ~30 senior managers. Can we get a proposal in the next two weeks?",
      created_at: daysFromNow(-1, 16, 32),
    },
    {
      id: "cr-seed-3",
      reason: "speaking",
      name: "Hannah Tanjuatco",
      email: "h.tanjuatco@apc.ph",
      message:
        "Inviting Coach Tina to keynote our annual people-leaders summit on November 12. Can we share the brief?",
      created_at: daysFromNow(-2, 11, 47),
    },
    {
      id: "cr-seed-4",
      reason: "media",
      name: "Iansantos",
      email: "iansantos@nu-fairview.edu.ph",
      message:
        "Hello! I'm writing for our school paper on local consultancies and would love to feature MCPS. Could we get 20 minutes for an interview?",
      created_at: daysFromNow(-4, 10, 0),
    },
    {
      id: "cr-seed-5",
      reason: "other",
      name: "Abby Lim",
      email: "abby.lim@globe-impact.com",
      message:
        "Curious about your coaching circles — is there a public cohort starting later this year?",
      created_at: daysFromNow(-6, 14, 22),
    },
  ];
}

function seedEnrollments(clientUserId: string): Enrollment[] {
  return [
    {
      id: "enr-seed-1",
      user_id: clientUserId,
      course_id: "first-time-manager",
      progress: 64,
      enrolled_at: daysFromNow(-21, 9, 0),
    },
    {
      id: "enr-seed-2",
      user_id: clientUserId,
      course_id: "rest-as-strategy",
      progress: 100,
      enrolled_at: daysFromNow(-45, 9, 0),
    },
    {
      id: "enr-seed-3",
      user_id: clientUserId,
      course_id: "the-feedback-fluency-lab",
      progress: 22,
      enrolled_at: daysFromNow(-7, 9, 0),
    },
  ];
}

/** Stamped on every auto-verified payment so the ledger names its source. */
export const AUTO_VERIFIER = "System · auto-verified";

function seedPayments(client: DemoUser): Payment[] {
  // Mirrors the seeded premium enrollments so the ledger and the
  // customer dashboard tell the same story. Both cleared on submission —
  // checkout auto-verifies, so nothing sits in limbo.
  const anchored: Payment[] = [
    {
      id: "pay-seed-1",
      user_id: client.id,
      course_id: "the-feedback-fluency-lab",
      amount: 1999,
      currency: "PHP",
      method: "gcash",
      reference: "GC7F2K9Q4M",
      status: "verified",
      description: "The Feedback Fluency Lab",
      payer_name: client.name,
      payer_email: client.email,
      reviewed_by: AUTO_VERIFIER,
      reviewed_at: daysFromNow(-7, 9, 58),
      created_at: daysFromNow(-7, 9, 58),
    },
    {
      id: "pay-seed-2",
      user_id: null,
      course_id: "coach-yourself-first",
      amount: 2499,
      currency: "PHP",
      method: "maya",
      reference: "MY1188X23B",
      status: "verified",
      description: "Coach Yourself First",
      payer_name: "Marco Villaluz",
      payer_email: "marco.villaluz@tessera.io",
      reviewed_by: AUTO_VERIFIER,
      reviewed_at: daysFromNow(0, 8, 41),
      created_at: daysFromNow(0, 8, 41),
    },
  ];

  return [...anchored, ...seedLedgerHistory()];
}

/**
 * Six months of believable transaction history.
 *
 * The finance console is only convincing if it has a ledger to work on:
 * trend lines need months, the method mix needs both rails, and the
 * reconciliation queue needs a realistic backlog. Everything is derived
 * from a fixed table (no randomness) so the numbers are stable across
 * reloads and match between the dashboard, reports, and CSV export.
 */
function seedLedgerHistory(): Payment[] {
  type Spec = {
    /** Days ago the customer submitted. */
    ago: number;
    hour: number;
    minute: number;
    amount: number;
    method: PaymentMethod;
    status: PaymentStatus;
    description: string;
    payer_name: string;
    payer_email: string;
    course_id?: string;
    booking_id?: string;
    notes?: string;
  };

  const specs: Spec[] = [
    // ─── Today and yesterday ───────────────────────────────────────────
    { ago: 0, hour: 14, minute: 6, amount: 3500, method: "gcash", status: "verified",
      description: "HR/OD consult — 90 min", booking_id: "bk-seed-3",
      payer_name: "Grace De los Reyes", payer_email: "grace.delosreyes@bpi.com" },
    { ago: 1, hour: 9, minute: 22, amount: 3999, method: "maya", status: "verified",
      description: "Culture That's Real", course_id: "culture-thats-real",
      payer_name: "Celine Ngo", payer_email: "celine.ngo@onestopretail.ph" },
    { ago: 1, hour: 16, minute: 48, amount: 2299, method: "gcash", status: "verified",
      description: "Career Pivot Clinic", course_id: "career-pivot-clinic",
      payer_name: "Ian Santos", payer_email: "iansantos@nu-fairview.edu.ph" },
    { ago: 2, hour: 11, minute: 3, amount: 2500, method: "gcash", status: "verified",
      description: "1:1 coaching — 60 min",
      payer_name: "Abby Lim", payer_email: "abby.lim@globe-impact.com" },

    // ─── Recent ────────────────────────────────────────────────────────
    { ago: 3, hour: 10, minute: 14, amount: 3499, method: "gcash", status: "verified",
      description: "People-First Leadership", course_id: "people-first-leadership",
      payer_name: "Reyna Calderon", payer_email: "rcalderon@mariposa.ph" },
    { ago: 4, hour: 13, minute: 37, amount: 2500, method: "maya", status: "verified",
      description: "1:1 coaching — 60 min",
      payer_name: "Karen Bautista", payer_email: "k.bautista@northwave.ph" },
    { ago: 6, hour: 8, minute: 55, amount: 1999, method: "gcash", status: "verified",
      description: "The Feedback Fluency Lab", course_id: "the-feedback-fluency-lab",
      payer_name: "Hannah Tanjuatco", payer_email: "h.tanjuatco@apc.ph",
      notes: "Matched to the Jul 21 GCash statement, line 14." },
    { ago: 8, hour: 15, minute: 12, amount: 3999, method: "maya", status: "verified",
      description: "Culture That's Real", course_id: "culture-thats-real",
      payer_name: "Lorenzo Cruz", payer_email: "lorenzo.cruz@aboitiz.com" },
    { ago: 11, hour: 9, minute: 40, amount: 3500, method: "gcash", status: "verified",
      description: "HR/OD consult — 90 min",
      payer_name: "Miguel Ramos", payer_email: "miguel.ramos@kapitalpartners.com" },
    { ago: 13, hour: 17, minute: 26, amount: 2299, method: "maya", status: "verified",
      description: "Career Pivot Clinic", course_id: "career-pivot-clinic",
      payer_name: "Vania Cruz", payer_email: "vania.cruz@sunlifefoundation.com" },
    { ago: 16, hour: 11, minute: 9, amount: 2499, method: "gcash", status: "verified",
      description: "Coach Yourself First", course_id: "coach-yourself-first",
      payer_name: "Joana Pacheco", payer_email: "j.pacheco@altavista.com.ph" },
    { ago: 19, hour: 14, minute: 51, amount: 2500, method: "gcash", status: "verified",
      description: "1:1 coaching — 60 min",
      payer_name: "Marco Villaluz", payer_email: "marco.villaluz@tessera.io",
      notes: "Client rescheduled twice — session finally held on the third booking." },
    { ago: 22, hour: 10, minute: 2, amount: 3499, method: "maya", status: "verified",
      description: "People-First Leadership", course_id: "people-first-leadership",
      payer_name: "Celine Ngo", payer_email: "celine.ngo@onestopretail.ph" },
    { ago: 25, hour: 16, minute: 33, amount: 3500, method: "gcash", status: "verified",
      description: "HR/OD consult — 90 min",
      payer_name: "Grace De los Reyes", payer_email: "grace.delosreyes@bpi.com" },

    // ─── Last month ────────────────────────────────────────────────────
    { ago: 33, hour: 9, minute: 18, amount: 1999, method: "gcash", status: "verified",
      description: "The Feedback Fluency Lab", course_id: "the-feedback-fluency-lab",
      payer_name: "Karen Bautista", payer_email: "k.bautista@northwave.ph" },
    { ago: 37, hour: 13, minute: 44, amount: 2499, method: "maya", status: "verified",
      description: "Coach Yourself First", course_id: "coach-yourself-first",
      payer_name: "Abby Lim", payer_email: "abby.lim@globe-impact.com" },
    { ago: 41, hour: 8, minute: 27, amount: 2500, method: "gcash", status: "verified",
      description: "1:1 coaching — 60 min",
      payer_name: "Hannah Tanjuatco", payer_email: "h.tanjuatco@apc.ph" },
    { ago: 44, hour: 15, minute: 55, amount: 3999, method: "gcash", status: "verified",
      description: "Culture That's Real", course_id: "culture-thats-real",
      payer_name: "Ian Santos", payer_email: "iansantos@nu-fairview.edu.ph",
      notes: "Paid on behalf of the NU Fairview cohort — invoice raised separately." },
    { ago: 48, hour: 11, minute: 31, amount: 3499, method: "maya", status: "verified",
      description: "People-First Leadership", course_id: "people-first-leadership",
      payer_name: "Lorenzo Cruz", payer_email: "lorenzo.cruz@aboitiz.com" },
    { ago: 52, hour: 10, minute: 7, amount: 3500, method: "gcash", status: "verified",
      description: "HR/OD consult — 90 min",
      payer_name: "Reyna Calderon", payer_email: "rcalderon@mariposa.ph" },

    // ─── Two to six months back — enough for the trend + reports ───────
    { ago: 61, hour: 14, minute: 20, amount: 2299, method: "gcash", status: "verified",
      description: "Career Pivot Clinic", course_id: "career-pivot-clinic",
      payer_name: "Miguel Ramos", payer_email: "miguel.ramos@kapitalpartners.com" },
    { ago: 66, hour: 9, minute: 49, amount: 2500, method: "maya", status: "verified",
      description: "1:1 coaching — 60 min",
      payer_name: "Vania Cruz", payer_email: "vania.cruz@sunlifefoundation.com" },
    { ago: 72, hour: 16, minute: 11, amount: 1999, method: "gcash", status: "verified",
      description: "The Feedback Fluency Lab", course_id: "the-feedback-fluency-lab",
      payer_name: "Joana Pacheco", payer_email: "j.pacheco@altavista.com.ph" },
    { ago: 79, hour: 11, minute: 38, amount: 3999, method: "maya", status: "verified",
      description: "Culture That's Real", course_id: "culture-thats-real",
      payer_name: "Grace De los Reyes", payer_email: "grace.delosreyes@bpi.com" },
    { ago: 86, hour: 10, minute: 25, amount: 3500, method: "gcash", status: "verified",
      description: "HR/OD consult — 90 min",
      payer_name: "Celine Ngo", payer_email: "celine.ngo@onestopretail.ph" },
    { ago: 94, hour: 13, minute: 2, amount: 2499, method: "gcash", status: "verified",
      description: "Coach Yourself First", course_id: "coach-yourself-first",
      payer_name: "Karen Bautista", payer_email: "k.bautista@northwave.ph",
      notes: "Reference confirmed against the Apr 24 statement." },
    { ago: 103, hour: 15, minute: 17, amount: 3499, method: "maya", status: "verified",
      description: "People-First Leadership", course_id: "people-first-leadership",
      payer_name: "Abby Lim", payer_email: "abby.lim@globe-impact.com" },
    { ago: 112, hour: 9, minute: 6, amount: 2500, method: "gcash", status: "verified",
      description: "1:1 coaching — 60 min",
      payer_name: "Lorenzo Cruz", payer_email: "lorenzo.cruz@aboitiz.com" },
    { ago: 124, hour: 14, minute: 43, amount: 2299, method: "gcash", status: "verified",
      description: "Career Pivot Clinic", course_id: "career-pivot-clinic",
      payer_name: "Hannah Tanjuatco", payer_email: "h.tanjuatco@apc.ph" },
    { ago: 139, hour: 10, minute: 58, amount: 1999, method: "maya", status: "verified",
      description: "The Feedback Fluency Lab", course_id: "the-feedback-fluency-lab",
      payer_name: "Ian Santos", payer_email: "iansantos@nu-fairview.edu.ph" },
    { ago: 156, hour: 16, minute: 29, amount: 3999, method: "gcash", status: "verified",
      description: "Culture That's Real", course_id: "culture-thats-real",
      payer_name: "Reyna Calderon", payer_email: "rcalderon@mariposa.ph" },
  ];

  return specs.map((s, i) => {
    // Payments clear instantly at checkout, so the verification
    // timestamp is the submission itself.
    const created_at = daysFromNow(-s.ago, s.hour, s.minute);

    return {
      id: `pay-seed-h${i + 1}`,
      user_id: null,
      course_id: s.course_id ?? null,
      booking_id: s.booking_id ?? null,
      amount: s.amount,
      currency: "PHP",
      method: s.method,
      // Reference prefixes match the rail so the ledger scans naturally.
      reference: `${s.method === "gcash" ? "GC" : "MY"}${(
        (i + 3) * 7919
      )
        .toString(36)
        .toUpperCase()
        .padStart(6, "0")}${String(s.ago).padStart(3, "0")}`,
      status: s.status,
      description: s.description,
      payer_name: s.payer_name,
      payer_email: s.payer_email,
      notes: s.notes,
      reviewed_by: AUTO_VERIFIER,
      reviewed_at: created_at,
      created_at,
    } satisfies Payment;
  });
}

/** Two invoices on the first active lead, so the surface isn't empty. */
function seedInvoices(leads: ProjectLead[]): Invoice[] {
  const lead = leads.find((l) => l.status === "active");
  if (!lead) return [];

  const base = {
    lead_id: lead.id,
    lead_title: lead.title,
    customer_name: lead.customerName,
    customer_email: lead.customerEmail,
    organization: lead.organization,
    currency: "PHP",
    created_by: "Joana Marquez",
  };

  // The demo client's own engagement, so signing in as them shows a live
  // payment plan with a balance to settle rather than an empty page.
  const clientEmail = SEED_ACCOUNTS.find((a) => a.role === "client")?.email;
  const clientLead = clientEmail
    ? leads.find(
        (l) => l.customerEmail.toLowerCase() === clientEmail.toLowerCase(),
      )
    : undefined;

  const clientInvoice: Invoice[] = clientLead
    ? [
        {
          id: "inv-seed-3",
          number: "INV-2026-0003",
          lead_id: clientLead.id,
          lead_title: clientLead.title,
          customer_name: clientLead.customerName,
          customer_email: clientLead.customerEmail,
          organization: clientLead.organization,
          currency: "PHP",
          created_by: "Joana Marquez",
          // Time & materials: hours billed at a rate, plus a fixed
          // deliverable. Shows both line-item shapes on one document.
          items: [
            {
              description: "Executive coaching — Senior Consultant",
              quantity: 40,
              unit_amount: 3_500,
              unit: "hour" as const,
            },
            {
              description: "360 assessment & debrief",
              quantity: 6,
              unit_amount: 6_000,
            },
          ],
          subtotal: 40 * 3_500 + 6 * 6_000, // ₱176,000
          vat_rate: 0.12,
          amount: Math.round((40 * 3_500 + 6 * 6_000) * 1.12), // ₱197,120
          installments: [
            {
              id: "inv-seed-3-a",
              label: "Downpayment (50%)",
              amount: 98_560,
              due_at: daysFromNow(-9, 9, 0),
            },
            {
              id: "inv-seed-3-b",
              label: "Balance on completion (50%)",
              amount: 98_560,
              due_at: daysFromNow(21, 9, 0),
            },
          ],
          status: "sent",
          issued_at: daysFromNow(-16, 9, 0),
          due_at: daysFromNow(21, 9, 0),
          paid_at: null,
          notes: "Half on signing, half on completion of the eighth session.",
        },
      ]
    : [];

  const first = 85_000 + 12 * 4_500;      // ₱139,000
  const second = 6 * 32_000 + 24 * 1_200; // ₱220,800

  return [
    {
      ...base,
      id: "inv-seed-1",
      number: "INV-2026-0001",
      items: [
        { description: "Discovery & diagnostic workshop", quantity: 1, unit_amount: 85_000 },
        { description: "Stakeholder interviews", quantity: 12, unit_amount: 4_500 },
      ],
      // Issued before the firm registered for VAT — no tax line, and
      // reading it back must never add one retroactively.
      subtotal: first,
      vat_rate: 0,
      amount: first,
      installments: [
        {
          id: "inv-seed-1-a",
          label: "Downpayment (50%)",
          amount: first / 2,
          due_at: daysFromNow(-53, 9, 0),
        },
        {
          id: "inv-seed-1-b",
          label: "Balance on completion (50%)",
          amount: first / 2,
          due_at: daysFromNow(-28, 9, 0),
        },
      ],
      status: "paid",
      issued_at: daysFromNow(-58, 9, 0),
      due_at: daysFromNow(-28, 9, 0),
      paid_at: daysFromNow(-33, 14, 20),
      notes: "Settled in two tranches by bank transfer.",
    },
    {
      ...base,
      id: "inv-seed-2",
      number: "INV-2026-0002",
      items: [
        { description: "Cohort 1 facilitation — 6 sessions", quantity: 6, unit_amount: 32_000 },
        { description: "Materials & workbooks", quantity: 24, unit_amount: 1_200 },
      ],
      subtotal: second,
      vat_rate: 0,
      amount: second,
      installments: [
        {
          id: "inv-seed-2-a",
          label: "Downpayment (40%)",
          amount: 88_320,
          due_at: daysFromNow(-5, 10, 30),
        },
        {
          id: "inv-seed-2-b",
          label: "Mid-programme (30%)",
          amount: 66_240,
          due_at: daysFromNow(18, 10, 30),
        },
        {
          id: "inv-seed-2-c",
          label: "On completion (30%)",
          amount: 66_240,
          due_at: daysFromNow(46, 10, 30),
        },
      ],
      status: "sent",
      issued_at: daysFromNow(-12, 10, 30),
      due_at: daysFromNow(46, 10, 30),
      paid_at: null,
      notes: "Three-tranche plan. PO reference MAR-2026-114.",
    },
    ...clientInvoice,
  ];
}

/**
 * The money already received against the seeded invoices.
 *
 * Deliberately mixed: the first engagement settled by bank transfer, the
 * second took its downpayment in cash and was keyed in by the
 * accountant. That's the split the console has to handle, so the demo
 * data shows both from the first run — one invoice clear, one carrying a
 * live balance.
 */
function seedInvoicePayments(invoices: Invoice[]): Payment[] {
  const out: Payment[] = [];

  const settle = (
    invoice: Invoice | undefined,
    installmentIdx: number,
    spec: {
      id: string;
      method: PaymentMethod;
      reference: string;
      at: string;
      recorded_by: string;
      notes?: string;
    },
  ) => {
    const tranche = invoice?.installments[installmentIdx];
    if (!invoice || !tranche) return;
    out.push({
      id: spec.id,
      user_id: null,
      course_id: null,
      booking_id: null,
      invoice_id: invoice.id,
      installment_id: tranche.id,
      amount: tranche.amount,
      currency: "PHP",
      method: spec.method,
      reference: spec.reference,
      status: "verified",
      description: `${invoice.number} — ${tranche.label}`,
      payer_name: invoice.customer_name,
      payer_email: invoice.customer_email,
      notes: spec.notes,
      reviewed_by: spec.recorded_by,
      reviewed_at: spec.at,
      created_at: spec.at,
    });
  };

  const [one, two, three] = invoices;

  settle(one, 0, {
    id: "pay-inv-1a",
    method: "bank_transfer",
    reference: "BPI-449021",
    at: daysFromNow(-52, 11, 5),
    recorded_by: "Joana Marquez",
  });
  settle(one, 1, {
    id: "pay-inv-1b",
    method: "bank_transfer",
    reference: "BPI-461877",
    at: daysFromNow(-33, 14, 20),
    recorded_by: "Joana Marquez",
  });
  settle(two, 0, {
    id: "pay-inv-2a",
    method: "cash",
    reference: "OR-2026-0188",
    at: daysFromNow(-4, 15, 40),
    recorded_by: "Joana Marquez",
    notes: "Handed over at the kickoff session. OR issued on the spot.",
  });
  // The demo client paid their downpayment online — so their billing
  // page opens with one tranche settled and one still to pay.
  settle(three, 0, {
    id: "pay-inv-3a",
    method: "gcash",
    reference: "GC5521PLQ8",
    at: daysFromNow(-9, 9, 12),
    recorded_by: AUTO_VERIFIER,
  });

  return out;
}

/**
 * Derives the opening audit log from the seeded ledger and leads.
 *
 * Written from the same source data rather than hand-authored, so the
 * log can never claim something the ledger doesn't show.
 */
function seedAuditLog(
  payments: Payment[],
  leads: ProjectLead[],
): AuditEvent[] {
  const events: AuditEvent[] = [];

  for (const p of payments) {
    events.push({
      id: `audit-pay-${p.id}`,
      at: p.created_at,
      actor_name: "System",
      actor_role: "system",
      action: "payment.recorded",
      entity_kind: "payment",
      entity_id: p.id,
      summary: `${p.method === "maya" ? "Maya" : "GCash"} payment of ₱${p.amount.toLocaleString()} auto-verified for ${p.description ?? "a purchase"}.`,
      amount: p.amount,
      meta: {
        reference: p.reference,
        payer: p.payer_name ?? "Guest",
        method: p.method,
      },
    });

    if (p.notes) {
      events.push({
        id: `audit-note-${p.id}`,
        at: p.created_at,
        actor_name: "Joana Marquez",
        actor_email: "accountant@mcps.test",
        actor_role: "accountant",
        action: "payment.note_added",
        entity_kind: "payment",
        entity_id: p.id,
        summary: `Annotated ${p.reference} (₱${p.amount.toLocaleString()}).`,
        meta: { reference: p.reference, note: p.notes.slice(0, 200) },
      });
    }
  }

  for (const lead of leads) {
    events.push({
      id: `audit-lead-${lead.id}`,
      at: lead.startedAt,
      actor_name: lead.owner,
      actor_role: "admin",
      action: "lead.created",
      entity_kind: "lead",
      entity_id: lead.id,
      summary: `Opened project lead “${lead.title}” for ${lead.organization}.`,
      meta: { customer: lead.customerName },
    });

    for (const doc of lead.docs) {
      events.push({
        id: `audit-doc-${doc.id}`,
        at: doc.uploadedAt,
        actor_name: doc.uploadedBy,
        actor_role: "admin",
        action: "lead.document_attached",
        entity_kind: "document",
        entity_id: doc.id,
        summary: `Attached ${docLabel(doc) === "other" ? "document" : docLabel(doc)} “${doc.name}” to ${lead.title}.`,
        meta: { lead_id: lead.id, size: doc.size, label: docLabel(doc) },
      });
    }
  }

  return events.sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  );
}

function seedPublicEventRegistrations(): EventRegistration[] {
  const samples: Array<Pick<EventRegistration, "name" | "email" | "organization">> = [
    { name: "Reyna Calderon", email: "rcalderon@mariposa.ph", organization: "Mariposa Group" },
    { name: "Marco Villaluz", email: "marco.villaluz@tessera.io", organization: "Tessera Tech" },
    { name: "Joana Pacheco", email: "j.pacheco@altavista.com.ph", organization: "Altavista Capital" },
    { name: "Karen Bautista", email: "k.bautista@northwave.ph", organization: "NorthWave Logistics" },
    { name: "Miguel Ramos", email: "miguel.ramos@kapitalpartners.com", organization: "Kapital Partners" },
    { name: "Celine Ngo", email: "celine.ngo@onestopretail.ph", organization: "OneStop Retail" },
    { name: "Hannah Tanjuatco", email: "h.tanjuatco@apc.ph", organization: "APC" },
    { name: "Lorenzo Cruz", email: "lorenzo.cruz@aboitiz.com", organization: "Aboitiz" },
    { name: "Grace De los Reyes", email: "grace.delosreyes@bpi.com", organization: "BPI" },
    { name: "Abby Lim", email: "abby.lim@globe-impact.com", organization: "Globe Impact" },
    { name: "Vania Cruz", email: "vania.cruz@sunlifefoundation.com", organization: "Sun Life Foundation" },
    { name: "Ian Santos", email: "iansantos@nu-fairview.edu.ph", organization: "NU Fairview" },
  ];

  // Distribute the sample registrants across the three webinars.
  const eventSlugs = [
    "individual-contributor-people-manager",
    "personal-leadership",
    "leading-teams",
  ];

  return samples.map((s, i) => ({
    id: `evr-public-${i}`,
    event_slug: eventSlugs[i % eventSlugs.length]!,
    email: s.email.toLowerCase(),
    name: s.name,
    organization: s.organization,
    user_id: null,
    created_at: daysFromNow(-12 + i, 9 + (i % 6), (i * 11) % 60),
  }));
}

function seedEventRegistrations(client: DemoUser): EventRegistration[] {
  return [
    {
      id: "evr-seed-1",
      event_slug: "personal-leadership",
      email: client.email,
      name: client.name,
      organization: client.organization,
      user_id: client.id,
      created_at: daysFromNow(-9, 13, 18),
    },
    {
      id: "evr-seed-2",
      event_slug: "leading-teams",
      email: client.email,
      name: client.name,
      organization: client.organization,
      user_id: client.id,
      created_at: daysFromNow(-3, 11, 5),
    },
  ];
}

/**
 * A signed contract on a seeded engagement.
 *
 * Every active sample lead carries one, because "contract → invoice →
 * payment" is the story the finance console exists to tell and it
 * can't be demonstrated from a lead that has no contract on it. No
 * bytes attached — the console labels those as samples rather than
 * offering a download that would fail.
 */
function seedContract(
  id: string,
  org: string,
  uploadedAt: string,
): ProjectLeadDoc {
  return {
    id,
    name: `Signed contract — ${org}.pdf`,
    size: "2.1 MB",
    byte_size: 2_202_009,
    kind: "pdf",
    label: "contract",
    mime_type: "application/pdf",
    uploadedAt,
    uploadedBy: "Joana Marquez",
  };
}

/**
 * Build a meeting plan for a seeded engagement.
 *
 * `spec` is one entry per session, in order. `day` is days from now, so
 * the demo data stays plausible whenever it's built rather than drifting
 * into the past. A session with no `day` is planned but unbooked, which
 * is the state the console most needs to show.
 */
function seedMeetings(
  leadId: string,
  spec: Array<{
    day?: number;
    hour?: number;
    attendance?: MeetingAttendance;
    title?: string;
    replacesSeq?: number;
  }>,
): Meeting[] {
  return spec.map((s, i) => {
    const seq = i + 1;
    const scheduledAt = s.day === undefined ? null : daysFromNow(s.day, s.hour ?? 10);
    return {
      id: `${leadId}-m${seq}`,
      leadId,
      seq,
      title: s.title ?? "",
      scheduledAt,
      attendance: s.attendance ?? null,
      attendanceMarkedAt: s.attendance ? daysFromNow((s.day ?? 0) + 1, 9) : null,
      attendanceMarkedBy: s.attendance ? "Coach Tina Sioson" : null,
      replacesMeetingId: s.replacesSeq ? `${leadId}-m${s.replacesSeq}` : null,
      minutes: null,
      aiSummary: null,
      minutesLocked: false,
      createdAt: daysFromNow(-60, 9),
    };
  });
}

function seedProjectLeads(): ProjectLead[] {
  return [
    {
      id: "lead-mariposa-leadership",
      title: "Mariposa Group · Leadership academy rollout",
      customerName: "Reyna Calderon",
      customerEmail: "rcalderon@mariposa.ph",
      organization: "Mariposa Group",
      owner: "Coach Tina Sioson",
      status: "active",
      startedAt: "2026-04-12T09:00:00+08:00",
      summary:
        "Six-month leadership academy for 24 frontline managers. Cohort one underway, second cohort scoping in progress.",
      docs: [
        seedContract("doc-c1", "Mariposa Group", "2026-04-12T09:20:00+08:00"),
        { id: "doc-1", name: "Cohort 1 — Kickoff brief.pdf", size: "1.8 MB", byte_size: 1_881_088, kind: "pdf", mime_type: "application/pdf", uploadedAt: "2026-04-14T10:14:00+08:00", uploadedBy: "Coach Tina" },
        { id: "doc-2", name: "Module 1 deck — Coaching foundations.pptx", size: "12.4 MB", byte_size: 13_002_752, kind: "slide", mime_type: "application/vnd.openxmlformats-officedocument.presentationml.presentation", uploadedAt: "2026-04-21T15:02:00+08:00", uploadedBy: "Coach Tina" },
        { id: "doc-3", name: "Pulse survey — wave 1 results.xlsx", size: "640 KB", byte_size: 655_360, kind: "sheet", mime_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", uploadedAt: "2026-05-02T08:30:00+08:00", uploadedBy: "Coach Tina" },
      ],
      // The interesting case: a missed session, and a replacement added
      // to make the contracted ten deliverable. 4 of 10 delivered.
      contractedMeetings: 10,
      meetings: seedMeetings("lead-mariposa-leadership", [
        { day: -48, attendance: "present", title: "Kickoff & diagnostics" },
        { day: -34, attendance: "present", title: "Module 1 — Coaching foundations" },
        { day: -20, attendance: "no_show" },
        { day: -12, attendance: "present", title: "Module 2 — Feedback" },
        { day: -4, attendance: "present" },
        { day: 9 },
        { day: 23 },
        {},
        {},
        {},
        { replacesSeq: 3, title: "Replacement for missed session 3" },
      ]),
    },
    {
      id: "lead-tessera-culture",
      title: "Tessera Tech · Culture diagnostic",
      customerName: "Marco Villaluz",
      customerEmail: "marco.villaluz@tessera.io",
      organization: "Tessera Tech",
      owner: "Coach Tina Sioson",
      status: "active",
      startedAt: "2026-04-28T09:00:00+08:00",
      summary:
        "Eight-week culture diagnostic across product + engineering. Listening sessions wrapping; report due end of June.",
      docs: [
        seedContract("doc-c2", "Tessera Tech", "2026-05-04T14:05:00+08:00"),
        { id: "doc-4", name: "Listening sessions — synthesis.docx", size: "320 KB", byte_size: 327_680, kind: "doc", mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", uploadedAt: "2026-05-06T11:48:00+08:00", uploadedBy: "Coach Tina" },
        { id: "doc-5", name: "Anonymized quote bank.xlsx", size: "210 KB", byte_size: 215_040, kind: "sheet", mime_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", uploadedAt: "2026-05-08T16:21:00+08:00", uploadedBy: "Coach Tina" },
      ],
      // Nearly done and clean — 5 of 6, nothing missed.
      contractedMeetings: 6,
      meetings: seedMeetings("lead-tessera-culture", [
        { day: -40, attendance: "present", title: "Scoping" },
        { day: -31, attendance: "present", title: "Listening session — Product" },
        { day: -24, attendance: "present", title: "Listening session — Engineering" },
        { day: -15, attendance: "present" },
        { day: -6, attendance: "present" },
        { day: 11, title: "Findings readout" },
      ]),
    },
    {
      id: "lead-aboitiz-coaching-circle",
      title: "Aboitiz · Senior leaders coaching circle",
      customerName: "Marcia Reyes",
      customerEmail: "client@mcps.test",
      organization: "Aboitiz Group",
      owner: "Coach Tina Sioson",
      status: "active",
      startedAt: "2026-04-01T09:00:00+08:00",
      summary:
        "12-week coaching circle for 8 senior leaders. Bi-weekly group calls plus one private 1:1 each.",
      docs: [
        seedContract("doc-c3", "Aboitiz Group", "2026-04-01T11:40:00+08:00"),
        { id: "doc-7", name: "Welcome packet — Cohort 1.pdf", size: "1.1 MB", byte_size: 1_153_434, kind: "pdf", mime_type: "application/pdf", uploadedAt: "2026-04-02T09:30:00+08:00", uploadedBy: "Coach Tina" },
        { id: "doc-8", name: "Reflection prompts — Weeks 1-4.docx", size: "180 KB", byte_size: 184_320, kind: "doc", mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", uploadedAt: "2026-04-09T10:14:00+08:00", uploadedBy: "Coach Tina" },
      ],
      // This one belongs to client@mcps.test — it's what the customer
      // dashboard will show, so it's the plan worth looking at there.
      contractedMeetings: 8,
      meetings: seedMeetings("lead-aboitiz-coaching-circle", [
        { day: -52, attendance: "present", title: "Circle opening" },
        { day: -38, attendance: "present" },
        { day: -25, attendance: "present" },
        { day: -11, attendance: "present" },
        { day: 4, title: "1:1 round" },
        { day: 18 },
        {},
        {},
      ]),
    },
    {
      id: "lead-altavista-feedback",
      title: "Altavista Capital · Feedback fluency workshops",
      customerName: "Joana Pacheco",
      customerEmail: "j.pacheco@altavista.com.ph",
      organization: "Altavista Capital",
      owner: "Coach Tina Sioson",
      status: "draft",
      startedAt: "2026-05-04T09:00:00+08:00",
      summary:
        "Three half-day workshops for senior managers. Proposal sent; awaiting countersigned SOW.",
      docs: [
        { id: "doc-6", name: "Proposal — Feedback fluency Q3.pdf", size: "920 KB", byte_size: 942_080, kind: "pdf", mime_type: "application/pdf", uploadedAt: "2026-05-04T17:08:00+08:00", uploadedBy: "Coach Tina" },
      ],
      // No countersigned contract, so no agreed session count and no
      // plan. Deliberately left at zero: this is the state the console
      // has to handle without inventing a denominator.
      contractedMeetings: 0,
      meetings: [],
    },
  ];
}

function seedNewsletterComments(): NewsletterComment[] {
  return [
    {
      id: "cmt-seed-1",
      post_slug: "the-quiet-collapse-of-engagement",
      author_name: "Mariel D.",
      body:
        "The bit about quiet quitting being a *symptom* — not the disease — landed hard. Forwarding this to my whole leadership team.",
      created_at: daysFromNow(-12, 16, 22),
    },
    {
      id: "cmt-seed-2",
      post_slug: "the-quiet-collapse-of-engagement",
      author_name: "Patrick A.",
      body:
        "Started doing 1:1 check-ins differently after reading this. The 'what's costing you energy?' question alone has changed the tone of every conversation.",
      created_at: daysFromNow(-10, 9, 14),
    },
    {
      id: "cmt-seed-3",
      post_slug: "feedback-isnt-a-sandwich",
      author_name: "Joana R.",
      body:
        "Saved this for the next time I have to coach a senior manager out of the feedback-sandwich habit. Concise, kind, and clearly written.",
      created_at: daysFromNow(-7, 11, 8),
    },
    {
      id: "cmt-seed-4",
      post_slug: "rest-isnt-a-reward",
      author_name: "Karen B.",
      body:
        "Sharing this with our entire HR team during our planning retreat. Thank you, Coach Tina.",
      created_at: daysFromNow(-4, 18, 30),
    },
  ];
}

function seedNotifications(clientUserId: string | null): Notification[] {
  return [
    {
      id: "nt-seed-1",
      user_id: null,
      kind: "general",
      title: "New inquiry from Karen Bautista",
      body: "Logistics firm asking about an engagement. Filed under Inquiries.",
      href: "/admin/contacts",
      created_at: daysFromNow(0, 8, 14),
    },
    {
      id: "nt-seed-2",
      user_id: null,
      kind: "booking_confirmed",
      title: "Booking confirmed — Reyna Calderon (Mariposa)",
      body: "Discovery call locked in for Wednesday.",
      href: "/admin/bookings",
      created_at: daysFromNow(-1, 9, 5),
    },
    {
      id: "nt-seed-3",
      user_id: null,
      kind: "event_registered",
      title: "12 new event registrations",
      body: "Rest as Strategy panel — capacity 78% filled.",
      href: "/admin/events",
      created_at: daysFromNow(-2, 13, 0),
    },
    {
      id: "nt-seed-4",
      user_id: clientUserId,
      kind: "session_link_ready",
      title: "Your session link is ready",
      body: "Coaching call with Coach Tina in 2 days.",
      href: "/dashboard",
      created_at: daysFromNow(-1, 9, 5),
    },
    {
      id: "nt-seed-5",
      user_id: null,
      kind: "general",
      title: "Newsletter draft saved",
      body: "Field Notes #18 — ready for review.",
      href: "/admin/newsletter/new",
      created_at: daysFromNow(-3, 17, 22),
    },
  ];
}

/** Read tolerates older shapes from before users / event_registrations existed. */
function normalizeStore(s: Partial<FileShape>): FileShape {
  const users = s.users && s.users.length > 0 ? s.users : seedUsers();
  // Top up missing seed accounts (e.g., if a new role was added later).
  for (const seed of SEED_ACCOUNTS) {
    if (!users.some((u) => u.email === seed.email)) {
      users.push({
        id: `seed-${seed.role}-${Buffer.from(seed.email).toString("hex").slice(0, 8)}`,
        email: seed.email,
        name: seed.name,
        organization: seed.organization,
        password_hash: hashPassword(seed.password),
        role: seed.role,
        created_at: new Date().toISOString(),
      });
    }
  }
  const payments = s.payments ?? [];
  // Leads written before the meeting plan existed have neither field.
  // Left alone they'd read back as undefined and every `.meetings.find`
  // would throw, so they're backfilled to the same "not established yet"
  // state a brand-new lead starts in.
  const project_leads = (
    s.project_leads && s.project_leads.length > 0
      ? s.project_leads
      : seedProjectLeads()
  ).map((l) => ({
    ...l,
    contractedMeetings: l.contractedMeetings ?? 0,
    meetings: l.meetings ?? [],
  }));

  return {
    users,
    subscribers: s.subscribers ?? [],
    bookings: s.bookings ?? [],
    schedule_blocks: s.schedule_blocks ?? [],
    contact_requests: s.contact_requests ?? [],
    enrollments: s.enrollments ?? [],
    event_registrations: s.event_registrations ?? [],
    payments,
    notifications: s.notifications ?? [],
    project_leads,
    newsletter_drafts: s.newsletter_drafts ?? [],
    invoices: s.invoices ?? seedInvoices(project_leads),
    newsletter_comments:
      s.newsletter_comments && s.newsletter_comments.length > 0
        ? s.newsletter_comments
        : seedNewsletterComments(),
    // A store written before the audit log existed has no history — derive
    // it from what's on disk so the log is never mysteriously empty.
    audit_log:
      s.audit_log && s.audit_log.length > 0
        ? s.audit_log
        : seedAuditLog(payments, project_leads),
    // Spread over the defaults rather than replacing them, so a store
    // written before a switch existed adopts that switch's default
    // instead of reading back as undefined.
    settings: { ...defaultSettings(), ...(s.settings ?? {}) },
    managed_courses: s.managed_courses ?? [],
    course_delivery: s.course_delivery ?? {},
    console_events: s.console_events ?? [],
    project_participants: s.project_participants ?? [],
    project_courses: s.project_courses ?? [],
    session_checkins: s.session_checkins ?? [],
    payment_channels: s.payment_channels,
    course_feedback: s.course_feedback,
  };
}

async function readFileStore(): Promise<FileShape> {
  if (isServerlessRuntime) {
    if (!memoryStore) memoryStore = emptyStore();
    return memoryStore;
  }
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    return normalizeStore(JSON.parse(raw) as Partial<FileShape>);
  } catch {
    return emptyStore();
  }
}

async function writeFileStore(data: FileShape): Promise<void> {
  if (isServerlessRuntime) {
    memoryStore = data;
    return;
  }
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch (err) {
    // Read-only filesystem — switch to in-memory and warn once.
    console.warn("[store] filesystem not writable; falling back to memory:", err);
    memoryStore = data;
  }
}

function uuid(): string {
  // Avoid pulling 'crypto' to keep edge-compat broad; fall back if needed.
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  );
}

/* ─── API: Subscribers ───────────────────────────────────────────────── */

export const Subscribers = {
  async has(email: string): Promise<boolean> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("subscribers")
        .select("id")
        .eq("email", email)
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    }
    const data = await readFileStore();
    return data.subscribers.some((s) => s.email === email);
  },

  async add(
    email: string,
    source = "site",
    name?: string | null,
  ): Promise<{ ok: true; alreadyExists: boolean }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      // Checked first rather than upserted blind: an upsert reported every
      // click as a new subscriber and overwrote where they first came from,
      // and the admin's activity feed would announce the same person
      // subscribing every time they pressed the button.
      if (await this.has(email)) return { ok: true, alreadyExists: true };
      let { error } = await sb.from("subscribers").insert({ email, source, name: name ?? null });
      // Before migration 019 there is no name column. The subscription
      // matters more than the label on it, so save it without one.
      if (error && isMissingColumn(error, "name")) {
        ({ error } = await sb.from("subscribers").insert({ email, source }));
      }
      if (error) {
        // Two clicks racing each other — the second hits the unique key.
        if ((error as { code?: string }).code === "23505") {
          return { ok: true, alreadyExists: true };
        }
        throw error;
      }
      return { ok: true, alreadyExists: false };
    }

    const data = await readFileStore();
    const exists = data.subscribers.find((s) => s.email === email);
    if (exists) return { ok: true, alreadyExists: true };

    data.subscribers.push({
      id: uuid(),
      email,
      name: name ?? null,
      source,
      created_at: new Date().toISOString(),
    });
    await writeFileStore(data);
    return { ok: true, alreadyExists: false };
  },

  async list(): Promise<Subscriber[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("subscribers")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Subscriber[];
    }
    const data = await readFileStore();
    return data.subscribers;
  },

  /**
   * Take an address off the list. The same box that subscribed them
   * turns into the way out, so "Unsubscribe with one click" is true.
   * Removing an address that is not there is not an error.
   */
  async remove(email: string): Promise<{ ok: true; wasSubscribed: boolean }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("subscribers")
        .delete()
        .eq("email", email)
        .select("id");
      if (error) throw error;
      return { ok: true, wasSubscribed: (data ?? []).length > 0 };
    }
    const data = await readFileStore();
    const before = data.subscribers.length;
    data.subscribers = data.subscribers.filter((s) => s.email !== email);
    if (data.subscribers.length !== before) await writeFileStore(data);
    return { ok: true, wasSubscribed: data.subscribers.length !== before };
  },
};

/* ─── API: Bookings ──────────────────────────────────────────────────── */

/**
 * Neutralise LIKE wildcards in a value being matched literally.
 *
 * `%` and `_` are pattern syntax to ilike, and `_` in particular is
 * common in email addresses — left unescaped, one customer's lookup can
 * match another customer's row.
 */
function likeEscape(value: string): string {
  return value.replace(/([\\%_])/g, "\\$1");
}

/** First occurrence of each id wins — used when merging two queries. */
function dedupeById<T extends { id: string }>(rows: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const r of rows) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    out.push(r);
  }
  return out;
}

/** Local YYYY-MM-DD, avoiding the UTC off-by-one toISOString() gives. */
function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const ScheduleBlocks = {
  /** Every block from today (in Manila) forward, soonest first. */
  async listUpcoming(): Promise<ScheduleBlock[]> {
    const today = manilaYmd();
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("schedule_blocks")
        .select("*")
        .gte("date", today)
        .order("date", { ascending: true });
      if (error) throw error;
      return data as ScheduleBlock[];
    }
    const file = await readFileStore();
    return file.schedule_blocks
      .filter((b) => b.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
  },

  async forDate(date: string): Promise<ScheduleBlock[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("schedule_blocks")
        .select("*")
        .eq("date", date);
      if (error) throw error;
      return data as ScheduleBlock[];
    }
    const file = await readFileStore();
    return file.schedule_blocks.filter((b) => b.date === date);
  },

  /** Dates closed off entirely, from today forward. */
  async blockedDays(): Promise<string[]> {
    const all = await this.listUpcoming();
    return [...new Set(all.filter((b) => b.time === null).map((b) => b.date))];
  },

  /**
   * True when nothing can be booked at this date+time — either the whole
   * day is off, or that one slot is.
   */
  async isBlocked(date: string, time: string): Promise<boolean> {
    const blocks = await this.forDate(date);
    return blocks.some((b) => b.time === null || b.time === time);
  },

  /**
   * Close off a day or a set of slots. Blocking a whole day supersedes
   * any single-slot blocks already on it, so the list stays readable.
   */
  async create(input: {
    date: string;
    /** Empty array closes the whole day. */
    times: string[];
    reason?: string;
    created_by: string;
  }): Promise<{ ok: true; created: ScheduleBlock[] }> {
    const wholeDay = input.times.length === 0;
    const existing = await this.forDate(input.date);

    const rows: ScheduleBlock[] = [];
    const now = new Date().toISOString();
    const push = (time: string | null) => {
      // Already covered — don't stack duplicates.
      if (existing.some((b) => b.time === null || b.time === time)) return;
      if (rows.some((r) => r.time === time)) return;
      rows.push({
        id: `blk-${uuid()}`,
        date: input.date,
        time,
        reason: input.reason?.trim() || undefined,
        created_by: input.created_by,
        created_at: now,
      });
    };

    if (wholeDay) push(null);
    else for (const t of input.times) push(t);

    if (rows.length === 0) return { ok: true, created: [] };

    const sb = getSupabaseAdmin();
    if (sb) {
      // A whole-day block makes the day's slot blocks redundant.
      if (wholeDay) {
        await sb
          .from("schedule_blocks")
          .delete()
          .eq("date", input.date)
          .not("time", "is", null);
      }
      const { error } = await sb.from("schedule_blocks").insert(
        rows.map((r) => ({
          id: r.id,
          date: r.date,
          time: r.time,
          reason: r.reason ?? null,
          created_by: r.created_by,
          created_at: r.created_at,
        })),
      );
      if (error) throw error;
      return { ok: true, created: rows };
    }

    const file = await readFileStore();
    if (wholeDay) {
      file.schedule_blocks = file.schedule_blocks.filter(
        (b) => !(b.date === input.date && b.time !== null),
      );
    }
    file.schedule_blocks.push(...rows);
    await writeFileStore(file);
    return { ok: true, created: rows };
  },

  async remove(id: string): Promise<{ ok: boolean }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("schedule_blocks").delete().eq("id", id);
      if (error) throw error;
      return { ok: true };
    }
    const file = await readFileStore();
    const before = file.schedule_blocks.length;
    file.schedule_blocks = file.schedule_blocks.filter((b) => b.id !== id);
    if (file.schedule_blocks.length === before) return { ok: false };
    await writeFileStore(file);
    return { ok: true };
  },
};

export const Bookings = {
  /**
   * Every held slot from `from` (inclusive) to `to` (exclusive), grouped by
   * Manila YYYY-MM-DD. One query for the whole range, so the month grid can
   * tell which days are fully booked without asking about each day in turn.
   */
  async takenSlotsInRange(from: Date, to: Date): Promise<Map<string, string[]>> {
    const byDay = new Map<string, string[]>();
    const add = (iso: string) => {
      const key = manilaYmd(iso);
      const list = byDay.get(key) ?? [];
      list.push(manilaHHMM(iso));
      byDay.set(key, list);
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("bookings")
        .select("scheduled_at")
        .gte("scheduled_at", from.toISOString())
        .lt("scheduled_at", to.toISOString())
        .in("status", ["pending", "confirmed"]);
      if (error) throw error;
      for (const r of data ?? []) add(r.scheduled_at as string);
      return byDay;
    }

    const file = await readFileStore();
    for (const b of file.bookings) {
      const t = new Date(b.scheduled_at);
      if (t >= from && t < to && (b.status === "pending" || b.status === "confirmed")) {
        add(b.scheduled_at);
      }
    }
    return byDay;
  },

  /** The "HH:MM" slots held on a Manila date ("YYYY-MM-DD"). */
  async takenSlotsOn(day: string): Promise<string[]> {
    const start = manilaInstant(day);
    const end = manilaInstant(addDays(day, 1));
    if (!start || !end) return [];

    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("bookings")
        .select("scheduled_at")
        .gte("scheduled_at", start.toISOString())
        .lt("scheduled_at", end.toISOString())
        .in("status", ["pending", "confirmed"]);
      if (error) throw error;
      return (data ?? []).map((r) => manilaHHMM(r.scheduled_at as string));
    }

    const file = await readFileStore();
    return file.bookings
      .filter((b) => {
        const t = new Date(b.scheduled_at);
        return (
          t >= start &&
          t < end &&
          (b.status === "pending" || b.status === "confirmed")
        );
      })
      .map((b) => manilaHHMM(b.scheduled_at));
  },

  async create(input: {
    /** The Manila date asked for, "YYYY-MM-DD". */
    day: string;
    time: string; // "HH:MM", Manila
    type: Booking["type"];
    name: string;
    email: string;
    organization?: string;
    notes?: string;
    user_id?: string | null;
    /** All the customer's picks, first one = `time`. */
    preferred_times?: string[];
  }): Promise<
    { ok: true; id: string } | { ok: false; reason: "conflict" | "invalid" | "blocked" }
  > {
    const scheduled_at = manilaInstant(input.day, input.time);
    if (!scheduled_at) return { ok: false, reason: "invalid" };

    // Time the team has taken off the calendar isn't bookable, whatever
    // the UI happens to be showing. Checked here so no caller can skip it.
    if (await ScheduleBlocks.isBlocked(input.day, input.time)) {
      return { ok: false, reason: "blocked" };
    }

    const preferred =
      input.preferred_times && input.preferred_times.length > 0
        ? input.preferred_times
        : [input.time];

    const sb = getSupabaseAdmin();
    if (sb) {
      const row = {
        type: input.type,
        scheduled_at: scheduled_at.toISOString(),
        duration_minutes: 30,
        name: input.name,
        email: input.email,
        organization: input.organization ?? null,
        notes: input.notes ?? null,
        // A booking is a *request*. Coach Tina's side approves or
        // declines it from /admin/bookings; the customer watches the
        // status move on /dashboard/appointments. Auto-confirming
        // meant nobody ever had a decision to make.
        status: "pending",
        user_id: input.user_id ?? null,
      };

      let { data, error } = await sb
        .from("bookings")
        .insert({ ...row, preferred_times: preferred })
        .select("id")
        .single();

      // A database that hasn't had migration 017 applied has no
      // preferred_times column. Rather than fail every booking until it
      // does, save the request anyway and carry the fallbacks in the notes
      // the way bookings always used to — lib/schedule/preferred.ts reads
      // them back from there.
      if (error && isMissingColumn(error, "preferred_times")) {
        const alternates = preferred.slice(1);
        const note = alternates.length
          ? `Also OK: ${alternates.map(hhmmTo12h).join(", ")}.\n\n${input.notes ?? ""}`.trim()
          : (input.notes ?? null);
        ({ data, error } = await sb
          .from("bookings")
          .insert({ ...row, notes: note })
          .select("id")
          .single());
      }

      if (error) {
        // Postgres unique-violation on scheduled_at = slot taken
        if ((error as { code?: string }).code === "23505") {
          return { ok: false, reason: "conflict" };
        }
        throw error;
      }
      return { ok: true, id: data!.id as string };
    }

    const file = await readFileStore();
    const conflict = file.bookings.find(
      (b) =>
        b.scheduled_at === scheduled_at.toISOString() &&
        (b.status === "pending" || b.status === "confirmed"),
    );
    if (conflict) return { ok: false, reason: "conflict" };

    const id = uuid();
    file.bookings.push({
      id,
      type: input.type,
      scheduled_at: scheduled_at.toISOString(),
      duration_minutes: 30,
      name: input.name,
      email: input.email,
      organization: input.organization,
      notes: input.notes,
      status: "pending",
      user_id: input.user_id ?? null,
      preferred_times: preferred,
      created_at: new Date().toISOString(),
    });
    await writeFileStore(file);
    return { ok: true, id };
  },

  /**
   * Admin-only: move a booking to another time on the same day — in
   * practice, one of the customer's other preferred times.
   *
   * Same rules as creating one: the new time can't be blocked off, and
   * it can't already be held by somebody else's live booking. The slot
   * the booking leaves is freed by the move itself.
   */
  async reschedule(
    id: string,
    time: string,
  ): Promise<
    | { ok: true; scheduled_at: string }
    | { ok: false; reason: "not_found" | "invalid" | "blocked" | "conflict" }
  > {
    const booking = await this.byId(id);
    if (!booking) return { ok: false, reason: "not_found" };

    const day = manilaYmd(booking.scheduled_at);
    const next = manilaInstant(day, time);
    if (!next) return { ok: false, reason: "invalid" };
    const iso = next.toISOString();
    // Compared as instants: the database writes "+00:00" where
    // toISOString() writes ".000Z", so the strings never matched.
    if (next.getTime() === new Date(booking.scheduled_at).getTime()) {
      return { ok: true, scheduled_at: iso };
    }

    if (await ScheduleBlocks.isBlocked(day, time)) {
      return { ok: false, reason: "blocked" };
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb
        .from("bookings")
        .update({ scheduled_at: iso })
        .eq("id", id);
      if (error) {
        if ((error as { code?: string }).code === "23505") {
          return { ok: false, reason: "conflict" };
        }
        throw error;
      }
      return { ok: true, scheduled_at: iso };
    }

    const file = await readFileStore();
    const taken = file.bookings.some(
      (b) =>
        b.id !== id &&
        b.scheduled_at === iso &&
        (b.status === "pending" || b.status === "confirmed"),
    );
    if (taken) return { ok: false, reason: "conflict" };
    const idx = file.bookings.findIndex((b) => b.id === id);
    if (idx === -1) return { ok: false, reason: "not_found" };
    file.bookings[idx] = { ...file.bookings[idx], scheduled_at: iso };
    await writeFileStore(file);
    return { ok: true, scheduled_at: iso };
  },

  async listForUser(user_id: string): Promise<Booking[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("bookings")
        .select("*")
        .eq("user_id", user_id)
        .order("scheduled_at", { ascending: false });
      if (error) throw error;
      return data as Booking[];
    }
    const file = await readFileStore();
    return file.bookings.filter((b) => b.user_id === user_id);
  },

  /**
   * Everything one customer has ever requested, newest first.
   *
   * Matches on account id *and* email: a booking made while signed out,
   * or before the account existed, still belongs to the person whose
   * inbox the confirmation went to. Without the email arm those
   * bookings never showed up on the dashboard at all.
   */
  async listForCustomer(user_id: string, email: string): Promise<Booking[]> {
    const addr = email.trim().toLowerCase();
    const sb = getSupabaseAdmin();
    if (sb) {
      // Two queries merged, rather than one `or()` filter built by
      // string interpolation. An address is user-controlled input, and
      // in a filter string it isn't inert: `_` is a LIKE wildcard, so
      // wesly_reyes@x.com would also match weslyXreyes@x.com and return
      // another customer's bookings. A comma or bracket would break the
      // filter's syntax outright. Neither can happen here.
      const [byId, byEmail] = await Promise.all([
        sb.from("bookings").select("*").eq("user_id", user_id),
        sb.from("bookings").select("*").ilike("email", likeEscape(addr)),
      ]);
      if (byId.error) throw byId.error;
      if (byEmail.error) throw byEmail.error;
      return dedupeById([
        ...((byId.data ?? []) as Booking[]),
        ...((byEmail.data ?? []) as Booking[]),
      ]).sort(
        (a, b) =>
          new Date(b.scheduled_at).getTime() -
          new Date(a.scheduled_at).getTime(),
      );
    }

    const file = await readFileStore();
    return file.bookings
      .filter(
        (b) => b.user_id === user_id || b.email.toLowerCase() === addr,
      )
      .sort(
        (a, b) =>
          new Date(b.scheduled_at).getTime() -
          new Date(a.scheduled_at).getTime(),
      );
  },

  /** Admin-only: list all bookings, newest first. */
  async listAll(): Promise<Booking[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("bookings")
        .select("*")
        .order("scheduled_at", { ascending: false });
      if (error) throw error;
      return data as Booking[];
    }
    const file = await readFileStore();
    return [...file.bookings].sort(
      (a, b) =>
        new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime(),
    );
  },

  async byId(id: string): Promise<Booking | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("bookings")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return (data as Booking | null) ?? null;
    }
    const file = await readFileStore();
    return file.bookings.find((b) => b.id === id) ?? null;
  },

  /** Admin-only: update status / meeting link / rejection reason. */
  async update(
    id: string,
    patch: Partial<Pick<Booking, "status" | "notes"> & {
      meeting_link?: string;
      meeting_provider?: "zoom" | "meet" | "other";
      rejection_reason?: string;
    }>,
  ): Promise<{ ok: true } | { ok: false; reason: "not_found" }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("bookings").update(patch).eq("id", id);
      if (error) throw error;
      return { ok: true };
    }
    const file = await readFileStore();
    const idx = file.bookings.findIndex((b) => b.id === id);
    if (idx === -1) return { ok: false, reason: "not_found" };
    file.bookings[idx] = { ...file.bookings[idx], ...patch };
    await writeFileStore(file);
    return { ok: true };
  },
};

/* ─── API: Contact requests ──────────────────────────────────────────── */

export const Contact = {
  async create(input: {
    reason: ContactRequest["reason"];
    name: string;
    email: string;
    message: string;
    source?: ContactRequest["source"];
    ai_context?: ClaireaEscalation | null;
  }): Promise<{ ok: true; id: string }> {
    const row = {
      reason: input.reason,
      name: input.name,
      email: input.email,
      message: input.message,
      source: input.source ?? "site",
      ai_context: input.ai_context ?? null,
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("contact_requests")
        .insert(row)
        .select("id")
        .single();
      if (error) throw error;
      return { ok: true, id: data.id as string };
    }

    const file = await readFileStore();
    const id = uuid();
    file.contact_requests.push({
      id,
      ...row,
      created_at: new Date().toISOString(),
    });
    await writeFileStore(file);
    return { ok: true, id };
  },
};

/* ─── API: Enrollments ───────────────────────────────────────────────── */

export const Enrollments = {
  async enroll(user_id: string, course_id: string): Promise<{ ok: true; alreadyEnrolled: boolean }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb
        .from("enrollments")
        .upsert({ user_id, course_id }, { onConflict: "user_id,course_id" });
      if (error) throw error;
      return { ok: true, alreadyEnrolled: false };
    }

    const file = await readFileStore();
    const existing = file.enrollments.find(
      (e) => e.user_id === user_id && e.course_id === course_id,
    );
    if (existing) return { ok: true, alreadyEnrolled: true };

    file.enrollments.push({
      id: uuid(),
      user_id,
      course_id,
      progress: 0,
      enrolled_at: new Date().toISOString(),
    });
    await writeFileStore(file);
    return { ok: true, alreadyEnrolled: false };
  },

  async listForUser(user_id: string): Promise<Enrollment[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("enrollments")
        .select("*")
        .eq("user_id", user_id);
      if (error) throw error;
      return data as Enrollment[];
    }
    const file = await readFileStore();
    return file.enrollments.filter((e) => e.user_id === user_id);
  },

  /**
   * The courses an account (found by its email) has already opened: opening
   * a course starts its enrolment. Used so a synchronous course, once
   * opened, never asks for a session code again (Sya, 8 December 2026).
   */
  async courseIdsOpenedByEmail(email: string): Promise<Set<string>> {
    const e = email.trim().toLowerCase();
    if (!e) return new Set();
    const sb = getSupabaseAdmin();
    let userId: string | null = null;
    if (sb) {
      const pattern = e.replace(/[\\%_]/g, (m) => `\\${m}`);
      const { data } = await sb.from("profiles").select("id").ilike("email", pattern).limit(1);
      userId = (data?.[0]?.id as string | undefined) ?? null;
    } else {
      userId = (await Users.findByEmail(e))?.id ?? null;
    }
    if (!userId) return new Set();
    return new Set((await this.listForUser(userId)).map((row) => row.course_id));
  },

  /**
   * Mark one lesson done or not done, and set progress to the lessons done
   * as a percentage of `all` — the course's lessons. Starts the course
   * first if the learner hadn't. Until migration 026 adds the column this
   * says so rather than failing.
   */
  async markLesson(input: {
    user_id: string;
    course_id: string;
    lesson: string;
    done: boolean;
    all: string[];
  }): Promise<
    | { ok: true; completed: string[]; progress: number }
    | { ok: false; reason: "not_set_up" }
  > {
    const apply = (prev: string[]) => {
      const set = new Set(prev.filter((t) => input.all.includes(t)));
      if (input.done) set.add(input.lesson);
      else set.delete(input.lesson);
      const completed = input.all.filter((t) => set.has(t));
      const progress =
        input.all.length === 0 ? 0 : Math.min(100, Math.round((completed.length / input.all.length) * 100));
      return { completed, progress };
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      await this.enroll(input.user_id, input.course_id);
      const { data, error } = await sb
        .from("enrollments")
        .select("completed_lessons")
        .eq("user_id", input.user_id)
        .eq("course_id", input.course_id)
        .maybeSingle();
      if (error) {
        if (isMissingColumn(error, "completed_lessons")) return { ok: false, reason: "not_set_up" };
        throw error;
      }
      const next = apply(((data?.completed_lessons as string[] | null) ?? []));
      const { error: upErr } = await sb
        .from("enrollments")
        .update({ completed_lessons: next.completed, progress: next.progress })
        .eq("user_id", input.user_id)
        .eq("course_id", input.course_id);
      if (upErr) {
        if (isMissingColumn(upErr, "completed_lessons")) return { ok: false, reason: "not_set_up" };
        throw upErr;
      }
      // The finishing time for the e-certificate (migration 033): set once
      // when the course reaches 100%, cleared if a lesson is unticked.
      // Until 033 runs the column is missing and this is skipped.
      const stamp =
        next.progress >= 100
          ? sb
              .from("enrollments")
              .update({ completed_at: new Date().toISOString() })
              .eq("user_id", input.user_id)
              .eq("course_id", input.course_id)
              .is("completed_at", null)
          : sb
              .from("enrollments")
              .update({ completed_at: null })
              .eq("user_id", input.user_id)
              .eq("course_id", input.course_id);
      const { error: stampErr } = await stamp;
      if (stampErr && !isMissingColumn(stampErr, "completed_at")) throw stampErr;
      return { ok: true, ...next };
    }

    await this.enroll(input.user_id, input.course_id);
    const file = await readFileStore();
    const row = file.enrollments.find(
      (e) => e.user_id === input.user_id && e.course_id === input.course_id,
    );
    if (!row) return { ok: true, completed: [], progress: 0 };
    const next = apply(row.completed_lessons ?? []);
    row.completed_lessons = next.completed;
    row.progress = next.progress;
    row.completed_at = next.progress >= 100 ? (row.completed_at ?? new Date().toISOString()) : null;
    await writeFileStore(file);
    return { ok: true, ...next };
  },

  /** Several people's enrolments at once — the roster's progress view. */
  async listForUsers(userIds: string[]): Promise<Enrollment[]> {
    const ids = [...new Set(userIds.filter(Boolean))];
    if (ids.length === 0) return [];
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.from("enrollments").select("*").in("user_id", ids);
      if (error) throw error;
      return data as Enrollment[];
    }
    const file = await readFileStore();
    return file.enrollments.filter((e) => ids.includes(e.user_id));
  },

  /** The newest enrolments across every course — the admin's activity feed. */
  async listRecent(limit = 40): Promise<Enrollment[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("enrollments")
        .select("*")
        .order("enrolled_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data as Enrollment[];
    }
    const file = await readFileStore();
    return [...file.enrollments]
      .sort((a, b) => b.enrolled_at.localeCompare(a.enrolled_at))
      .slice(0, limit);
  },
};

/**
 * Display names for a set of account ids, for lists that only carry the
 * id — an enrolment knows who, but not what they're called.
 */
export async function namesForUsers(ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return out;
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("profiles")
      .select("id, full_name")
      .in("id", unique);
    if (error) throw error;
    for (const r of data ?? []) {
      if (r.full_name) out.set(r.id as string, r.full_name as string);
    }
    return out;
  }
  const file = await readFileStore();
  for (const u of file.users) {
    if (unique.includes(u.id) && u.name) out.set(u.id, u.name);
  }
  return out;
}

/**
 * The newest customer accounts, newest first — for the admin's activity
 * feed. Staff accounts are left out: the team joining isn't news to it.
 */
export async function recentAccounts(
  limit = 25,
): Promise<{ id: string; name: string | null; created_at: string }[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("profiles")
      .select("id, full_name, created_at")
      .eq("role", "client")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: r.id as string,
      name: (r.full_name as string | null) || null,
      created_at: r.created_at as string,
    }));
  }
  const file = await readFileStore();
  return file.users
    .filter((u) => u.role === "client")
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit)
    .map((u) => ({ id: u.id, name: u.name || null, created_at: u.created_at }));
}

/**
 * Customers who deleted their account, newest first — the bell tells the
 * admin, and the account moves to the "Deleted accounts" list. Empty
 * until migration 027 adds the column it reads.
 */
export async function recentDeletions(
  limit = 25,
): Promise<{ id: string; name: string | null; email: string | null; deleted_at: string }[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("profiles")
      .select("id, full_name, email, deleted_at")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(limit);
    if (error) {
      if (isMissingColumn(error, "deleted_at") || isMissingColumn(error, "email")) return [];
      throw error;
    }
    return (data ?? []).map((r) => ({
      id: r.id as string,
      name: (r.full_name as string | null) || null,
      email: (r.email as string | null) || null,
      deleted_at: r.deleted_at as string,
    }));
  }
  const file = await readFileStore();
  return file.users
    .filter((u) => u.deleted_at)
    .sort((a, b) => b.deleted_at!.localeCompare(a.deleted_at!))
    .slice(0, limit)
    .map((u) => ({ id: u.id, name: u.name || null, email: u.email, deleted_at: u.deleted_at! }));
}

/* ─── API: Payments ──────────────────────────────────────────────────── */

/** Maps the file-store Payment shape to the Supabase `payments` row shape. */
function paymentToRow(p: Payment): Record<string, unknown> {
  return {
    id: p.id,
    user_id: p.user_id ?? null,
    course_id: p.course_id ?? null,
    booking_id: p.booking_id ?? null,
    invoice_id: p.invoice_id ?? null,
    installment_id: p.installment_id ?? null,
    amount_centavos: Math.round(p.amount * 100),
    currency: p.currency,
    method: p.method,
    status: p.status,
    reference: p.reference,
    description: p.description ?? null,
    payer_name: p.payer_name ?? null,
    payer_email: p.payer_email ?? null,
    notes: p.notes ?? null,
    reviewed_by: p.reviewed_by ?? null,
    reviewed_at: p.reviewed_at ?? null,
    created_at: p.created_at,
  };
}

function rowToPayment(r: Record<string, unknown>): Payment {
  return {
    id: r.id as string,
    user_id: (r.user_id as string | null) ?? null,
    course_id: (r.course_id as string | null) ?? null,
    booking_id: (r.booking_id as string | null) ?? null,
    invoice_id: (r.invoice_id as string | null) ?? null,
    installment_id: (r.installment_id as string | null) ?? null,
    amount: Math.round(Number(r.amount_centavos ?? 0)) / 100,
    currency: (r.currency as string) ?? "PHP",
    method: (r.method as PaymentMethod) ?? "gcash",
    status: (r.status as PaymentStatus) ?? "pending",
    reference: (r.reference as string) ?? "",
    description: (r.description as string | undefined) ?? undefined,
    payer_name: (r.payer_name as string | undefined) ?? undefined,
    payer_email: (r.payer_email as string | undefined) ?? undefined,
    notes: (r.notes as string | undefined) ?? undefined,
    reviewed_by: (r.reviewed_by as string | undefined) ?? undefined,
    reviewed_at: (r.reviewed_at as string | null) ?? null,
    created_at: r.created_at as string,
  };
}

/**
 * Auto-verification has no human to hold accountable, so the log entry
 * is written by the store itself — a caller can't forget to record it.
 */
async function logPaymentRecorded(p: Payment): Promise<void> {
  // Money handed over in cash was typed in by a person, so the log names
  // them; gateway money names the system that cleared it.
  const encoded = p.method === "cash" || p.method === "bank_transfer";
  await Audit.log({
    at: p.created_at,
    actor_name: encoded ? (p.reviewed_by ?? "Finance") : "System",
    actor_role: encoded ? "accountant" : "system",
    action: encoded ? "payment.encoded" : "payment.recorded",
    entity_kind: "payment",
    entity_id: p.id,
    summary: encoded
      ? `${p.method === "cash" ? "Cash" : "Bank transfer"} of ₱${p.amount.toLocaleString()} encoded for ${p.description ?? "a purchase"}.`
      : `${p.method === "maya" ? "Maya" : "GCash"} payment of ₱${p.amount.toLocaleString()} auto-verified for ${p.description ?? "a purchase"}.`,
    amount: p.amount,
    meta: {
      reference: p.reference,
      payer: p.payer_name ?? "Guest",
      method: p.method,
    },
  });
}

export const Payments = {
  async create(input: {
    /**
     * A fixed id, for a payment that may be reported twice (a gateway's
     * webhook and the browser's status check): the second insert then
     * fails as a duplicate instead of recording the money twice.
     */
    id?: string;
    user_id?: string | null;
    course_id?: string | null;
    booking_id?: string | null;
    invoice_id?: string | null;
    installment_id?: string | null;
    amount: number;
    method: PaymentMethod;
    reference: string;
    description?: string;
    payer_name?: string;
    payer_email?: string;
    notes?: string;
    /**
     * Who keyed it in. Omitted for gateway checkout, which clears
     * itself; set to the accountant's name for a cash encode.
     */
    recorded_by?: string;
    /** Back-dated to when the money actually changed hands, for cash. */
    received_at?: string;
    /**
     * Who writes the audit entry. Defaults to "auto" so a caller can't
     * forget one; "caller" is for routes that log a richer entry of
     * their own (naming the invoice and the resulting balance) and would
     * otherwise produce two lines for one payment.
     */
    audit?: "auto" | "caller";
  }): Promise<{ ok: true; payment: Payment }> {
    const at = input.received_at ?? new Date().toISOString();
    const payment: Payment = {
      // Bare uuid — payments.id is a `uuid` column in Supabase, so a
      // "pay-" prefix would make every production insert fail.
      id: input.id ?? uuid(),
      user_id: input.user_id ?? null,
      course_id: input.course_id ?? null,
      booking_id: input.booking_id ?? null,
      invoice_id: input.invoice_id ?? null,
      installment_id: input.installment_id ?? null,
      amount: input.amount,
      currency: "PHP",
      method: input.method,
      reference: input.reference.trim().toUpperCase(),
      // Checkout auto-verifies: the customer gets access immediately and
      // finance reviews the ledger after the fact rather than gating it.
      // The audit log is what makes that safe — see Audit.log callers.
      status: "verified",
      description: input.description?.trim(),
      payer_name: input.payer_name?.trim(),
      payer_email: input.payer_email?.trim().toLowerCase(),
      notes: input.notes?.trim() || undefined,
      reviewed_by: input.recorded_by?.trim() || AUTO_VERIFIER,
      reviewed_at: new Date().toISOString(),
      created_at: at,
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("payments")
        .insert(paymentToRow(payment))
        .select("*")
        .single();
      if (error) throw error;
      const saved = rowToPayment(data as Record<string, unknown>);
      if (input.audit !== "caller") await logPaymentRecorded(saved);
      return { ok: true, payment: saved };
    }

    const file = await readFileStore();
    if (file.payments.some((p) => p.id === payment.id)) {
      // Same answer Postgres gives for a duplicate primary key.
      throw Object.assign(new Error("duplicate payment"), { code: "23505" });
    }
    file.payments.unshift(payment);
    await writeFileStore(file);
    if (input.audit !== "caller") await logPaymentRecorded(payment);
    return { ok: true, payment };
  },

  async listAll(): Promise<Payment[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("payments")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(rowToPayment);
    }
    const file = await readFileStore();
    return [...file.payments].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  },

  async byId(id: string): Promise<Payment | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("payments")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data ? rowToPayment(data as Record<string, unknown>) : null;
    }
    const file = await readFileStore();
    return file.payments.find((p) => p.id === id) ?? null;
  },

  async listForUser(user_id: string): Promise<Payment[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("payments")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(rowToPayment);
    }
    const file = await readFileStore();
    return file.payments
      .filter((p) => p.user_id === user_id)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
  },

  /**
   * Everything one customer has paid, by account id or by the email the
   * receipt was issued to — the same widening as Bookings.listForCustomer.
   */
  async listForCustomer(user_id: string, email: string): Promise<Payment[]> {
    const addr = email.trim().toLowerCase();
    const sb = getSupabaseAdmin();
    if (sb) {
      // Two queries merged — see Bookings.listForCustomer for why an
      // interpolated `or()` filter is the wrong shape here.
      const [byId, byEmail] = await Promise.all([
        sb.from("payments").select("*").eq("user_id", user_id),
        sb.from("payments").select("*").ilike("payer_email", likeEscape(addr)),
      ]);
      if (byId.error) throw byId.error;
      if (byEmail.error) throw byEmail.error;
      return dedupeById([
        ...(byId.data as Record<string, unknown>[]).map(rowToPayment),
        ...(byEmail.data as Record<string, unknown>[]).map(rowToPayment),
      ]).sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    }
    const file = await readFileStore();
    return file.payments
      .filter(
        (p) => p.user_id === user_id || p.payer_email?.toLowerCase() === addr,
      )
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
  },

  /** Every payment applied to one invoice — the input to its balance. */
  async listForInvoice(invoice_id: string): Promise<Payment[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("payments")
        .select("*")
        .eq("invoice_id", invoice_id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(rowToPayment);
    }
    const file = await readFileStore();
    return file.payments
      .filter((p) => p.invoice_id === invoice_id)
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
  },

  /** Latest payment for a user+course — the source of truth for "is access unlocked?". */
  async latestForCourse(
    user_id: string,
    course_id: string,
  ): Promise<Payment | null> {
    const list = await this.listForUser(user_id);
    return list.find((p) => p.course_id === course_id) ?? null;
  },

  /**
   * Attach or replace the internal reconciliation note.
   *
   * This is the only write the console performs on a payment. Status is
   * set once, at creation, and nothing changes it afterwards — an
   * immutable ledger is the point, and corrections go in the note and
   * the audit log rather than by rewriting history.
   */
  async setNotes(
    id: string,
    notes: string,
  ): Promise<{ ok: true; payment: Payment } | { ok: false; reason: "not_found" }> {
    const value = notes.trim() || null;

    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("payments")
        .update({ notes: value })
        .eq("id", id)
        .select("*")
        .maybeSingle();
      if (error) throw error;
      if (!data) return { ok: false, reason: "not_found" };
      return { ok: true, payment: rowToPayment(data as Record<string, unknown>) };
    }

    const file = await readFileStore();
    const idx = file.payments.findIndex((p) => p.id === id);
    if (idx === -1) return { ok: false, reason: "not_found" };
    file.payments[idx] = { ...file.payments[idx]!, notes: value ?? undefined };
    await writeFileStore(file);
    return { ok: true, payment: file.payments[idx]! };
  },
};

/* ─── API: Event registrations ───────────────────────────────────────── */

export const EventRegistrations = {
  /** Register someone for an event. Dedupes by (event_slug, email). */
  async register(input: {
    event_slug: string;
    name: string;
    email: string;
    organization?: string;
    notes?: string;
    user_id?: string | null;
  }): Promise<{ ok: true; alreadyRegistered: boolean; id: string }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      /* One seat per person per event. This used to upsert, which on a
         second press overwrote the first registration and reported it as
         new — so the customer was told "you're registered" again and a
         second notification went out. Checked first instead. */
      const existing = await this.find(input.event_slug, input.email);
      if (existing) return { ok: true, alreadyRegistered: true, id: existing.id };
      const { data, error } = await sb
        .from("event_registrations")
        .insert({ ...input, email: input.email.toLowerCase() })
        .select("id")
        .single();
      if (error) {
        // Two presses racing each other: the second meets the unique key.
        if ((error as { code?: string }).code === "23505") {
          const again = await this.find(input.event_slug, input.email);
          if (again) return { ok: true, alreadyRegistered: true, id: again.id };
        }
        throw error;
      }
      return { ok: true, alreadyRegistered: false, id: data.id as string };
    }

    const file = await readFileStore();
    const existing = file.event_registrations.find(
      (r) =>
        r.event_slug === input.event_slug &&
        r.email.toLowerCase() === input.email.toLowerCase(),
    );
    if (existing) {
      return { ok: true, alreadyRegistered: true, id: existing.id };
    }

    const id = uuid();
    file.event_registrations.push({
      id,
      event_slug: input.event_slug,
      name: input.name,
      email: input.email.toLowerCase(),
      organization: input.organization,
      notes: input.notes,
      user_id: input.user_id ?? null,
      created_at: new Date().toISOString(),
    });
    await writeFileStore(file);
    return { ok: true, alreadyRegistered: false, id };
  },

  /** The newest registrations across every event — the admin's activity feed. */
  async listRecent(limit = 40): Promise<EventRegistration[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("event_registrations")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data as EventRegistration[];
    }
    const file = await readFileStore();
    return [...file.event_registrations]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  },

  async listForEvent(event_slug: string): Promise<EventRegistration[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("event_registrations")
        .select("*")
        .eq("event_slug", event_slug)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as EventRegistration[];
    }
    const file = await readFileStore();
    return file.event_registrations
      .filter((r) => r.event_slug === event_slug)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
  },

  async countForEvent(event_slug: string): Promise<number> {
    const list = await this.listForEvent(event_slug);
    return list.length;
  },

  /** This person's registration for this event, if they have one. */
  async find(event_slug: string, email: string): Promise<EventRegistration | null> {
    const e = email.trim().toLowerCase();
    const sb = getSupabaseAdmin();
    if (sb) {
      // Case-insensitive: seats taken before addresses were lowercased on
      // the way in are still this person's.
      const { data, error } = await sb
        .from("event_registrations")
        .select("*")
        .eq("event_slug", event_slug)
        .ilike("email", likeEscape(e))
        .limit(1);
      if (error) throw error;
      return ((data ?? [])[0] as EventRegistration | undefined) ?? null;
    }
    const file = await readFileStore();
    return (
      file.event_registrations.find((r) => r.event_slug === event_slug && r.email.toLowerCase() === e) ??
      null
    );
  },
};

/* ─── API: Notifications ─────────────────────────────────────────────── */

export const Notifications = {
  /**
   * Never throws: a notice is a side effect. When it threw, an invoice
   * marked Sent (or a payment recorded) was already saved, but the
   * accountant saw "Could not update — try again" and had to click twice.
   */
  async push(n: Omit<Notification, "id" | "created_at">): Promise<{ ok: boolean; id: string | null }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("notifications")
        .insert(n)
        .select("id")
        .single();
      if (error) {
        console.error("[notifications] not saved:", error.code, error.message, error.details ?? "");
        return { ok: false, id: null };
      }
      return { ok: true, id: data.id as string };
    }
    const file = await readFileStore();
    const id = uuid();
    file.notifications.unshift({
      id,
      ...n,
      created_at: new Date().toISOString(),
    });
    // Keep memory tidy
    if (file.notifications.length > 500) file.notifications.length = 500;
    await writeFileStore(file);
    return { ok: true, id };
  },

  async listForUser(user_id: string): Promise<Notification[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("notifications")
        .select("*")
        .eq("user_id", user_id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Notification[];
    }
    const file = await readFileStore();
    return file.notifications.filter((n) => n.user_id === user_id);
  },

  async listAll(limit = 100): Promise<Notification[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data as Notification[];
    }
    const file = await readFileStore();
    return file.notifications.slice(0, limit);
  },
};

/* ─── API: Project Leads ─────────────────────────────────────────────── */

function inferDocKind(mime: string, filename: string): ProjectLeadDocKind {
  const m = mime.toLowerCase();
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("image/")) return "image";
  if (m === "application/pdf" || ext === "pdf") return "pdf";
  if (ext === "ppt" || ext === "pptx" || m.includes("presentation")) return "slide";
  if (ext === "xls" || ext === "xlsx" || ext === "csv" || m.includes("spreadsheet")) return "sheet";
  if (ext === "doc" || ext === "docx" || ext === "txt" || ext === "md" || m.includes("word") || m.startsWith("text/")) return "doc";
  return "other";
}

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function rowToDoc(r: Record<string, unknown>): ProjectLeadDoc {
  return {
    id: r.id as string,
    name: r.name as string,
    size: (r.size as string) ?? "",
    byte_size: Number(r.byte_size ?? 0),
    kind: (r.kind as ProjectLeadDocKind) ?? "other",
    label: (r.label as ProjectLeadDocLabel | undefined) ?? undefined,
    mime_type: (r.mime_type as string) ?? "application/octet-stream",
    data: (r.data as string | undefined) ?? undefined,
    meetingId: (r.meeting_id as string | null) ?? null,
    uploadedAt: r.uploaded_at as string,
    uploadedBy: (r.uploaded_by as string) ?? "Coach Tina",
  };
}

function docToRow(leadId: string, d: ProjectLeadDoc): Record<string, unknown> {
  return {
    id: d.id,
    lead_id: leadId,
    name: d.name,
    size: d.size,
    byte_size: d.byte_size,
    kind: d.kind,
    label: d.label ?? null,
    mime_type: d.mime_type,
    data: d.data ?? null,
    meeting_id: d.meetingId ?? null,
    uploaded_at: d.uploadedAt,
    uploaded_by: d.uploadedBy,
  };
}

function rowToLead(r: Record<string, unknown>): ProjectLead {
  const docs = ((r.docs as Record<string, unknown>[] | null) ?? [])
    .map(rowToDoc)
    .sort(
      (a, b) =>
        new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime(),
    );
  return {
    id: r.id as string,
    title: r.title as string,
    customerName: r.customer_name as string,
    customerEmail: r.customer_email as string,
    organization: (r.organization as string) ?? "",
    owner: (r.owner as string) ?? "Coach Tina Sioson",
    status: (r.status as ProjectLeadStatus) ?? "active",
    startedAt: r.started_at as string,
    summary: (r.summary as string) ?? "",
    docs,
    contractedMeetings: (r.contracted_meetings as number) ?? 0,
    meetings: ((r.meetings as Record<string, unknown>[] | null) ?? [])
      .map(rowToMeeting)
      .sort((a, b) => a.seq - b.seq),
    contract: {
      contactPerson: (r.contact_person as string) ?? null,
      contactPosition: (r.contact_position as string) ?? null,
      companyAddress: (r.company_address as string) ?? null,
      proposalDate: (r.proposal_date as string) ?? null,
      investmentAmount: r.investment_amount == null ? null : Number(r.investment_amount),
      paymentTerms: (r.payment_terms as string) ?? null,
    },
  };
}

function rowToMeeting(r: Record<string, unknown>): Meeting {
  return {
    id: r.id as string,
    leadId: r.lead_id as string,
    seq: r.seq as number,
    title: (r.title as string) ?? "",
    scheduledAt: (r.scheduled_at as string) ?? null,
    attendance: (r.attendance as MeetingAttendance) ?? null,
    attendanceMarkedAt: (r.attendance_marked_at as string) ?? null,
    attendanceMarkedBy: (r.attendance_marked_by as string) ?? null,
    replacesMeetingId: (r.replaces_meeting_id as string) ?? null,
    missedReason: (r.missed_reason as string) ?? null,
    accessCode: (r.access_code as string) ?? null,
    courseId: (r.course_id as string) ?? null,
    minutes: (r.minutes as string) ?? null,
    aiSummary: (r.ai_summary as string) ?? null,
    minutesLocked: Boolean(r.minutes_locked),
    createdAt: (r.created_at as string) ?? new Date().toISOString(),
  };
}

function meetingToRow(m: Meeting): Record<string, unknown> {
  return {
    id: m.id,
    lead_id: m.leadId,
    seq: m.seq,
    title: m.title,
    scheduled_at: m.scheduledAt ?? null,
    attendance: m.attendance ?? null,
    attendance_marked_at: m.attendanceMarkedAt ?? null,
    attendance_marked_by: m.attendanceMarkedBy ?? null,
    replaces_meeting_id: m.replacesMeetingId ?? null,
    // Only when there is one: the column arrives with migration 029, and
    // naming it before then would fail every insert of a new session.
    ...(m.missedReason ? { missed_reason: m.missedReason } : {}),
    ...(m.accessCode ? { access_code: m.accessCode, course_id: m.courseId ?? null } : {}),
    minutes: m.minutes ?? null,
    ai_summary: m.aiSummary ?? null,
    minutes_locked: m.minutesLocked,
    created_at: m.createdAt,
  };
}

function leadToRow(l: ProjectLead): Record<string, unknown> {
  return {
    id: l.id,
    title: l.title,
    customer_name: l.customerName,
    customer_email: l.customerEmail,
    organization: l.organization,
    owner: l.owner,
    status: l.status,
    started_at: l.startedAt,
    summary: l.summary,
    // Only when there is something: the columns arrive with migration 030.
    ...(contractRow(l.contract) ?? {}),
  };
}

/** The contract's columns, or null when there is nothing to write. */
function contractRow(c?: LeadContractInfo | null): Record<string, unknown> | null {
  if (!c) return null;
  const row: Record<string, unknown> = {
    contact_person: c.contactPerson?.trim() || null,
    contact_position: c.contactPosition?.trim() || null,
    company_address: c.companyAddress?.trim() || null,
    proposal_date: c.proposalDate || null,
    investment_amount: c.investmentAmount ?? null,
    payment_terms: c.paymentTerms?.trim() || null,
  };
  return Object.values(row).some((v) => v !== null) ? row : null;
}

/**
 * Lead + its docs, in one round trip. Document bytes are excluded.
 */
const DOC_COLS = "id,lead_id,name,size,byte_size,kind,label,mime_type";

/**
 * Lead selects, richest first.
 *
 * Code and schema do not deploy together: a push reaches Vercel in
 * seconds, a migration is a person pasting SQL some time later. In that
 * window a query naming something the database doesn't have yet fails —
 * and because leads are read by the admin dashboard, the leads list,
 * every lead page and the customer dashboard, one missing column takes
 * the whole console down. It did once already.
 *
 * So each migration this query depends on gets a rung, and the first one
 * the database can answer is used and remembered. A database mid-way
 * through the migrations serves leads with less on them — degraded, not
 * dark — and climbs back up on the next cold start after the SQL runs.
 */
const LEAD_SELECTS = [
  // Everything: 014 (meeting plan) and 015 (files belong to a session).
  `*, docs:project_lead_docs(${DOC_COLS},meeting_id,uploaded_at,uploaded_by), meetings:lead_meetings(*)`,
  // 014 only — files aren't filed against sessions yet.
  `*, docs:project_lead_docs(${DOC_COLS},uploaded_at,uploaded_by), meetings:lead_meetings(*)`,
  // Neither. The shape this query had before any of this work.
  `*, docs:project_lead_docs(${DOC_COLS},uploaded_at,uploaded_by)`,
];

/**
 * Which rung this database is on. Undefined means "not yet established"
 * — deliberately not defaulted, because guessing high breaks every page
 * and guessing low silently hides every meeting.
 */
let leadSelectRung: number | undefined;

/** PostgREST: unknown relationship, and unknown column. */
const SCHEMA_GAP = new Set(["PGRST200", "PGRST204", "42703", "42P01"]);

async function selectLeads<T>(
  run: (select: string) => PromiseLike<{ data: T; error: { code?: string } | null }>,
): Promise<T> {
  const start = leadSelectRung ?? 0;

  for (let i = start; i < LEAD_SELECTS.length; i++) {
    const { data, error } = await run(LEAD_SELECTS[i]);
    if (!error) {
      leadSelectRung = i;
      return data;
    }
    // Only a missing piece of schema justifies stepping down. Anything
    // else — a bad filter, a permissions problem — must surface as
    // itself rather than be mistaken for an un-run migration.
    if (!SCHEMA_GAP.has(String(error.code))) throw error;
  }

  throw new Error(
    "project_leads could not be read in any known shape — check the migrations have run",
  );
}

export const ProjectLeads = {
  async list(): Promise<ProjectLead[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const data = await selectLeads((select) =>
        sb
          .from("project_leads")
          .select(select)
          .order("started_at", { ascending: false }),
      );
      // The select omits `data`, so flag downloadability explicitly.
      return (data as unknown as Record<string, unknown>[]).map((r) => {
        const lead = rowToLead(r);
        return { ...lead, docs: lead.docs.map((d) => ({ ...d, has_bytes: true })) };
      });
    }

    const file = await readFileStore();
    return [...file.project_leads]
      .sort(
        (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
      )
      .map((l) => ({ ...l, docs: l.docs.map(stripDocBytes) }));
  },

  async byId(id: string): Promise<ProjectLead | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const data = await selectLeads((select) =>
        sb.from("project_leads").select(select).eq("id", id).maybeSingle(),
      );
      if (!data) return null;
      const lead = rowToLead(data as unknown as Record<string, unknown>);
      return { ...lead, docs: lead.docs.map((d) => ({ ...d, has_bytes: true })) };
    }

    const file = await readFileStore();
    const lead = file.project_leads.find((l) => l.id === id);
    if (!lead) return null;
    return { ...lead, docs: lead.docs.map(stripDocBytes) };
  },

  async listForCustomer(email: string): Promise<ProjectLead[]> {
    const e = email.trim().toLowerCase();

    const sb = getSupabaseAdmin();
    if (sb) {
      const data = await selectLeads((select) =>
        sb
          .from("project_leads")
          .select(select)
          .ilike("customer_email", likeEscape(e))
          .order("started_at", { ascending: false }),
      );
      return (data as unknown as Record<string, unknown>[]).map((r) => {
        const lead = rowToLead(r);
        return { ...lead, docs: lead.docs.map((d) => ({ ...d, has_bytes: true })) };
      });
    }

    const file = await readFileStore();
    return file.project_leads
      .filter((l) => l.customerEmail.toLowerCase() === e)
      .map((l) => ({ ...l, docs: l.docs.map(stripDocBytes) }));
  },

  async create(input: {
    title: string;
    customerName: string;
    customerEmail: string;
    organization: string;
    owner?: string;
    summary: string;
    /** When the contract was signed; the day the lead is opened if not given. */
    startedAt?: string;
    /** What else the contract says — kept once migration 030 has run. */
    contract?: LeadContractInfo | null;
  }): Promise<{ ok: true; lead: ProjectLead; contractSaved: boolean }> {
    const lead: ProjectLead = {
      id: `lead-${uuid()}`,
      title: input.title.trim(),
      customerName: input.customerName.trim(),
      customerEmail: input.customerEmail.trim().toLowerCase(),
      organization: input.organization.trim(),
      owner: input.owner?.trim() || "Coach Tina Sioson",
      status: "active",
      startedAt: input.startedAt ?? new Date().toISOString(),
      summary: input.summary.trim(),
      docs: [],
      // A new lead has no agreed session count until its contract is
      // read. Left at zero so the console asks rather than guesses.
      contractedMeetings: 0,
      meetings: [],
      contract: input.contract ?? null,
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("project_leads").insert(leadToRow(lead));
      if (!error) return { ok: true, lead, contractSaved: true };
      // Before migration 030 the contract's columns aren't there: the
      // project is still opened, without them, and the caller says so.
      if (lead.contract && SCHEMA_GAP.has(String(error.code))) {
        const { error: again } = await sb
          .from("project_leads")
          .insert(leadToRow({ ...lead, contract: null }));
        if (again) throw again;
        return { ok: true, lead: { ...lead, contract: null }, contractSaved: false };
      }
      throw error;
    }

    const file = await readFileStore();
    file.project_leads.unshift(lead);
    await writeFileStore(file);
    return { ok: true, lead, contractSaved: true };
  },

  async addDoc(
    leadId: string,
    input: {
      name: string;
      mime_type: string;
      byte_size: number;
      base64: string;
      uploadedBy?: string;
      label?: ProjectLeadDocLabel;
      /** Attach to a session rather than to the engagement as a whole. */
      meetingId?: string | null;
    },
  ): Promise<
    | { ok: true; doc: ProjectLeadDoc; lead: ProjectLead }
    | { ok: false; reason: "not_found" }
  > {
    const doc: ProjectLeadDoc = {
      id: `doc-${uuid()}`,
      name: input.name,
      byte_size: input.byte_size,
      size: humanSize(input.byte_size),
      kind: inferDocKind(input.mime_type, input.name),
      label: input.label,
      mime_type: input.mime_type || "application/octet-stream",
      data: input.base64,
      meetingId: input.meetingId ?? null,
      uploadedAt: new Date().toISOString(),
      uploadedBy: input.uploadedBy ?? "Coach Tina",
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const lead = await this.byId(leadId);
      if (!lead) return { ok: false, reason: "not_found" };

      const row = docToRow(leadId, doc);
      const { error } = await sb.from("project_lead_docs").insert(row);
      if (error) {
        // Same deploy-order gap as the read path: without migration 015
        // there is no meeting_id column, and an upload failing outright
        // is a worse outcome than one that lands unfiled. The file is
        // what matters; which session it belongs to can be set later.
        if (!SCHEMA_GAP.has(String(error.code))) throw error;
        const { meeting_id: _dropped, ...withoutMeeting } = row;
        const retry = await sb.from("project_lead_docs").insert(withoutMeeting);
        if (retry.error) throw retry.error;
        doc.meetingId = null;
      }

      const stripped = stripDocBytes(doc);
      return {
        ok: true,
        doc: stripped,
        lead: { ...lead, docs: [stripped, ...lead.docs] },
      };
    }

    const file = await readFileStore();
    const lead = file.project_leads.find((l) => l.id === leadId);
    if (!lead) return { ok: false, reason: "not_found" };

    lead.docs.unshift(doc);
    await writeFileStore(file);
    return {
      ok: true,
      doc: stripDocBytes(doc),
      lead: { ...lead, docs: lead.docs.map(stripDocBytes) },
    };
  },

  /**
   * Correct what a document *is*, after the fact.
   *
   * The label is guessed from the filename at upload time, and a guess
   * is sometimes wrong — "coontract.pdf" doesn't match the contract
   * pattern and lands as "other". Since the contract label is what
   * gates an engagement's paper trail, a wrong guess with no way to fix
   * it meant re-uploading the same file to change one field.
   *
   * Only the label moves. The bytes, name and upload record are what
   * they were — this is a correction to a description, not a rewrite of
   * the document.
   */
  async setDocLabel(
    leadId: string,
    docId: string,
    label: ProjectLeadDocLabel,
  ): Promise<
    { ok: true; doc: ProjectLeadDoc } | { ok: false; reason: "not_found" }
  > {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("project_lead_docs")
        .update({ label })
        .eq("lead_id", leadId)
        .eq("id", docId)
        .select("*")
        .maybeSingle();
      if (error) throw error;
      if (!data) return { ok: false, reason: "not_found" };
      return {
        ok: true,
        doc: stripDocBytes(rowToDoc(data as Record<string, unknown>)),
      };
    }

    const file = await readFileStore();
    const lead = file.project_leads.find((l) => l.id === leadId);
    const doc = lead?.docs.find((d) => d.id === docId);
    if (!lead || !doc) return { ok: false, reason: "not_found" };

    doc.label = label;
    await writeFileStore(file);
    return { ok: true, doc: stripDocBytes(doc) };
  },

  async getDoc(
    leadId: string,
    docId: string,
  ): Promise<ProjectLeadDoc | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      // Bytes included here — this is the download path.
      const { data, error } = await sb
        .from("project_lead_docs")
        .select("*")
        .eq("lead_id", leadId)
        .eq("id", docId)
        .maybeSingle();
      if (error) throw error;
      return data ? rowToDoc(data as Record<string, unknown>) : null;
    }

    const file = await readFileStore();
    const lead = file.project_leads.find((l) => l.id === leadId);
    return lead?.docs.find((d) => d.id === docId) ?? null;
  },
};

/* ─── API: Invoices ──────────────────────────────────────────────────── */

function invoiceToRow(i: Invoice): Record<string, unknown> {
  return {
    id: i.id,
    number: i.number,
    lead_id: i.lead_id,
    lead_title: i.lead_title,
    customer_name: i.customer_name,
    customer_email: i.customer_email,
    organization: i.organization,
    items: i.items,
    installments: i.installments,
    subtotal_centavos: Math.round(i.subtotal * 100),
    vat_rate: i.vat_rate,
    amount_centavos: Math.round(i.amount * 100),
    currency: i.currency,
    status: i.status,
    issued_at: i.issued_at,
    due_at: i.due_at,
    paid_at: i.paid_at ?? null,
    notes: i.notes ?? null,
    contract_doc_id: i.contract_doc_id ?? null,
    created_by: i.created_by,
  };
}

function rowToInvoice(r: Record<string, unknown>): Invoice {
  const amount = Math.round(Number(r.amount_centavos ?? 0)) / 100;
  const due_at = r.due_at as string;
  return {
    id: r.id as string,
    number: r.number as string,
    lead_id: r.lead_id as string,
    lead_title: r.lead_title as string,
    customer_name: r.customer_name as string,
    customer_email: r.customer_email as string,
    organization: (r.organization as string) ?? "",
    items: (r.items as InvoiceItem[]) ?? [],
    installments: normalizeInstallments(
      r.installments as InvoiceInstallment[] | null,
      amount,
      due_at,
    ),
    // An invoice issued before VAT existed in the schema was billed for
    // exactly its amount, with no tax line. Reading it back as
    // subtotal = amount, rate = 0 says precisely that, and keeps its
    // total where it was.
    subtotal:
      r.subtotal_centavos === null || r.subtotal_centavos === undefined
        ? amount
        : Math.round(Number(r.subtotal_centavos)) / 100,
    vat_rate: Number(r.vat_rate ?? 0),
    amount,
    currency: (r.currency as string) ?? "PHP",
    status: r.status as InvoiceStatus,
    issued_at: r.issued_at as string,
    due_at,
    paid_at: (r.paid_at as string | null) ?? null,
    notes: (r.notes as string | undefined) ?? undefined,
    contract_doc_id: (r.contract_doc_id as string | null) ?? null,
    created_by: r.created_by as string,
  };
}

/**
 * Guarantees every invoice has a schedule to read.
 *
 * Invoices raised before payment plans existed carry none, so they're
 * presented as a single instalment for the full amount — which is what
 * they always were. Nothing on disk is rewritten.
 */
export function normalizeInstallments(
  raw: InvoiceInstallment[] | null | undefined,
  amount: number,
  due_at: string,
): InvoiceInstallment[] {
  if (raw && raw.length > 0) return raw;
  return [{ id: "full", label: "Full payment", amount, due_at }];
}

/** File-store rows go through the same backfill the Supabase rows do. */
function withSchedule(i: Invoice): Invoice {
  return {
    ...i,
    installments: normalizeInstallments(i.installments, i.amount, i.due_at),
    subtotal: i.subtotal ?? i.amount,
    vat_rate: i.vat_rate ?? 0,
  };
}

export const Invoices = {
  async listAll(): Promise<Invoice[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("invoices")
        .select("*")
        .order("issued_at", { ascending: false });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(rowToInvoice);
    }

    const file = await readFileStore();
    return [...file.invoices]
      .map(withSchedule)
      .sort(
        (a, b) =>
          new Date(b.issued_at).getTime() - new Date(a.issued_at).getTime(),
      );
  },

  /** The invoices one customer can see and pay, newest first. */
  async listForCustomer(email: string): Promise<Invoice[]> {
    const addr = email.trim().toLowerCase();
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("invoices")
        .select("*")
        .ilike("customer_email", likeEscape(addr))
        .order("issued_at", { ascending: false });
      if (error) throw error;
      return (data as Record<string, unknown>[])
        .map(rowToInvoice)
        // A draft hasn't been sent yet — it isn't a claim on the
        // customer's money until finance says it is.
        .filter((i) => i.status !== "draft");
    }

    const all = await this.listAll();
    return all.filter(
      (i) =>
        i.customer_email.toLowerCase() === addr && i.status !== "draft",
    );
  },

  async listForLead(lead_id: string): Promise<Invoice[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("invoices")
        .select("*")
        .eq("lead_id", lead_id)
        .order("issued_at", { ascending: false });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(rowToInvoice);
    }

    const all = await this.listAll();
    return all.filter((i) => i.lead_id === lead_id);
  },

  async byId(id: string): Promise<Invoice | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("invoices")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data ? rowToInvoice(data as Record<string, unknown>) : null;
    }

    const file = await readFileStore();
    const found = file.invoices.find((i) => i.id === id);
    return found ? withSchedule(found) : null;
  },

  async create(input: {
    lead: ProjectLead;
    items: InvoiceItem[];
    due_at: string;
    /** Omit for "due in full on due_at". */
    installments?: Array<{ label: string; amount: number; due_at: string }>;
    contract_doc_id?: string | null;
    /** e.g. 0.12. Defaults to 0 — the caller decides, not the store. */
    vat_rate?: number;
    notes?: string;
    created_by: string;
  }): Promise<{ ok: true; invoice: Invoice }> {
    const sb = getSupabaseAdmin();
    const year = new Date().getFullYear();

    // Numbered at creation and stored, so an issued invoice number never
    // shifts when another is added or voided.
    // The highest number used this year, not how many there are: once an
    // invoice is deleted, a count repeats a number that's still taken
    // (live: 0001-0003, 0005, 0006 gave a second 0006 and the insert failed).
    const highest = (numbers: string[]) =>
      numbers.reduce((max, n) => {
        const m = /^INV-\d{4}-(\d+)$/.exec(n);
        return m ? Math.max(max, Number(m[1])) : max;
      }, 0);
    let usedThisYear: number;
    let file: FileShape | null = null;
    if (sb) {
      const { data, error } = await sb
        .from("invoices")
        .select("number")
        .like("number", `INV-${year}-%`);
      if (error) throw error;
      usedThisYear = highest((data as { number: string }[]).map((r) => r.number));
    } else {
      file = await readFileStore();
      usedThisYear = highest(file.invoices.map((i) => i.number).filter((n) => n.startsWith(`INV-${year}-`)));
    }

    const subtotal = input.items.reduce(
      (sum, it) => sum + it.quantity * it.unit_amount,
      0,
    );
    const vat_rate = input.vat_rate ?? 0;
    // Rounded to the peso once, here, so the tax line on the document
    // and the balance the customer pays can never differ by a centavo.
    const amount = Math.round(subtotal * (1 + vat_rate));

    const installments: InvoiceInstallment[] =
      input.installments && input.installments.length > 0
        ? input.installments.map((s, i) => ({
            id: `${uuid()}-${i}`,
            label: s.label.trim() || `Instalment ${i + 1}`,
            amount: s.amount,
            due_at: s.due_at,
          }))
        : normalizeInstallments(null, amount, input.due_at);

    const invoice: Invoice = {
      id: `inv-${uuid()}`,
      number: `INV-${year}-${String(usedThisYear + 1).padStart(4, "0")}`,
      lead_id: input.lead.id,
      lead_title: input.lead.title,
      customer_name: input.lead.customerName,
      customer_email: input.lead.customerEmail,
      organization: input.lead.organization,
      items: input.items,
      installments,
      subtotal,
      vat_rate,
      amount,
      currency: "PHP",
      status: "draft",
      issued_at: new Date().toISOString(),
      due_at: input.due_at,
      notes: input.notes?.trim() || undefined,
      contract_doc_id: input.contract_doc_id ?? null,
      created_by: input.created_by,
      paid_at: null,
    };

    if (sb) {
      let { data, error } = await sb
        .from("invoices")
        .insert(invoiceToRow(invoice))
        .select("*")
        .single();
      // Two invoices raised at the same moment can pick the same number:
      // take the next one and try once more.
      if (error?.code === "23505") {
        invoice.number = `INV-${year}-${String(usedThisYear + 2).padStart(4, "0")}`;
        ({ data, error } = await sb.from("invoices").insert(invoiceToRow(invoice)).select("*").single());
      }
      if (error) throw error;
      return { ok: true, invoice: rowToInvoice(data as Record<string, unknown>) };
    }

    file!.invoices.unshift(invoice);
    await writeFileStore(file!);
    return { ok: true, invoice };
  },

  async setStatus(
    id: string,
    status: InvoiceStatus,
  ): Promise<{ ok: true; invoice: Invoice } | { ok: false; reason: "not_found" }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const existing = await this.byId(id);
      if (!existing) return { ok: false, reason: "not_found" };
      const { data, error } = await sb
        .from("invoices")
        .update({
          status,
          paid_at:
            status === "paid"
              ? (existing.paid_at ?? new Date().toISOString())
              : null,
        })
        .eq("id", id)
        .select("*")
        .maybeSingle();
      if (error) throw error;
      if (!data) return { ok: false, reason: "not_found" };
      return { ok: true, invoice: rowToInvoice(data as Record<string, unknown>) };
    }

    const file = await readFileStore();
    const idx = file.invoices.findIndex((i) => i.id === id);
    if (idx === -1) return { ok: false, reason: "not_found" };

    file.invoices[idx] = {
      ...file.invoices[idx]!,
      status,
      paid_at:
        status === "paid"
          ? (file.invoices[idx]!.paid_at ?? new Date().toISOString())
          : null,
    };
    await writeFileStore(file);
    return { ok: true, invoice: withSchedule(file.invoices[idx]!) };
  },

  /**
   * Replace an invoice's payment plan.
   *
   * A schedule set at creation isn't final: terms get renegotiated, a
   * client asks to split what was a single payment, and invoices raised
   * before plans existed carry none at all. The invoice total doesn't
   * move — only how it's carved up.
   *
   * Payments already applied to a tranche that no longer exists aren't
   * lost or re-pointed. invoiceBalance() spills any payment whose
   * instalment it can't find down the schedule oldest-first, which is
   * how a bookkeeper would apply it on paper, so the totals stay right
   * whatever the new shape is.
   */
  async setInstallments(
    id: string,
    plan: Array<{ label: string; amount: number; due_at: string }>,
  ): Promise<
    { ok: true; invoice: Invoice } | { ok: false; reason: "not_found" }
  > {
    const installments: InvoiceInstallment[] = plan.map((s, i) => ({
      id: `${uuid()}-${i}`,
      label: s.label.trim() || `Instalment ${i + 1}`,
      amount: s.amount,
      due_at: s.due_at,
    }));

    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("invoices")
        .update({ installments })
        .eq("id", id)
        .select("*")
        .maybeSingle();
      if (error) throw error;
      if (!data) return { ok: false, reason: "not_found" };
      return { ok: true, invoice: rowToInvoice(data as Record<string, unknown>) };
    }

    const file = await readFileStore();
    const idx = file.invoices.findIndex((i) => i.id === id);
    if (idx === -1) return { ok: false, reason: "not_found" };
    file.invoices[idx] = { ...file.invoices[idx]!, installments };
    await writeFileStore(file);
    return { ok: true, invoice: withSchedule(file.invoices[idx]!) };
  },

  /**
   * Re-derive an invoice's status from the money actually received.
   *
   * Called after every payment applied to it, from either side — the
   * customer paying online or the accountant encoding cash. The invoice
   * flips to "paid" only when the balance is clear, so a downpayment
   * leaves it outstanding for exactly the right amount and nobody has to
   * remember to move the status by hand.
   */
  async settle(
    id: string,
  ): Promise<{ paid: number; balance: number; settled: boolean }> {
    const invoice = await this.byId(id);
    if (!invoice) return { paid: 0, balance: 0, settled: false };

    const payments = await Payments.listForInvoice(id);
    const paid = payments
      .filter((p) => p.status === "verified")
      .reduce((sum, p) => sum + p.amount, 0);
    const balance = Math.max(0, invoice.amount - paid);
    const settled = balance <= 0;

    if (settled && invoice.status !== "paid") {
      await this.setStatus(id, "paid");
    } else if (!settled && invoice.status === "paid") {
      // A correction that reopens a balance shouldn't leave the invoice
      // claiming it's settled.
      await this.setStatus(id, "sent");
    }

    return { paid, balance, settled };
  },
};

/* ─── API: Audit log ─────────────────────────────────────────────────── */

function auditToRow(e: AuditEvent): Record<string, unknown> {
  return {
    id: e.id,
    at: e.at,
    actor_name: e.actor_name,
    actor_email: e.actor_email ?? null,
    actor_role: e.actor_role,
    action: e.action,
    entity_kind: e.entity_kind,
    entity_id: e.entity_id ?? null,
    summary: e.summary,
    amount_centavos:
      e.amount === undefined ? null : Math.round(e.amount * 100),
    meta: e.meta ?? null,
  };
}

function rowToAudit(r: Record<string, unknown>): AuditEvent {
  const cents = r.amount_centavos as number | null;
  return {
    id: r.id as string,
    at: r.at as string,
    actor_name: r.actor_name as string,
    actor_email: (r.actor_email as string | undefined) ?? undefined,
    actor_role: r.actor_role as string,
    action: r.action as AuditAction,
    entity_kind: r.entity_kind as AuditEvent["entity_kind"],
    entity_id: (r.entity_id as string | undefined) ?? undefined,
    summary: r.summary as string,
    amount: cents === null || cents === undefined ? undefined : cents / 100,
    meta: (r.meta as Record<string, string> | null) ?? undefined,
  };
}

export const Audit = {
  /** Append an event. Never throws — logging must not break the action. */
  async log(
    input: Omit<AuditEvent, "id" | "at"> & { at?: string },
  ): Promise<void> {
    const event: AuditEvent = {
      ...input,
      id: `audit-${uuid()}`,
      at: input.at ?? new Date().toISOString(),
    };

    try {
      const sb = getSupabaseAdmin();
      if (sb) {
        const { error } = await sb.from("audit_log").insert(auditToRow(event));
        if (error) throw error;
        return;
      }

      const file = await readFileStore();
      file.audit_log.unshift(event);
      // The demo store lives in memory on Vercel; cap it so a long-running
      // instance can't grow without bound.
      if (file.audit_log.length > 2000) {
        file.audit_log = file.audit_log.slice(0, 2000);
      }
      await writeFileStore(file);
    } catch (err) {
      console.warn("[audit] failed to record event:", err);
    }
  },

  async list(): Promise<AuditEvent[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("audit_log")
        .select("*")
        .order("at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(rowToAudit);
    }

    const file = await readFileStore();
    return [...file.audit_log].sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
    );
  },

  /** Everything that touched one entity, oldest first — a mini timeline. */
  async forEntity(entityId: string): Promise<AuditEvent[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("audit_log")
        .select("*")
        .eq("entity_id", entityId)
        .order("at", { ascending: true });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map(rowToAudit);
    }

    const file = await readFileStore();
    return file.audit_log
      .filter((e) => e.entity_id === entityId)
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  },
};

/** Strips the heavy base64 payload before returning to UI lists; preserves a hasBytes flag. */
/* ─── API: Courses ───────────────────────────────────────────────────── */

export type SectionType = "description" | "file" | "multiplechoice";

export type SectionOption = {
  id: string;
  text: string;
  isCorrect: boolean;
  sequence: number;
};

/**
 * One block inside a lesson.
 *
 * The order matters and is the reason sections are rows: a video sits in
 * the middle of a lesson with commentary above it and a question below,
 * and that arrangement cannot be held in a single content column.
 */
export type CourseSection = {
  id: string;
  lessonId: string;
  title: string;
  type: SectionType;
  /** Prose for "description"; the question prompt for "multiplechoice". */
  body?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  fileSize?: number | null;
  hasFile?: boolean;
  sequence: number;
  options: SectionOption[];
};

/** A page of a course. */
export type CourseLesson = {
  id: string;
  courseId: string;
  title: string;
  sequence: number;
  sections: CourseSection[];
};

export type ManagedCourse = {
  id: string;
  title: string;
  tagline: string;
  category: string;
  tier: "free" | "premium";
  level: string;
  duration: string;
  price?: number | null;
  instructor: string;
  /** base64 data URL. The card in the Learning Hub is what it's for. */
  coverImage?: string | null;
  /**
   * Asynchronous: self-paced, open whenever it is shared with someone.
   * Synchronous: used in a session, and opened with that session's code
   * (the team's paper, 13 October 2026). Migration 031.
   */
  delivery: CourseDelivery;
  /**
   * The whole lifecycle, in one boolean.
   *
   * A draft is editable and deletable because nobody has it yet. A
   * published course is neither: learners have enrolled against it, paid
   * for it, and are part-way through its material. Editing the thing
   * underneath them — or deleting it — would rewrite what they bought.
   */
  published: boolean;
  publishedAt?: string | null;
  createdBy: string;
  createdAt: string;
  lessons: CourseLesson[];
  /** "What you'll walk away with": up to a dozen short outcomes. */
  highlights?: string[];
};

function rowToOption(r: Record<string, unknown>): SectionOption {
  return {
    id: r.id as string,
    text: (r.text as string) ?? "",
    isCorrect: Boolean(r.is_correct),
    sequence: Number(r.sequence ?? 1),
  };
}

function rowToSection(r: Record<string, unknown>): CourseSection {
  return {
    id: r.id as string,
    lessonId: r.lesson_id as string,
    title: (r.title as string) ?? "",
    type: ((r.type as SectionType) ?? "description"),
    body: (r.body as string) ?? null,
    fileName: (r.file_name as string) ?? null,
    fileType: (r.file_type as string) ?? null,
    fileSize: r.file_size == null ? null : Number(r.file_size),
    hasFile: Boolean(r.file_data) || Boolean(r.file_name),
    sequence: Number(r.sequence ?? 1),
    options: Array.isArray(r.options)
      ? (r.options as Record<string, unknown>[])
          .map(rowToOption)
          .sort((a, b) => a.sequence - b.sequence)
      : [],
  };
}

function rowToLesson(r: Record<string, unknown>): CourseLesson {
  return {
    id: r.id as string,
    courseId: r.course_id as string,
    title: (r.title as string) ?? "",
    sequence: Number(r.sequence ?? 1),
    sections: Array.isArray(r.sections)
      ? (r.sections as Record<string, unknown>[])
          .map(rowToSection)
          .sort((a, b) => a.sequence - b.sequence)
      : [],
  };
}

function rowToCourse(r: Record<string, unknown>): ManagedCourse {
  return {
    id: r.id as string,
    title: (r.title as string) ?? "",
    tagline: (r.tagline as string) ?? "",
    category: (r.category as string) ?? "",
    tier: ((r.tier as "free" | "premium") ?? "free"),
    delivery: r.delivery === "sync" ? "sync" : "async",
    level: (r.level as string) ?? "",
    duration: (r.duration as string) ?? "",
    price: r.price == null ? null : Number(r.price),
    instructor: (r.instructor as string) ?? "Coach Tina Sioson",
    coverImage: (r.cover_image as string) ?? null,
    highlights: Array.isArray(r.highlights)
      ? (r.highlights as unknown[]).map((h) => String(h)).filter((h) => h.trim())
      : [],
    published: Boolean(r.published),
    publishedAt: (r.published_at as string) ?? null,
    createdBy: (r.created_by as string) ?? "Coach Tina Sioson",
    createdAt: (r.created_at as string) ?? new Date().toISOString(),
    // Array-guarded, not null-guarded. `courses.lessons` is an integer
    // column holding the lesson count, and the relation below is aliased
    // away from it for that reason — but a `?? []` would still have let
    // the number through, since 0 is neither null nor undefined, and
    // .map on a number is what took the Courses page down.
    lessons: Array.isArray(r.course_pages)
      ? (r.course_pages as Record<string, unknown>[])
          .map(rowToLesson)
          .sort((a, b) => a.sequence - b.sequence)
      : [],
  };
}

/**
 * Course, lessons, sections and options in one round trip.
 *
 * file_data is excluded on purpose — a lesson with three videos in it
 * would otherwise ship tens of megabytes of base64 into a list view that
 * only wants to know the files exist.
 */
const COURSE_SELECT =
  "*, course_pages:course_lessons(id,course_id,title,sequence," +
  "sections:course_sections(id,lesson_id,title,type,body,file_name,file_type," +
  "file_size,sequence,options:section_options(id,section_id,text,is_correct,sequence)))";

/**
 * Course authoring.
 *
 * The one rule that shapes all of it: publishing is a one-way door. A
 * draft belongs to the author and can be changed or thrown away; a
 * published course belongs to the people who enrolled in it, and the
 * system will not let it be edited or deleted out from under them.
 */
export const Courses = {
  async list(): Promise<ManagedCourse[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("courses")
        .select(COURSE_SELECT)
        .order("created_at", { ascending: false });
      if (error) {
        // Migration 016 not applied yet. Same deploy-order gap as
        // everywhere else: serve courses without their lessons rather
        // than failing the page outright.
        if (!SCHEMA_GAP.has(String(error.code))) throw error;
        const flat = await sb
          .from("courses")
          .select("*")
          .order("created_at", { ascending: false });
        if (flat.error) throw flat.error;
        return (flat.data as unknown as Record<string, unknown>[]).map(rowToCourse);
      }
      return (data as unknown as Record<string, unknown>[]).map(rowToCourse);
    }

    const file = await readFileStore();
    return [...file.managed_courses].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async byId(id: string): Promise<ManagedCourse | null> {
    const all = await Courses.list();
    return all.find((c) => c.id === id) ?? null;
  },

  async create(input: {
    title: string;
    tagline: string;
    category: string;
    tier: "free" | "premium";
    delivery?: CourseDelivery;
    level: string;
    duration: string;
    price?: number | null;
    instructor: string;
    coverImage?: string | null;
    highlights?: string[];
    createdBy: string;
  }): Promise<{ ok: true; course: ManagedCourse } | { ok: false; reason: string }> {
    const id = slugifyCourse(input.title);
    if (!id) return { ok: false, reason: "bad_title" };
    if (await Courses.byId(id)) return { ok: false, reason: "duplicate" };

    const course: ManagedCourse = {
      id,
      title: input.title.trim(),
      tagline: input.tagline.trim(),
      category: input.category.trim(),
      tier: input.tier,
      delivery: input.delivery ?? "async",
      level: input.level.trim(),
      duration: input.duration.trim(),
      price: input.tier === "premium" ? (input.price ?? 0) : null,
      instructor: input.instructor.trim() || "Coach Tina Sioson",
      coverImage: input.coverImage ?? null,
      // Always a draft. Nothing is publishable before it has a lesson.
      published: false,
      publishedAt: null,
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
      lessons: [],
      highlights: (input.highlights ?? []).map((h) => h.trim()).filter(Boolean),
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const row: Record<string, unknown> = {
        id: course.id,
        title: course.title,
        tagline: course.tagline,
        category: course.category,
        tier: course.tier,
        delivery: course.delivery,
        level: course.level,
        duration: course.duration,
        lessons: 0,
        price: course.price,
        instructor: course.instructor,
        cover_image: course.coverImage,
        highlights: course.highlights ?? [],
        published: false,
        created_by: course.createdBy,
      };
      let { error } = await sb.from("courses").insert(row);
      // Before migration 031 there is no delivery column: the course is
      // saved without it, and reads as asynchronous.
      if (error && SCHEMA_GAP.has(String(error.code))) {
        const { delivery: _d, ...rest } = row;
        ({ error } = await sb.from("courses").insert(rest));
        course.delivery = "async";
      }
      if (error) throw error;
      return { ok: true, course };
    }

    const file = await readFileStore();
    file.managed_courses.unshift(course);
    await writeFileStore(file);
    return { ok: true, course };
  },

  async update(
    id: string,
    patch: Partial<{
      title: string;
      tagline: string;
      category: string;
      tier: "free" | "premium";
      level: string;
      duration: string;
      price: number | null;
      instructor: string;
      coverImage: string | null;
    }>,
  ): Promise<{ ok: true } | { ok: false; reason: string }> {
    const course = await Courses.byId(id);
    if (!course) return { ok: false, reason: "not_found" };
    if (course.published) return { ok: false, reason: "published" };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { coverImage, ...rest } = patch;
      const row: Record<string, unknown> = { ...rest };
      if (coverImage !== undefined) row.cover_image = coverImage;
      const { error } = await sb.from("courses").update(row).eq("id", id);
      if (error) throw error;
      return { ok: true };
    }

    const file = await readFileStore();
    const target = file.managed_courses.find((c) => c.id === id);
    if (!target) return { ok: false, reason: "not_found" };
    Object.assign(target, patch);
    await writeFileStore(file);
    return { ok: true };
  },

  /**
   * Asynchronous or synchronous — settable on a published course too: it
   * changes how the course opens, not what is in it. The built-in courses
   * keep theirs in the course row (Supabase) or in course_delivery (file).
   */
  async setDelivery(
    id: string,
    delivery: CourseDelivery,
  ): Promise<{ ok: true } | { ok: false; reason: "not_found" | "needs_migration" }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.from("courses").update({ delivery }).eq("id", id).select("id");
      if (error && SCHEMA_GAP.has(String(error.code))) return { ok: false, reason: "needs_migration" };
      if (error) throw error;
      if (!data || data.length === 0) return { ok: false, reason: "not_found" };
      return { ok: true };
    }
    const file = await readFileStore();
    const managed = file.managed_courses.find((c) => c.id === id);
    if (managed) managed.delivery = delivery;
    else (file.course_delivery ??= {})[id] = delivery;
    await writeFileStore(file);
    return { ok: true };
  },

  /** Every course's delivery that has been set, by course id. */
  async deliveries(): Promise<Map<string, CourseDelivery>> {
    const out = new Map<string, CourseDelivery>();
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.from("courses").select("id, delivery");
      if (error) return out; // before migration 031: every course is asynchronous
      for (const r of (data ?? []) as Record<string, unknown>[]) {
        out.set(r.id as string, r.delivery === "sync" ? "sync" : "async");
      }
      return out;
    }
    const file = await readFileStore();
    for (const [id, d] of Object.entries(file.course_delivery ?? {})) out.set(id, d);
    for (const c of file.managed_courses) out.set(c.id, c.delivery ?? "async");
    return out;
  },

  /** One way. There is deliberately no unpublish. */
  async publish(id: string): Promise<{ ok: true } | { ok: false; reason: string }> {
    const course = await Courses.byId(id);
    if (!course) return { ok: false, reason: "not_found" };
    if (course.published) return { ok: false, reason: "already_published" };

    // Publishing an empty course puts something purchasable in the
    // catalog that opens to nothing.
    const sections = course.lessons.reduce((n, l) => n + l.sections.length, 0);
    if (course.lessons.length === 0 || sections === 0) {
      return { ok: false, reason: "no_material" };
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb
        .from("courses")
        .update({
          published: true,
          published_at: new Date().toISOString(),
          lessons: course.lessons.length,
        })
        .eq("id", id);
      if (error) throw error;
      return { ok: true };
    }

    const file = await readFileStore();
    const target = file.managed_courses.find((c) => c.id === id);
    if (!target) return { ok: false, reason: "not_found" };
    target.published = true;
    target.publishedAt = new Date().toISOString();
    await writeFileStore(file);
    return { ok: true };
  },

  async remove(id: string): Promise<{ ok: true } | { ok: false; reason: string }> {
    const course = await Courses.byId(id);
    if (!course) return { ok: false, reason: "not_found" };
    if (course.published) return { ok: false, reason: "published" };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("courses").delete().eq("id", id);
      if (error) throw error;
      return { ok: true };
    }

    const file = await readFileStore();
    file.managed_courses = file.managed_courses.filter((c) => c.id !== id);
    await writeFileStore(file);
    return { ok: true };
  },

  /* ─── Lessons ──────────────────────────────────────────────────────── */

  async addLesson(
    courseId: string,
    title: string,
  ): Promise<{ ok: true; lesson: CourseLesson } | { ok: false; reason: string }> {
    const course = await Courses.byId(courseId);
    if (!course) return { ok: false, reason: "not_found" };
    if (course.published) return { ok: false, reason: "published" };

    const lesson: CourseLesson = {
      id: `les-${uuid()}`,
      courseId,
      title: title.trim(),
      sequence: course.lessons.reduce((max, l) => Math.max(max, l.sequence), 0) + 1,
      sections: [],
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("course_lessons").insert({
        id: lesson.id,
        course_id: courseId,
        title: lesson.title,
        sequence: lesson.sequence,
      });
      if (error) throw error;
      return { ok: true, lesson };
    }

    const file = await readFileStore();
    const target = file.managed_courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, reason: "not_found" };
    target.lessons.push(lesson);
    await writeFileStore(file);
    return { ok: true, lesson };
  },

  async renameLesson(
    courseId: string,
    lessonId: string,
    title: string,
  ): Promise<{ ok: true } | { ok: false; reason: string }> {
    const course = await Courses.byId(courseId);
    if (!course) return { ok: false, reason: "not_found" };
    if (course.published) return { ok: false, reason: "published" };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb
        .from("course_lessons")
        .update({ title: title.trim() })
        .eq("id", lessonId);
      if (error) throw error;
      return { ok: true };
    }

    const file = await readFileStore();
    const lesson = file.managed_courses
      .find((c) => c.id === courseId)
      ?.lessons.find((l) => l.id === lessonId);
    if (!lesson) return { ok: false, reason: "not_found" };
    lesson.title = title.trim();
    await writeFileStore(file);
    return { ok: true };
  },

  async removeLesson(
    courseId: string,
    lessonId: string,
  ): Promise<{ ok: true } | { ok: false; reason: string }> {
    const course = await Courses.byId(courseId);
    if (!course) return { ok: false, reason: "not_found" };
    if (course.published) return { ok: false, reason: "published" };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("course_lessons").delete().eq("id", lessonId);
      if (error) throw error;
      return { ok: true };
    }

    const file = await readFileStore();
    const target = file.managed_courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, reason: "not_found" };
    target.lessons = target.lessons.filter((l) => l.id !== lessonId);
    await writeFileStore(file);
    return { ok: true };
  },

  /* ─── Sections ─────────────────────────────────────────────────────── */

  async addSection(
    courseId: string,
    lessonId: string,
    input: {
      title: string;
      type: SectionType;
      body?: string;
      fileName?: string;
      fileType?: string;
      fileSize?: number;
      base64?: string;
      options?: Array<{ text: string; isCorrect: boolean }>;
    },
  ): Promise<{ ok: true; section: CourseSection } | { ok: false; reason: string }> {
    const course = await Courses.byId(courseId);
    if (!course) return { ok: false, reason: "not_found" };
    if (course.published) return { ok: false, reason: "published" };

    const lesson = course.lessons.find((l) => l.id === lessonId);
    if (!lesson) return { ok: false, reason: "not_found" };

    const sectionId = `sec-${uuid()}`;
    const section: CourseSection = {
      id: sectionId,
      lessonId,
      title: input.title.trim(),
      type: input.type,
      body: input.body?.trim() || null,
      fileName: input.fileName ?? null,
      fileType: input.fileType ?? null,
      fileSize: input.fileSize ?? null,
      hasFile: Boolean(input.base64),
      sequence:
        lesson.sections.reduce((max, s) => Math.max(max, s.sequence), 0) + 1,
      options: (input.options ?? []).map((o, i) => ({
        id: `opt-${uuid()}`,
        text: o.text.trim(),
        isCorrect: o.isCorrect,
        sequence: i + 1,
      })),
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("course_sections").insert({
        id: section.id,
        lesson_id: lessonId,
        title: section.title,
        type: section.type,
        body: section.body,
        file_name: section.fileName,
        file_type: section.fileType,
        file_size: section.fileSize,
        file_data: input.base64 ?? null,
        sequence: section.sequence,
      });
      if (error) throw error;

      if (section.options.length) {
        const { error: oErr } = await sb.from("section_options").insert(
          section.options.map((o) => ({
            id: o.id,
            section_id: sectionId,
            text: o.text,
            is_correct: o.isCorrect,
            sequence: o.sequence,
          })),
        );
        if (oErr) throw oErr;
      }
      return { ok: true, section };
    }

    const file = await readFileStore();
    const target = file.managed_courses
      .find((c) => c.id === courseId)
      ?.lessons.find((l) => l.id === lessonId);
    if (!target) return { ok: false, reason: "not_found" };
    target.sections.push(section);
    await writeFileStore(file);
    return { ok: true, section };
  },

  async removeSection(
    courseId: string,
    sectionId: string,
  ): Promise<{ ok: true } | { ok: false; reason: string }> {
    const course = await Courses.byId(courseId);
    if (!course) return { ok: false, reason: "not_found" };
    if (course.published) return { ok: false, reason: "published" };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb
        .from("course_sections")
        .delete()
        .eq("id", sectionId);
      if (error) throw error;
      return { ok: true };
    }

    const file = await readFileStore();
    const target = file.managed_courses.find((c) => c.id === courseId);
    if (!target) return { ok: false, reason: "not_found" };
    for (const l of target.lessons) {
      l.sections = l.sections.filter((s) => s.id !== sectionId);
    }
    await writeFileStore(file);
    return { ok: true };
  },

  /** The bytes of one file section, for download. */
  async sectionFile(
    sectionId: string,
  ): Promise<{ name: string; type: string; base64: string } | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("course_sections")
        .select("file_name,file_type,file_data")
        .eq("id", sectionId)
        .maybeSingle();
      if (error || !data?.file_data) return null;
      return {
        name: (data.file_name as string) ?? "file",
        type: (data.file_type as string) ?? "application/octet-stream",
        base64: data.file_data as string,
      };
    }
    // The file store keeps no bytes for sections — nothing to hand back.
    return null;
  },
};

/** Course ids are slugs — they appear in the Learning Hub URL. */
function slugifyCourse(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/* ─── API: Meetings ──────────────────────────────────────────────────── */

export const Meetings = {
  /**
   * Establish the plan: how many sessions the contract bought, and a row
   * for each one.
   *
   * Growing a plan appends; shrinking one only ever removes sessions from
   * the end that nobody has touched. A meeting that has been booked or
   * attended is a fact about the engagement, and retyping a number in a
   * form is not grounds for deleting it — so the shrink stops when it
   * reaches one, and reports the count it actually reached.
   */
  async setPlan(
    leadId: string,
    count: number,
  ): Promise<{ ok: true; contracted: number; planned: number } | { ok: false; reason: string }> {
    if (!Number.isInteger(count) || count < 0 || count > 200) {
      return { ok: false, reason: "out_of_range" };
    }

    const lead = await ProjectLeads.byId(leadId);
    if (!lead) return { ok: false, reason: "not_found" };

    const existing = [...lead.meetings].sort((a, b) => a.seq - b.seq);
    const keep: Meeting[] = [];
    const remove: Meeting[] = [];

    for (const m of existing) {
      if (m.seq <= count) {
        keep.push(m);
        continue;
      }
      // Beyond the new count — droppable only if untouched.
      if (m.scheduledAt || m.attendance || m.replacesMeetingId) keep.push(m);
      else remove.push(m);
    }

    const highest = keep.reduce((max, m) => Math.max(max, m.seq), 0);
    const add: Meeting[] = [];
    for (let seq = highest + 1; seq <= count; seq++) {
      add.push(newMeeting(leadId, seq));
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      if (remove.length) {
        await sb
          .from("lead_meetings")
          .delete()
          .in("id", remove.map((m) => m.id));
      }
      if (add.length) {
        const { error } = await sb
          .from("lead_meetings")
          .insert(add.map(meetingToRow));
        if (error) throw error;
      }
      const { error: upErr } = await sb
        .from("project_leads")
        .update({ contracted_meetings: count })
        .eq("id", leadId);
      if (upErr) throw upErr;
      return { ok: true, contracted: count, planned: keep.length + add.length };
    }

    const file = await readFileStore();
    const target = file.project_leads.find((l) => l.id === leadId);
    if (!target) return { ok: false, reason: "not_found" };
    target.contractedMeetings = count;
    target.meetings = [...keep, ...add].sort((a, b) => a.seq - b.seq);
    await writeFileStore(file);
    return { ok: true, contracted: count, planned: target.meetings.length };
  },

  /**
   * Record whether the client turned up. Writes once.
   *
   * The database trigger from migration 014 is the real guard; this check
   * exists so the console can say why rather than surfacing a constraint
   * violation, and so the file-store backend behaves the same way.
   */
  async markAttendance(
    leadId: string,
    meetingId: string,
    attendance: MeetingAttendance,
    markedBy: string,
    /** Why it didn't push through — kept only with no_show. */
    missedReason?: string | null,
    /** Held: the connected course its code opens (null: all of them). */
    courseId?: string | null,
  ): Promise<
    | { ok: true; meeting: Meeting; codeIssued: boolean }
    | { ok: false; reason: string }
  > {
    const lead = await ProjectLeads.byId(leadId);
    if (!lead) return { ok: false, reason: "not_found" };

    const meeting = lead.meetings.find((m) => m.id === meetingId);
    if (!meeting) return { ok: false, reason: "not_found" };
    if (meeting.attendanceMarkedAt) return { ok: false, reason: "already_marked" };
    if (!meeting.scheduledAt) return { ok: false, reason: "not_scheduled" };

    const why = attendance === "no_show" ? missedReason?.trim() || null : null;
    // A held session gets the code its attendees type to open the course
    // used that day (client, 10 October 2026).
    const code = attendance === "present" ? makeSessionCode(lead.meetings) : null;
    const patch = {
      attendance,
      attendance_marked_at: new Date().toISOString(),
      attendance_marked_by: markedBy,
      ...(why ? { missed_reason: why } : {}),
    };
    const codePatch = code ? { access_code: code, course_id: courseId ?? null } : {};
    let codeIssued = Boolean(code);

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb
        .from("lead_meetings")
        .update({ ...patch, ...codePatch })
        .eq("id", meetingId);
      // The reason column comes with migration 029. Until it has run the
      // whole update is refused, so nothing is half-recorded — the console
      // says which migration to run instead.
      if (error && why && /missed_reason/.test(`${error.message} ${error.details ?? ""}`)) {
        return { ok: false, reason: "needs_migration" };
      }
      // The code's columns come with migration 030: attendance is still
      // recorded without them, and the code can be issued once it runs.
      if (error && code && SCHEMA_GAP.has(String(error.code))) {
        const { error: again } = await sb.from("lead_meetings").update(patch).eq("id", meetingId);
        if (again) throw again;
        codeIssued = false;
      } else if (error) throw error;
    } else {
      const file = await readFileStore();
      const target = file.project_leads
        .find((l) => l.id === leadId)
        ?.meetings.find((m) => m.id === meetingId);
      if (!target) return { ok: false, reason: "not_found" };
      target.attendance = attendance;
      target.attendanceMarkedAt = patch.attendance_marked_at;
      target.attendanceMarkedBy = markedBy;
      target.missedReason = why;
      if (code) {
        target.accessCode = code;
        target.courseId = courseId ?? null;
      }
      await writeFileStore(file);
    }

    return {
      ok: true,
      codeIssued,
      meeting: {
        ...meeting,
        attendance,
        attendanceMarkedAt: patch.attendance_marked_at,
        attendanceMarkedBy: markedBy,
        missedReason: why,
        ...(codeIssued ? { accessCode: code, courseId: courseId ?? null } : {}),
      },
    };
  },

  /**
   * Issue (or re-point) a held session's code: a new code when it has
   * none — a session marked held before codes existed — and the course it
   * opens. A code already handed out keeps its letters; only its course
   * can change.
   */
  async issueCode(
    leadId: string,
    meetingId: string,
    courseId: string | null,
  ): Promise<{ ok: true; code: string } | { ok: false; reason: string }> {
    const lead = await ProjectLeads.byId(leadId);
    if (!lead) return { ok: false, reason: "not_found" };
    const meeting = lead.meetings.find((m) => m.id === meetingId);
    if (!meeting) return { ok: false, reason: "not_found" };
    if (meeting.attendance !== "present") return { ok: false, reason: "not_held" };
    const code = meeting.accessCode || makeSessionCode(lead.meetings);

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb
        .from("lead_meetings")
        .update({ access_code: code, course_id: courseId })
        .eq("id", meetingId);
      if (error && SCHEMA_GAP.has(String(error.code))) return { ok: false, reason: "needs_migration" };
      if (error) throw error;
      return { ok: true, code };
    }
    const file = await readFileStore();
    const target = file.project_leads
      .find((l) => l.id === leadId)
      ?.meetings.find((m) => m.id === meetingId);
    if (!target) return { ok: false, reason: "not_found" };
    target.accessCode = code;
    target.courseId = courseId;
    await writeFileStore(file);
    return { ok: true, code };
  },

  /** Put a date on a session. Re-datable until attendance is recorded. */
  async schedule(
    leadId: string,
    meetingId: string,
    scheduledAt: string | null,
  ): Promise<{ ok: true } | { ok: false; reason: string }> {
    const lead = await ProjectLeads.byId(leadId);
    if (!lead) return { ok: false, reason: "not_found" };
    const meeting = lead.meetings.find((m) => m.id === meetingId);
    if (!meeting) return { ok: false, reason: "not_found" };
    // Moving a session someone has already been marked present for would
    // put the record and the calendar into disagreement.
    if (meeting.attendanceMarkedAt) return { ok: false, reason: "already_marked" };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb
        .from("lead_meetings")
        .update({ scheduled_at: scheduledAt })
        .eq("id", meetingId);
      if (error) throw error;
      return { ok: true };
    }

    const file = await readFileStore();
    const target = file.project_leads
      .find((l) => l.id === leadId)
      ?.meetings.find((m) => m.id === meetingId);
    if (!target) return { ok: false, reason: "not_found" };
    target.scheduledAt = scheduledAt;
    await writeFileStore(file);
    return { ok: true };
  },

  /**
   * Append a session to make up for one the client missed.
   *
   * `contracted_meetings` deliberately does not move: the client agreed
   * to a number and is owed that number. This adds the row that makes
   * delivering it possible.
   */
  async addReplacement(
    leadId: string,
    forMeetingId: string,
  ): Promise<{ ok: true; meeting: Meeting } | { ok: false; reason: string }> {
    const lead = await ProjectLeads.byId(leadId);
    if (!lead) return { ok: false, reason: "not_found" };

    const missed = lead.meetings.find((m) => m.id === forMeetingId);
    if (!missed) return { ok: false, reason: "not_found" };
    if (missed.attendance !== "no_show") return { ok: false, reason: "not_missed" };
    if (lead.meetings.some((m) => m.replacesMeetingId === forMeetingId)) {
      return { ok: false, reason: "already_replaced" };
    }

    // Named after the planned session it ultimately stands in for: when a
    // replacement doesn't push through either, the next one is still the
    // "Replacement for 2nd meeting", not a replacement for the 8th row of
    // the plan (client, 11 October 2026). It still points at the session it
    // directly follows, so the tracker lists the chain in order.
    let root = missed;
    for (let hops = 0; root.replacesMeetingId && hops < 50; hops++) {
      const up = lead.meetings.find((m) => m.id === root.replacesMeetingId);
      if (!up) break;
      root = up;
    }
    const rootName = root.title.trim() && !/^replacement for /i.test(root.title.trim())
      ? root.title.trim()
      : `${ordinalSeq(root.seq)} meeting`;

    const seq = lead.meetings.reduce((max, m) => Math.max(max, m.seq), 0) + 1;
    const meeting: Meeting = {
      ...newMeeting(leadId, seq),
      title: `Replacement for ${rootName}`,
      replacesMeetingId: forMeetingId,
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("lead_meetings").insert(meetingToRow(meeting));
      if (error) throw error;
      return { ok: true, meeting };
    }

    const file = await readFileStore();
    const target = file.project_leads.find((l) => l.id === leadId);
    if (!target) return { ok: false, reason: "not_found" };
    target.meetings.push(meeting);
    await writeFileStore(file);
    return { ok: true, meeting };
  },
};

/**
 * Write-up for a session: the minutes, and optionally the AI pass.
 *
 * Minutes stop being editable once the write-up has been shared. Files
 * can still be added afterwards — a deck that turns up late is normal —
 * but the record of what was said is fixed at the point the client was
 * told it was final.
 */
export async function saveMeetingWriteUp(
  leadId: string,
  meetingId: string,
  patch: {
    minutes?: string;
    aiSummary?: string | null;
    lock?: boolean;
    /** A no-show report's reasons, joined — migration 029's column. */
    missedReason?: string | null;
  },
): Promise<{ ok: true; meeting: Meeting } | { ok: false; reason: string }> {
  const lead = await ProjectLeads.byId(leadId);
  if (!lead) return { ok: false, reason: "not_found" };

  const meeting = lead.meetings.find((m) => m.id === meetingId);
  if (!meeting) return { ok: false, reason: "not_found" };

  // The gate the console shows is enforced here too: a session with no
  // date, or one nobody has confirmed happened, has nothing to write up.
  if (!meeting.scheduledAt) return { ok: false, reason: "not_scheduled" };
  if (!meeting.attendance) return { ok: false, reason: "not_marked" };

  const editingText =
    patch.minutes !== undefined || patch.aiSummary !== undefined || patch.missedReason !== undefined;
  if (meeting.minutesLocked && editingText) {
    return { ok: false, reason: "locked" };
  }

  const next: Meeting = {
    ...meeting,
    minutes: patch.minutes ?? meeting.minutes,
    aiSummary: patch.aiSummary === undefined ? meeting.aiSummary : patch.aiSummary,
    minutesLocked: patch.lock ? true : meeting.minutesLocked,
    missedReason: patch.missedReason === undefined ? meeting.missedReason : patch.missedReason,
  };

  const row: Record<string, unknown> = {};
  if (patch.minutes !== undefined) row.minutes = patch.minutes;
  if (patch.aiSummary !== undefined) row.ai_summary = patch.aiSummary;
  if (patch.lock) row.minutes_locked = true;
  if (patch.missedReason !== undefined) row.missed_reason = patch.missedReason;

  const sb = getSupabaseAdmin();
  if (sb) {
    const { error } = await sb
      .from("lead_meetings")
      .update(row)
      .eq("id", meetingId);
    // The reasons' column is migration 029's.
    if (error && patch.missedReason !== undefined && isMissingColumn(error, "missed_reason")) {
      return { ok: false, reason: "needs_migration" };
    }
    if (error) throw error;
    return { ok: true, meeting: next };
  }

  const file = await readFileStore();
  const target = file.project_leads
    .find((l) => l.id === leadId)
    ?.meetings.find((m) => m.id === meetingId);
  if (!target) return { ok: false, reason: "not_found" };
  if (patch.minutes !== undefined) target.minutes = patch.minutes;
  if (patch.aiSummary !== undefined) target.aiSummary = patch.aiSummary;
  if (patch.lock) target.minutesLocked = true;
  if (patch.missedReason !== undefined) target.missedReason = patch.missedReason;
  await writeFileStore(file);
  return { ok: true, meeting: next };
}

/**
 * A session's code: six characters from a set with no look-alikes (no
 * 0/O, 1/I/L), different from every other code on the engagement.
 */
function makeSessionCode(meetings: Meeting[]): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const taken = new Set(meetings.map((m) => m.accessCode).filter(Boolean));
  for (;;) {
    const bytes = new Uint8Array(6);
    globalThis.crypto.getRandomValues(bytes);
    const code = Array.from(bytes, (b) => chars[b % chars.length]).join("");
    if (!taken.has(code)) return code;
  }
}

/* ─── API: Session check-ins ─────────────────────────────────────────── */

/**
 * An attendee typing a held session's code (client, 10 October 2026).
 * The code opens the course used that day, and the entry is their own
 * attendance for the session. Table `session_checkins` (migration 030);
 * until it runs every read returns null — the code gate is off and courses
 * open as they did before — and adding one says which migration to run.
 */
export type SessionCheckin = {
  id: string;
  leadId: string;
  meetingId: string;
  /** The course the code opened; null when it opened all of them. */
  courseId: string | null;
  userId: string | null;
  email: string;
  createdAt: string;
};

function rowToCheckin(r: Record<string, unknown>): SessionCheckin {
  return {
    id: r.id as string,
    leadId: r.lead_id as string,
    meetingId: r.meeting_id as string,
    courseId: (r.course_id as string) ?? null,
    userId: (r.user_id as string) ?? null,
    email: r.email as string,
    createdAt: (r.created_at as string) ?? new Date().toISOString(),
  };
}

export const SessionCheckins = {
  /** One person's check-ins, or null when the table isn't there yet. */
  async forEmail(email: string): Promise<SessionCheckin[] | null> {
    const e = email.trim().toLowerCase();
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.from("session_checkins").select("*").eq("email", e);
      if (error) {
        if (isMissingTable(error)) return null;
        throw error;
      }
      return (data ?? []).map((r) => rowToCheckin(r as Record<string, unknown>));
    }
    const file = await readFileStore();
    return (file.session_checkins ?? []).filter((c) => c.email === e);
  },

  /** An engagement's check-ins, or null when the table isn't there yet. */
  async forLead(leadId: string): Promise<SessionCheckin[] | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.from("session_checkins").select("*").eq("lead_id", leadId);
      if (error) {
        if (isMissingTable(error)) return null;
        throw error;
      }
      return (data ?? []).map((r) => rowToCheckin(r as Record<string, unknown>));
    }
    const file = await readFileStore();
    return (file.session_checkins ?? []).filter((c) => c.leadId === leadId);
  },

  /** Record one; typing the same session's code twice records it once. */
  async add(input: {
    leadId: string;
    meetingId: string;
    courseId: string | null;
    userId: string | null;
    email: string;
  }): Promise<{ ok: true; created: boolean } | { ok: false; reason: "needs_migration" }> {
    const checkin: SessionCheckin = {
      id: `chk-${uuid()}`,
      leadId: input.leadId,
      meetingId: input.meetingId,
      courseId: input.courseId,
      userId: input.userId,
      email: input.email.trim().toLowerCase(),
      createdAt: new Date().toISOString(),
    };
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("session_checkins").insert({
        id: checkin.id,
        lead_id: checkin.leadId,
        meeting_id: checkin.meetingId,
        course_id: checkin.courseId,
        user_id: checkin.userId,
        email: checkin.email,
      });
      if (error) {
        if (isMissingTable(error)) return { ok: false, reason: "needs_migration" };
        // Already checked in to this session: that's fine.
        if (String(error.code) === "23505") return { ok: true, created: false };
        throw error;
      }
      return { ok: true, created: true };
    }
    const file = await readFileStore();
    const list = (file.session_checkins ??= []);
    if (list.some((c) => c.meetingId === checkin.meetingId && c.email === checkin.email)) {
      return { ok: true, created: false };
    }
    list.push(checkin);
    await writeFileStore(file);
    return { ok: true, created: true };
  },
};

function newMeeting(leadId: string, seq: number): Meeting {
  return {
    id: `mtg-${uuid()}`,
    leadId,
    seq,
    title: "",
    scheduledAt: null,
    attendance: null,
    attendanceMarkedAt: null,
    attendanceMarkedBy: null,
    replacesMeetingId: null,
    minutes: null,
    aiSummary: null,
    minutesLocked: false,
    createdAt: new Date().toISOString(),
  };
}

/** Local ordinal — lib/meetings.ts can't be imported here (server-only). */
function ordinalSeq(n: number): string {
  const r100 = n % 100;
  if (r100 >= 11 && r100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

function stripDocBytes(d: ProjectLeadDoc): ProjectLeadDoc {
  return { ...d, data: undefined, has_bytes: Boolean(d.data) };
}

/**
 * What a document is, falling back to reading the filename when no
 * label was set — legacy rows and seed data predate the field, and a
 * file called "Contract — signed.pdf" is obviously a contract.
 */
export function docLabel(d: ProjectLeadDoc): ProjectLeadDocLabel {
  if (d.label) return d.label;
  const n = d.name.toLowerCase();
  if (/contract|agreement|sow|msa|signed/.test(n)) return "contract";
  if (/invoice|billing|statement of account/.test(n)) return "invoice";
  if (/receipt|acknowledg/.test(n)) return "receipt";
  if (/proposal|quote|quotation|scope/.test(n)) return "proposal";
  if (/brief|kickoff|synthesis|deck|packet|prompt/.test(n)) return "brief";
  return "other";
}

/* ─── API: Runtime settings ──────────────────────────────────────────── */

/**
 * The admin-flippable switches.
 *
 * Reads are on the request path for anything that might call the model,
 * so a Supabase round-trip per read would be a tax on every upload. The
 * value is cached for a few seconds instead: long enough to be free in
 * practice, short enough that flipping the switch off takes effect while
 * the admin is still looking at the page.
 *
 * A read that fails returns the defaults — and the default is AI off. A
 * database wobble can therefore only ever turn the model off, never on.
 */
let settingsCache: { value: AppSettings; at: number } | null = null;
const SETTINGS_TTL_MS = 5_000;

export const Settings = {
  async get(): Promise<AppSettings> {
    if (settingsCache && Date.now() - settingsCache.at < SETTINGS_TTL_MS) {
      return settingsCache.value;
    }

    let value = defaultSettings();
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("app_settings")
        .select("key,value")
        .eq("key", "ai_enabled")
        .maybeSingle();
      if (!error && data) {
        value = { ai_enabled: data.value === true || data.value === "true" };
      }
    } else {
      const file = await readFileStore();
      value = { ...defaultSettings(), ...file.settings };
    }

    settingsCache = { value, at: Date.now() };
    return value;
  },

  async set(patch: Partial<AppSettings>): Promise<AppSettings> {
    const current = await Settings.get();
    const next: AppSettings = { ...current, ...patch };

    const sb = getSupabaseAdmin();
    if (sb) {
      await sb
        .from("app_settings")
        .upsert(
          { key: "ai_enabled", value: next.ai_enabled },
          { onConflict: "key" },
        );
    } else {
      const file = await readFileStore();
      file.settings = next;
      await writeFileStore(file);
    }

    settingsCache = { value: next, at: Date.now() };
    return next;
  },

  /** Clears the cache — used right after a write from another process. */
  invalidate(): void {
    settingsCache = null;
  },
};

/* ─── API: Payment methods (QR codes) ────────────────────────────────── */

/**
 * The accounts a customer can pay an invoice into: as many GCash and Maya
 * accounts as MCPS keeps, each with its own
 * QR code. The accountant manages them on Finance → Payment methods
 * (client, 24 November 2026: "multiple QR payments").
 *
 * Kept as one row of app_settings (key "payment_channels", a jsonb
 * list), so no new table or migration is needed. The QR image is stored
 * as a data URL; lists sent to the browser carry a link to it instead
 * (/api/payment-channels/<id>/qr), never the bytes.
 */
// GCash and Maya only, as the paper states (Scope and Limitations 3).
export type PaymentChannelKind = "gcash" | "maya";

export type PaymentChannel = {
  id: string;
  kind: PaymentChannelKind;
  /** What the customer picks: "GCash", "BPI", "BDO savings"… */
  label: string;
  /** The name the app shows for the receiving account. */
  account_name: string;
  /** Mobile number for a wallet, account number for a bank. */
  account_number: string;
  /** data:image/…;base64,… — "" when there is no QR. */
  qr: string;
  enabled: boolean;
  updated_at: string;
};

/** What the browser gets: the QR as a link, not the image itself. */
export type PaymentChannelView = Omit<PaymentChannel, "qr"> & {
  qr_src: string | null;
};

const CHANNELS_KEY = "payment_channels";

/** Before anything is saved: the GCash and Maya numbers in lib/site.ts. */
function defaultPaymentChannels(): PaymentChannel[] {
  const at = new Date(0).toISOString();
  return [
    { id: "gcash", kind: "gcash", label: "GCash", account_name: billingDefaults.wallets.gcash.accountName, account_number: billingDefaults.wallets.gcash.number, qr: billingDefaults.wallets.gcash.qr, enabled: true, updated_at: at },
    { id: "maya", kind: "maya", label: "Maya", account_name: billingDefaults.wallets.maya.accountName, account_number: billingDefaults.wallets.maya.number, qr: billingDefaults.wallets.maya.qr, enabled: true, updated_at: at },
  ];
}

function normalizeChannel(c: Partial<PaymentChannel>): PaymentChannel {
  const kind: PaymentChannelKind = c.kind === "maya" ? "maya" : "gcash";
  return {
    id: String(c.id ?? uuid()),
    kind,
    label: String(c.label ?? "").trim() || (kind === "maya" ? "Maya" : "GCash"),
    account_name: String(c.account_name ?? "").trim(),
    account_number: String(c.account_number ?? "").trim(),
    qr: typeof c.qr === "string" ? c.qr : "",
    enabled: c.enabled !== false,
    updated_at: String(c.updated_at ?? new Date(0).toISOString()),
  };
}

export function paymentChannelView(c: PaymentChannel): PaymentChannelView {
  const { qr, ...rest } = c;
  return {
    ...rest,
    // A path under /public is served as is; a stored image goes through
    // the QR route, versioned so a replaced code isn't served from cache.
    qr_src: !qr
      ? null
      : qr.startsWith("/")
        ? qr
        : `/api/payment-channels/${encodeURIComponent(c.id)}/qr?v=${encodeURIComponent(c.updated_at)}`,
  };
}

export const PaymentChannels = {
  /** Every method, on and off, in the order the accountant set. */
  async all(): Promise<PaymentChannel[]> {
    let list: Partial<PaymentChannel>[] | null = null;
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("app_settings")
        .select("value")
        .eq("key", CHANNELS_KEY)
        .maybeSingle();
      if (!error && data && Array.isArray(data.value)) {
        list = data.value as Partial<PaymentChannel>[];
      }
    } else {
      const file = await readFileStore();
      list = file.payment_channels ?? null;
    }
    return (list ?? defaultPaymentChannels())
      .filter((c) => (c.kind as string | undefined) !== "bank_transfer")
      .map(normalizeChannel);
  },

  /** What a customer can pay with right now. */
  async enabled(): Promise<PaymentChannel[]> {
    return (await PaymentChannels.all()).filter(
      (c) => c.enabled && c.account_number,
    );
  },

  async byId(id: string): Promise<PaymentChannel | null> {
    return (await PaymentChannels.all()).find((c) => c.id === id) ?? null;
  },

  async save(list: PaymentChannel[], by: string): Promise<PaymentChannel[]> {
    const next = list.map(normalizeChannel);
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("app_settings").upsert(
        {
          key: CHANNELS_KEY,
          value: next,
          updated_at: new Date().toISOString(),
          updated_by: by,
        },
        { onConflict: "key" },
      );
      if (error) throw new Error(error.message);
    } else {
      const file = await readFileStore();
      file.payment_channels = next;
      await writeFileStore(file);
    }
    return next;
  },
};

/* ─── API: Course ratings ────────────────────────────────────────────── */

/**
 * A learner's rating of a course they finished: stars, whether they'd
 * recommend it, and an optional comment. The Consultant reads them on the
 * course's page in the console.
 *
 * Kept as one row of app_settings (key "course_feedback", a jsonb list),
 * like the payment methods, so it works without a new table. One entry per
 * learner per course; rating again replaces the old one.
 */
export type CourseRecommend = "yes" | "maybe" | "no";
export type CourseRating = {
  id: string;
  course_id: string;
  user_id: string;
  name: string;
  rating: number;
  recommend: CourseRecommend | null;
  comment: string;
  created_at: string;
};

const RATINGS_KEY = "course_feedback";

async function readRatings(): Promise<CourseRating[]> {
  const sb = getSupabaseAdmin();
  if (sb) {
    const { data, error } = await sb
      .from("app_settings")
      .select("value")
      .eq("key", RATINGS_KEY)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return Array.isArray(data?.value) ? (data!.value as CourseRating[]) : [];
  }
  const file = await readFileStore();
  return file.course_feedback ?? [];
}

export const CourseRatings = {
  async forCourse(course_id: string): Promise<CourseRating[]> {
    return (await readRatings())
      .filter((r) => r.course_id === course_id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async mine(user_id: string, course_id: string): Promise<CourseRating | null> {
    return (await readRatings()).find((r) => r.user_id === user_id && r.course_id === course_id) ?? null;
  },

  async save(input: Omit<CourseRating, "id" | "created_at">): Promise<CourseRating> {
    const list = await readRatings();
    const prev = list.find((r) => r.user_id === input.user_id && r.course_id === input.course_id);
    const entry: CourseRating = {
      ...input,
      id: prev?.id ?? uuid(),
      created_at: new Date().toISOString(),
    };
    const next = [...list.filter((r) => r !== prev), entry];
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("app_settings").upsert(
        { key: RATINGS_KEY, value: next, updated_at: entry.created_at, updated_by: input.name },
        { onConflict: "key" },
      );
      if (error) throw new Error(error.message);
    } else {
      const file = await readFileStore();
      file.course_feedback = next;
      await writeFileStore(file);
    }
    return entry;
  },
};

/**
 * Whether the optional Claude layer may run right now.
 *
 * Both halves must agree: an admin has switched it on *and* a key is
 * configured. Anything calling the model asks this first.
 */
export async function isAiEnabled(): Promise<boolean> {
  if (!process.env.ANTHROPIC_API_KEY) return false;
  const s = await Settings.get();
  return s.ai_enabled;
}

/** Whether a key exists at all — lets the UI explain a disabled switch. */
export function hasAiKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/* ─── API: Newsletter drafts ─────────────────────────────────────────── */

export const NewsletterDrafts = {
  async list(): Promise<NewsletterDraft[]> {
    const file = await readFileStore();
    return [...file.newsletter_drafts].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  },

  async create(input: {
    title: string;
    excerpt: string;
    body: string;
    category: string;
  }): Promise<{ ok: true; draft: NewsletterDraft }> {
    const file = await readFileStore();
    const draft: NewsletterDraft = {
      id: `draft-${uuid()}`,
      title: input.title.trim(),
      excerpt: input.excerpt.trim(),
      body: input.body,
      category: input.category,
      status: "draft",
      created_at: new Date().toISOString(),
    };
    file.newsletter_drafts.unshift(draft);
    await writeFileStore(file);
    return { ok: true, draft };
  },
};

/* ─── API: Published newsletter posts ───────────────────────────────── */

/** A post written in the admin console and published. */
export type PublishedPost = {
  slug: string;
  title: string;
  excerpt: string;
  /** Paragraphs, as toParagraphs() split them. */
  body: string[];
  category: string;
  /** Topic tags, without the "#". */
  tags: string[];
  readMinutes: number;
  author: string;
  publishedAt: string;
};

/** A missing table (migration not run) rather than a real failure. */
function isMissingTable(error: unknown): boolean {
  const e = error as { code?: string };
  return e?.code === "42P01" || e?.code === "PGRST205";
}

/**
 * A post body as paragraphs.
 *
 * Blank lines are the paragraph breaks when the writer used them. When
 * they didn't — a body typed with single line breaks, or pasted as one
 * block with none at all — the post used to come out as a single wall of
 * text, all of it in the large drop-cap lead style. So a single newline
 * counts as a break when there are no blank lines, and one long block is
 * cut every three sentences.
 */
function toParagraphs(body: string): string[] {
  const text = body.replace(/\r\n/g, "\n").trim();
  if (!text) return [];
  const clean = (parts: string[]) => parts.map((p) => p.trim()).filter(Boolean);

  if (/\n\s*\n/.test(text)) return clean(text.split(/\n\s*\n/));
  if (text.includes("\n")) return clean(text.split("\n"));
  if (text.length <= 500) return [text];

  const sentences = text.split(/(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/);
  const out: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) out.push(sentences.slice(i, i + 3).join(" "));
  return clean(out);
}

/** Tags as stored: lower case, no "#", no repeats, at most ten. */
export function normalizeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  for (const t of tags) {
    const tag = String(t ?? "")
      .replace(/^#+/, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
      .slice(0, 40);
    if (tag) seen.add(tag);
    if (seen.size >= 10) break;
  }
  return [...seen];
}

function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 70) || "post"
  );
}

/* ─── API: Events posted from the console ────────────────────────────── */

/** An event as the admin posted it. `cover` is left out of lists. */
export type ConsoleEventRow = {
  slug: string;
  title: string;
  tagline: string;
  /** Paragraphs separated by a blank line. */
  description: string;
  starts_at: string;
  duration_minutes: number;
  location: string;
  capacity: number | null;
  host: string;
  has_cover: boolean;
  created_by: string;
  created_at: string;
};

/** The demo store's copy, with the pubmat kept inline. */
type StoredConsoleEvent = Omit<ConsoleEventRow, "has_cover"> & { cover: string | null };

const CONSOLE_EVENT_COLUMNS =
  "slug, title, tagline, description, starts_at, duration_minutes, location, capacity, host, has_cover, created_by, created_at";

/**
 * Events the admin posts from the console.
 *
 * The "New event" form used to show "Draft saved" after a pause and store
 * nothing: every event on the site came from the list in data/events.ts,
 * so a posted event could never appear. They now go into the `events`
 * table (migration 024) and lib/events-live.ts shows them beside the
 * seeded sessions. The pubmat is kept as a data URL — shrunk in the
 * browser first — and served by /api/events/[slug]/cover, the way
 * project documents already keep their files.
 *
 * Until migration 024 is run the table is missing: lists read as empty,
 * so the site carries on, and posting says what to run.
 */
export const ConsoleEvents = {
  async list(): Promise<ConsoleEventRow[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("events")
        .select(CONSOLE_EVENT_COLUMNS)
        .order("starts_at", { ascending: true });
      if (error) {
        if (isMissingTable(error)) return [];
        throw error;
      }
      return (data ?? []).map((r) => ({
        ...(r as unknown as ConsoleEventRow),
        capacity: r.capacity == null ? null : Number(r.capacity),
        duration_minutes: Number(r.duration_minutes),
      }));
    }
    const file = await readFileStore();
    return file.console_events
      .map(({ cover, ...rest }) => ({ ...rest, has_cover: Boolean(cover) }))
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  },

  async create(input: {
    title: string;
    tagline: string;
    description: string;
    starts_at: string;
    duration_minutes: number;
    location: string;
    capacity: number | null;
    host: string;
    cover: string | null;
    created_by: string;
    /** Slugs already in use — the seeded events — so a new one can't shadow them. */
    reserved: string[];
  }): Promise<{ ok: true; slug: string } | { ok: false; reason: "not_set_up" }> {
    const taken = new Set([...input.reserved, ...(await this.list()).map((e) => e.slug)]);
    const base = slugify(input.title);
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;

    const row = {
      slug,
      title: input.title,
      tagline: input.tagline,
      description: input.description,
      starts_at: input.starts_at,
      duration_minutes: input.duration_minutes,
      location: input.location,
      capacity: input.capacity,
      host: input.host,
      cover: input.cover,
      created_by: input.created_by,
      created_at: new Date().toISOString(),
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("events").insert(row);
      if (error) {
        if (isMissingTable(error)) return { ok: false, reason: "not_set_up" };
        throw error;
      }
      return { ok: true, slug };
    }
    const file = await readFileStore();
    file.console_events.push(row);
    await writeFileStore(file);
    return { ok: true, slug };
  },

  /** The pubmat as a data URL, or null. */
  async cover(slug: string): Promise<string | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.from("events").select("cover").eq("slug", slug).maybeSingle();
      if (error) {
        if (isMissingTable(error)) return null;
        throw error;
      }
      return (data?.cover as string | null) ?? null;
    }
    const file = await readFileStore();
    return file.console_events.find((e) => e.slug === slug)?.cover ?? null;
  },

  async remove(slug: string): Promise<{ ok: boolean }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.from("events").delete().eq("slug", slug).select("slug");
      if (error) {
        if (isMissingTable(error)) return { ok: false };
        throw error;
      }
      return { ok: (data ?? []).length > 0 };
    }
    const file = await readFileStore();
    const before = file.console_events.length;
    file.console_events = file.console_events.filter((e) => e.slug !== slug);
    if (file.console_events.length === before) return { ok: false };
    await writeFileStore(file);
    return { ok: true };
  },
};

/* ─── API: Project rosters and the courses they unlock ──────────────── */

/** One of the client's employees on a project's roster. */
export type ProjectParticipant = {
  id: string;
  lead_id: string;
  name: string;
  email: string;
  added_by: string;
  created_at: string;
};

/** A course connected to a project. */
export type ProjectCourseLink = {
  lead_id: string;
  course_id: string;
  granted_by: string;
  created_at: string;
};

/** A project, as much of it as course access needs — no documents or sessions. */
export type ProjectSummary = {
  id: string;
  title: string;
  organization: string;
  customerEmail: string;
  status: ProjectLeadStatus;
};

const lowerEmail = (e: string) => e.trim().toLowerCase();

/**
 * Who on a client's side can open which courses (the client's review of
 * 3 October 2026).
 *
 * The Learning Hub stopped being a public catalog with prices: it is for
 * the teams of companies Coach Tina has an ongoing project with. Each
 * project keeps a roster of the client's employees, and the admin connects
 * courses to projects from a course's page. Anyone on an active project's
 * roster — and the project's own customer — can open its connected courses.
 * The rule itself is in lib/learning/access.ts.
 *
 * Tables `project_participants` and `project_courses` (migration 025).
 * Until it is run they read as empty, so the Learning Hub simply shows
 * nobody any courses, and changes say what to run.
 */
export const ProjectAccess = {
  /** Every project with what access needs, without loading its documents. */
  async projects(): Promise<ProjectSummary[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("project_leads")
        .select("id, title, organization, customer_email, status")
        .order("title", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        id: r.id as string,
        title: r.title as string,
        organization: (r.organization as string) ?? "",
        customerEmail: (r.customer_email as string) ?? "",
        status: r.status as ProjectLeadStatus,
      }));
    }
    const file = await readFileStore();
    return file.project_leads
      .map((l) => ({
        id: l.id,
        title: l.title,
        organization: l.organization,
        customerEmail: l.customerEmail,
        status: l.status,
      }))
      .sort((a, b) => a.title.localeCompare(b.title));
  },

  /** A project's roster, or every roster when no project is named; by name. */
  async participants(leadId?: string): Promise<ProjectParticipant[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      let q = sb.from("project_participants").select("*");
      if (leadId) q = q.eq("lead_id", leadId);
      const { data, error } = await q.order("name", { ascending: true });
      if (error) {
        if (isMissingTable(error)) return [];
        throw error;
      }
      return (data ?? []) as ProjectParticipant[];
    }
    const file = await readFileStore();
    return file.project_participants
      .filter((p) => !leadId || p.lead_id === leadId)
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  async addParticipant(input: {
    lead_id: string;
    name: string;
    email: string;
    added_by: string;
  }): Promise<
    | { ok: true; participant: ProjectParticipant }
    | { ok: false; reason: "duplicate" | "not_set_up" }
  > {
    const participant: ProjectParticipant = {
      id: `pp-${uuid()}`,
      lead_id: input.lead_id,
      name: input.name.trim(),
      email: lowerEmail(input.email),
      added_by: input.added_by,
      created_at: new Date().toISOString(),
    };
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("project_participants").insert(participant);
      if (error) {
        if (isMissingTable(error)) return { ok: false, reason: "not_set_up" };
        if ((error as { code?: string }).code === "23505") return { ok: false, reason: "duplicate" };
        throw error;
      }
      return { ok: true, participant };
    }
    const file = await readFileStore();
    if (
      file.project_participants.some(
        (p) => p.lead_id === input.lead_id && p.email === participant.email,
      )
    ) {
      return { ok: false, reason: "duplicate" };
    }
    file.project_participants.push(participant);
    await writeFileStore(file);
    return { ok: true, participant };
  },

  async removeParticipant(leadId: string, id: string): Promise<{ ok: boolean }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("project_participants")
        .delete()
        .eq("lead_id", leadId)
        .eq("id", id)
        .select("id");
      if (error) {
        if (isMissingTable(error)) return { ok: false };
        throw error;
      }
      return { ok: (data ?? []).length > 0 };
    }
    const file = await readFileStore();
    const before = file.project_participants.length;
    file.project_participants = file.project_participants.filter(
      (p) => !(p.lead_id === leadId && p.id === id),
    );
    if (file.project_participants.length === before) return { ok: false };
    await writeFileStore(file);
    return { ok: true };
  },

  /** The projects an email is on the roster of. */
  async leadsForEmail(email: string): Promise<string[]> {
    const e = lowerEmail(email);
    if (!e) return [];
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("project_participants")
        .select("lead_id")
        .eq("email", e);
      if (error) {
        if (isMissingTable(error)) return [];
        throw error;
      }
      return [...new Set((data ?? []).map((r) => r.lead_id as string))];
    }
    const file = await readFileStore();
    return [
      ...new Set(file.project_participants.filter((p) => p.email === e).map((p) => p.lead_id)),
    ];
  },

  /** Every course-to-project connection. */
  async links(): Promise<ProjectCourseLink[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.from("project_courses").select("*");
      if (error) {
        if (isMissingTable(error)) return [];
        throw error;
      }
      return (data ?? []) as ProjectCourseLink[];
    }
    const file = await readFileStore();
    return [...file.project_courses];
  },

  /**
   * Connect a course to exactly the chosen projects among `among` — the
   * ones the admin was offered — leaving its links to any other project
   * as they are.
   */
  async syncCourse(input: {
    course_id: string;
    among: string[];
    selected: string[];
    granted_by: string;
  }): Promise<{ ok: true } | { ok: false; reason: "not_set_up" }> {
    const selected = input.selected.filter((id) => input.among.includes(id));
    const drop = input.among.filter((id) => !selected.includes(id));
    const now = new Date().toISOString();
    const sb = getSupabaseAdmin();
    if (sb) {
      if (drop.length > 0) {
        const { error } = await sb
          .from("project_courses")
          .delete()
          .eq("course_id", input.course_id)
          .in("lead_id", drop);
        if (error) {
          if (isMissingTable(error)) return { ok: false, reason: "not_set_up" };
          throw error;
        }
      }
      if (selected.length > 0) {
        const { error } = await sb.from("project_courses").upsert(
          selected.map((lead_id) => ({
            lead_id,
            course_id: input.course_id,
            granted_by: input.granted_by,
            created_at: now,
          })),
          { onConflict: "lead_id,course_id", ignoreDuplicates: true },
        );
        if (error) {
          if (isMissingTable(error)) return { ok: false, reason: "not_set_up" };
          throw error;
        }
      }
      return { ok: true };
    }
    const file = await readFileStore();
    file.project_courses = file.project_courses.filter(
      (l) => !(l.course_id === input.course_id && drop.includes(l.lead_id)),
    );
    for (const lead_id of selected) {
      if (!file.project_courses.some((l) => l.course_id === input.course_id && l.lead_id === lead_id)) {
        file.project_courses.push({
          lead_id,
          course_id: input.course_id,
          granted_by: input.granted_by,
          created_at: now,
        });
      }
    }
    await writeFileStore(file);
    return { ok: true };
  },
};

/**
 * Accounts by lower-cased email → account id — so a roster can say who
 * still needs to sign up, and find each person's course progress. Null
 * when they can't be read; callers then say nothing about accounts rather
 * than guess.
 */
export async function accountsByEmail(): Promise<Map<string, string> | null> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const out = new Map<string, string>();
      for (let page = 1; page <= 20; page++) {
        const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
        if (error) return null;
        for (const u of data.users) if (u.email) out.set(lowerEmail(u.email), u.id);
        if (data.users.length < 200) break;
      }
      return out;
    } catch {
      return null;
    }
  }
  const file = await readFileStore();
  return new Map(file.users.map((u) => [lowerEmail(u.email), u.id]));
}

/** The emails that have an account — see accountsByEmail. */
export async function accountEmails(): Promise<Set<string> | null> {
  const map = await accountsByEmail();
  return map ? new Set(map.keys()) : null;
}

/**
 * Newsletter posts written in the console.
 *
 * Posting used to save a "draft" that went nowhere — the composer said
 * it was queued until Supabase was wired up, and nothing ever read it
 * back. Now a post is published into the `posts` table the base schema
 * already has, and from there it shows at the top of the admin's
 * Newsletter page and on the public feed. Without Supabase it lives in
 * the local store as a draft marked published, so demo mode behaves the
 * same way.
 */
export const NewsletterPosts = {
  async listPublished(): Promise<PublishedPost[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("posts")
        .select("slug, title, excerpt, body, category, tags, read_minutes, author, published_at")
        .order("published_at", { ascending: false });
      if (error) {
        if (isMissingTable(error)) return [];
        throw error;
      }
      return (data ?? []).map((r) => ({
        slug: r.slug as string,
        title: r.title as string,
        excerpt: (r.excerpt as string) ?? "",
        body: toParagraphs((r.body as string) ?? ""),
        category: (r.category as string) ?? "Field Notes",
        tags: normalizeTags(r.tags),
        readMinutes: Number(r.read_minutes ?? 5),
        author: (r.author as string) ?? "Coach Tina Sioson",
        publishedAt: (r.published_at as string) ?? new Date().toISOString(),
      }));
    }
    const file = await readFileStore();
    return file.newsletter_drafts
      .filter((d) => d.status === "published")
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((d) => ({
        slug: d.id,
        title: d.title,
        excerpt: d.excerpt,
        body: toParagraphs(d.body),
        category: d.category,
        tags: normalizeTags(d.tags),
        readMinutes: Math.max(1, Math.round(d.body.split(/\s+/).length / 220)),
        author: "Coach Tina Sioson",
        publishedAt: d.created_at,
      }));
  },

  async publish(input: {
    title: string;
    excerpt: string;
    body: string;
    category: string;
    tags?: string[];
    author?: string;
    /** Slugs already taken — the seeded posts — so a new one can't shadow them. */
    reserved?: string[];
  }): Promise<{ ok: true; post: PublishedPost }> {
    const now = new Date().toISOString();
    const words = input.body.split(/\s+/).filter(Boolean).length;
    const readMinutes = Math.max(1, Math.round(words / 220));
    const author = input.author ?? "Coach Tina Sioson";
    const tags = normalizeTags(input.tags);

    const taken = new Set([
      ...(input.reserved ?? []),
      ...(await this.listPublished()).map((p) => p.slug),
    ]);
    const base = slugify(input.title);
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;

    const post: PublishedPost = {
      slug,
      title: input.title.trim(),
      excerpt: input.excerpt.trim(),
      body: toParagraphs(input.body),
      category: input.category,
      tags,
      readMinutes,
      author,
      publishedAt: now,
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("posts").insert({
        slug,
        title: post.title,
        excerpt: post.excerpt,
        body: input.body,
        category: post.category,
        read_minutes: readMinutes,
        author,
        tags,
        featured: false,
        published_at: now,
      });
      if (error) throw error;
      return { ok: true, post };
    }

    const file = await readFileStore();
    file.newsletter_drafts.unshift({
      id: slug,
      title: post.title,
      excerpt: post.excerpt,
      body: input.body,
      category: post.category,
      tags,
      status: "published",
      created_at: now,
    });
    await writeFileStore(file);
    return { ok: true, post };
  },
};

/* ─── API: Newsletter comments ──────────────────────────────────────── */

/**
 * Feedback on a post. Kept in Supabase once migration 019 has made the
 * table; until then, and in demo mode, in the local store — which on a
 * serverless host is memory only, and is why comments used to vanish.
 */
export const NewsletterComments = {
  async listForPost(post_slug: string): Promise<NewsletterComment[]> {
    return (await this.listAll()).filter((c) => c.post_slug === post_slug);
  },

  /** Every comment, oldest first — the admin's Newsletter page groups them. */
  async listAll(): Promise<NewsletterComment[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("newsletter_comments")
        .select("*")
        .order("created_at", { ascending: true });
      if (!error) return (data ?? []) as NewsletterComment[];
      if (!isMissingTable(error)) throw error;
    }
    const file = await readFileStore();
    return [...file.newsletter_comments].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );
  },

  async add(input: {
    post_slug: string;
    author_name: string;
    author_email?: string;
    body: string;
  }): Promise<{ ok: true; comment: NewsletterComment }> {
    const comment: NewsletterComment = {
      id: `cmt-${uuid()}`,
      post_slug: input.post_slug,
      author_name: input.author_name.trim(),
      author_email: input.author_email?.trim().toLowerCase(),
      body: input.body.trim(),
      created_at: new Date().toISOString(),
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("newsletter_comments").insert({
        ...comment,
        author_email: comment.author_email ?? null,
      });
      if (!error) return { ok: true, comment };
      if (!isMissingTable(error)) throw error;
    }

    const file = await readFileStore();
    file.newsletter_comments.push(comment);
    await writeFileStore(file);
    return { ok: true, comment };
  },
};

/* ─── API: Admin lists for the other tables ──────────────────────────── */

export const ContactRequests = {
  async list(): Promise<ContactRequest[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("contact_requests")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ContactRequest[];
    }
    const file = await readFileStore();
    return [...file.contact_requests].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  },
};

/* ─── API: Demo users (auth in demo mode) ───────────────────────────── */

export type PublicUser = {
  id: string;
  email: string;
  name?: string;
  role: DemoUser["role"];
};

function toPublic(u: DemoUser): PublicUser {
  return { id: u.id, email: u.email, name: u.name, role: u.role };
}

export const Users = {
  /**
   * The account signed in with this address. A deleted account no longer
   * owns its address — the same as Supabase, where deleting frees it — so
   * it is never found here, and the address can register again.
   */
  async findByEmail(email: string): Promise<DemoUser | null> {
    const file = await readFileStore();
    const e = email.trim().toLowerCase();
    return (
      file.users.find((u) => u.email.toLowerCase() === e && u.status !== "deleted") ?? null
    );
  },

  async create(input: {
    email: string;
    password: string;
    name: string;
    first_name?: string;
    last_name?: string;
    country?: string;
    organization?: string;
    role?: DemoUser["role"];
  }): Promise<{ ok: true; user: PublicUser } | { ok: false; reason: "exists" }> {
    const file = await readFileStore();
    const e = input.email.trim().toLowerCase();
    if (file.users.some((u) => u.email.toLowerCase() === e && u.status !== "deleted")) {
      return { ok: false, reason: "exists" };
    }
    const user: DemoUser = {
      id: uuid(),
      email: e,
      name: input.name.trim(),
      first_name: input.first_name?.trim() || undefined,
      last_name: input.last_name?.trim() || undefined,
      country: input.country?.trim() || undefined,
      organization: input.organization?.trim() || undefined,
      password_hash: hashPassword(input.password),
      role: input.role ?? "client",
      status: "active",
      created_at: new Date().toISOString(),
    };
    file.users.push(user);
    await writeFileStore(file);
    return { ok: true, user: toPublic(user) };
  },

  /**
   * The public user shape on success; null on bad credentials;
   * "deactivated" or "blocked" when the password is right but the
   * consultant has switched the account off, so the sign-in can say why.
   */
  async authenticate(
    email: string,
    password: string,
  ): Promise<PublicUser | "deactivated" | "blocked" | null> {
    const u = await this.findByEmail(email);
    if (!u) return null;
    if (!verifyPassword(password, u.password_hash)) return null;
    if (u.status === "deactivated" || u.status === "blocked") return u.status;
    return toPublic(u);
  },

  /** Whether a demo session still belongs to an account that may sign in. */
  async isActive(id: string): Promise<boolean> {
    const file = await readFileStore();
    const u = file.users.find((x) => x.id === id);
    return Boolean(u) && (u!.status ?? "active") === "active";
  },

  async list(): Promise<PublicUser[]> {
    const file = await readFileStore();
    return file.users.map(toPublic);
  },
};

/* ─── API: Accounts (profile, Manage User Accounts) ─────────────────────
 *
 * The client's "major changes" list of 7 October 2026:
 *
 *   * a customer's profile shows their name, email and company, and the
 *     company can be added; name and email can't be changed
 *   * every account changes its own password from Manage profile
 *   * a customer can delete their own account, after a confirmation; it
 *     moves to the admin's "Deleted accounts" list and rings the bell
 *   * the admin sees customers and staff apart, and can deactivate a
 *     staff account
 *
 * In Supabase the profile is public.profiles (migration 027 adds the
 * columns this needs) and the sign-in is auth.users. Deleting soft-deletes
 * the auth user: it can never sign in again, its address is free to
 * register anew, and the bookings, invoices and payments that point at it
 * stay whole. Deactivating bans it until the admin switches it back on.
 */

export type Account = {
  id: string;
  email: string;
  /** "First Last", or whatever the account was registered under. */
  name: string;
  first_name: string | null;
  last_name: string | null;
  organization: string | null;
  country: string | null;
  role: DemoUser["role"];
  status: AccountStatus;
  created_at: string;
  last_sign_in_at: string | null;
  deactivated_at: string | null;
  deleted_at: string | null;
};

export type AccountChange =
  | { ok: true }
  | {
      ok: false;
      reason: "not_set_up" | "not_found" | "wrong_password" | "refused" | "exists";
      message?: string;
    };

/** What the admin fills in when adding an account, or changes when editing one. */
export type AccountDetails = {
  first_name: string;
  last_name: string;
  email: string;
  role: DemoUser["role"];
  country?: string | null;
  organization?: string | null;
};

const fullNameOf = (d: { first_name: string; last_name: string }) =>
  [d.first_name.trim(), d.last_name.trim()].filter(Boolean).join(" ");

const isStaffRole = (role: string) => role !== "client";

function accountFromUser(u: DemoUser): Account {
  return {
    id: u.id,
    email: u.email,
    name: u.name || [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email,
    first_name: u.first_name ?? null,
    last_name: u.last_name ?? null,
    organization: u.organization ?? null,
    country: u.country ?? null,
    role: u.role,
    status: u.status ?? "active",
    created_at: u.created_at,
    last_sign_in_at: null,
    deactivated_at: u.deactivated_at ?? null,
    deleted_at: u.deleted_at ?? null,
  };
}

type AuthUserLite = {
  id: string;
  email?: string;
  created_at: string;
  last_sign_in_at?: string | null;
  banned_until?: string | null;
};

/** Every auth user, a page at a time — the console's lists are small. */
async function allAuthUsers(sb: SupabaseClient): Promise<AuthUserLite[] | null> {
  const out: AuthUserLite[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return null;
    out.push(...(data.users as AuthUserLite[]));
    if (data.users.length < 200) break;
  }
  return out;
}

function accountFromRows(p: Record<string, unknown> | undefined, u: AuthUserLite | undefined): Account | null {
  const id = (p?.id as string | undefined) ?? u?.id;
  if (!id) return null;
  const first = (p?.first_name as string | null | undefined) ?? null;
  const last = (p?.last_name as string | null | undefined) ?? null;
  const email = ((p?.email as string | null | undefined) ?? u?.email ?? "").toLowerCase();
  const banned = u?.banned_until ? new Date(u.banned_until).getTime() > Date.now() : false;
  const status =
    (p?.status as AccountStatus | undefined) ??
    (banned ? ((p?.role ?? "client") === "client" ? "blocked" : "deactivated") : "active");
  return {
    id,
    email,
    name:
      (p?.full_name as string | null | undefined) ||
      [first, last].filter(Boolean).join(" ") ||
      email.split("@")[0] ||
      "Unnamed account",
    first_name: first,
    last_name: last,
    organization: (p?.organization as string | null | undefined) || null,
    country: (p?.country as string | null | undefined) || null,
    role: ((p?.role as DemoUser["role"] | undefined) ?? "client"),
    status,
    created_at: (p?.created_at as string | undefined) ?? u?.created_at ?? new Date(0).toISOString(),
    last_sign_in_at: u?.last_sign_in_at ?? null,
    deactivated_at: (p?.deactivated_at as string | null | undefined) ?? null,
    deleted_at: (p?.deleted_at as string | null | undefined) ?? null,
  };
}

export const Accounts = {
  /** Everyone: customers, staff and deleted accounts, newest first. */
  async list(): Promise<Account[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const [{ data: profiles, error }, users] = await Promise.all([
        sb.from("profiles").select("*"),
        allAuthUsers(sb),
      ]);
      if (error) throw error;
      const byId = new Map((users ?? []).map((u) => [u.id, u]));
      const out: Account[] = [];
      const seen = new Set<string>();
      for (const p of profiles ?? []) {
        const a = accountFromRows(p as Record<string, unknown>, byId.get(p.id as string));
        if (a) {
          out.push(a);
          seen.add(a.id);
        }
      }
      // An auth user the profile trigger missed is still an account.
      for (const u of users ?? []) {
        if (seen.has(u.id) || !u.email) continue;
        const a = accountFromRows(undefined, u);
        if (a) out.push(a);
      }
      return out.sort((x, y) => y.created_at.localeCompare(x.created_at));
    }
    const file = await readFileStore();
    return file.users
      .map(accountFromUser)
      .sort((x, y) => y.created_at.localeCompare(x.created_at));
  },

  async get(id: string): Promise<Account | null> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const [{ data: p, error }, { data: u }] = await Promise.all([
        sb.from("profiles").select("*").eq("id", id).maybeSingle(),
        sb.auth.admin.getUserById(id),
      ]);
      if (error) throw error;
      return accountFromRows(
        (p as Record<string, unknown> | null) ?? undefined,
        (u?.user as AuthUserLite | undefined) ?? undefined,
      );
    }
    const file = await readFileStore();
    const u = file.users.find((x) => x.id === id);
    return u ? accountFromUser(u) : null;
  },

  /** The customer's company, added or changed from their profile. */
  async setCompany(id: string, organization: string | null): Promise<AccountChange> {
    const value = organization?.trim() || null;
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("profiles")
        .update({ organization: value, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("id");
      if (error) throw error;
      return (data ?? []).length ? { ok: true } : { ok: false, reason: "not_found" };
    }
    const file = await readFileStore();
    const u = file.users.find((x) => x.id === id);
    if (!u) return { ok: false, reason: "not_found" };
    u.organization = value ?? undefined;
    await writeFileStore(file);
    return { ok: true };
  },

  /**
   * Change a password, after checking the current one. Asked for even
   * though the person is signed in: a laptop left open shouldn't be
   * enough to take the account over.
   */
  async changePassword(input: {
    id: string;
    email: string;
    current: string;
    next: string;
  }): Promise<AccountChange> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!anon) return { ok: false, reason: "refused", message: "Sign-in isn't configured." };
      // A throwaway client: checking the password must not touch the
      // session the person is browsing with.
      const probe = createClient(url, anon, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: noStoreFetch },
      });
      const { data: signedIn, error: wrong } = await probe.auth.signInWithPassword({
        email: input.email,
        password: input.current,
      });
      if (wrong || signedIn.user?.id !== input.id) return { ok: false, reason: "wrong_password" };
      // Only the check's own session ends; the person stays signed in.
      await probe.auth.signOut({ scope: "local" }).catch(() => {});
      const { error } = await sb.auth.admin.updateUserById(input.id, { password: input.next });
      if (error) return { ok: false, reason: "refused", message: error.message };
      return { ok: true };
    }
    const file = await readFileStore();
    const u = file.users.find((x) => x.id === input.id);
    if (!u) return { ok: false, reason: "not_found" };
    if (!verifyPassword(input.current, u.password_hash)) return { ok: false, reason: "wrong_password" };
    u.password_hash = hashPassword(input.next);
    await writeFileStore(file);
    return { ok: true };
  },

  /**
   * A customer deleting their own account. The profile is kept, marked
   * deleted, for the admin's archive; the sign-in is soft-deleted, so the
   * address is free and nothing that points at the account breaks. They
   * come off the newsletter too — the address is no longer theirs to us.
   */
  async deleteOwn(id: string): Promise<AccountChange> {
    const now = new Date().toISOString();
    const sb = getSupabaseAdmin();
    if (sb) {
      const [{ data: u }, { data: current, error: readErr }] = await Promise.all([
        sb.auth.admin.getUserById(id),
        sb.from("profiles").select("role").eq("id", id).maybeSingle(),
      ]);
      if (readErr) throw readErr;
      if (!current) return { ok: false, reason: "not_found" };
      if (isStaffRole(current.role as string)) {
        return { ok: false, reason: "refused", message: "Staff accounts are managed by the consultant." };
      }
      const email = u?.user?.email?.toLowerCase() ?? null;
      const { error } = await sb
        .from("profiles")
        .update({ status: "deleted", deleted_at: now, updated_at: now, ...(email ? { email } : {}) })
        .eq("id", id);
      if (error) {
        if (isMissingColumn(error, "status") || isMissingColumn(error, "deleted_at") || isMissingColumn(error, "email")) {
          return { ok: false, reason: "not_set_up" };
        }
        throw error;
      }
      const { error: authErr } = await sb.auth.admin.deleteUser(id, true);
      if (authErr) {
        await sb.from("profiles").update({ status: "active", deleted_at: null }).eq("id", id);
        return { ok: false, reason: "refused", message: authErr.message };
      }
      if (email) await Subscribers.remove(email).catch(() => {});
      return { ok: true };
    }
    const file = await readFileStore();
    const u = file.users.find((x) => x.id === id);
    if (!u) return { ok: false, reason: "not_found" };
    if (isStaffRole(u.role)) {
      return { ok: false, reason: "refused", message: "Staff accounts are managed by the consultant." };
    }
    u.status = "deleted";
    u.deleted_at = now;
    file.subscribers = file.subscribers.filter((s) => s.email !== u.email);
    await writeFileStore(file);
    return { ok: true };
  },

  /** The admin switching a staff account off, or back on. */
  async setStaffActive(id: string, active: boolean): Promise<AccountChange> {
    const now = new Date().toISOString();
    const status: AccountStatus = active ? "active" : "deactivated";
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data: current, error: readErr } = await sb
        .from("profiles")
        .select("role")
        .eq("id", id)
        .maybeSingle();
      if (readErr) throw readErr;
      if (!current) return { ok: false, reason: "not_found" };
      if (!isStaffRole(current.role as string)) {
        return { ok: false, reason: "refused", message: "Only staff accounts can be deactivated." };
      }
      const { error } = await sb
        .from("profiles")
        .update({ status, deactivated_at: active ? null : now, updated_at: now })
        .eq("id", id);
      if (error) {
        if (isMissingColumn(error, "status") || isMissingColumn(error, "deactivated_at")) {
          return { ok: false, reason: "not_set_up" };
        }
        throw error;
      }
      // Deactivated until the admin says otherwise — a hundred years.
      const { error: banErr } = await sb.auth.admin.updateUserById(id, {
        ban_duration: active ? "none" : "876000h",
      });
      if (banErr) {
        await sb
          .from("profiles")
          .update({ status: active ? "deactivated" : "active", deactivated_at: active ? now : null })
          .eq("id", id);
        return { ok: false, reason: "refused", message: banErr.message };
      }
      return { ok: true };
    }
    const file = await readFileStore();
    const u = file.users.find((x) => x.id === id);
    if (!u) return { ok: false, reason: "not_found" };
    if (!isStaffRole(u.role)) {
      return { ok: false, reason: "refused", message: "Only staff accounts can be deactivated." };
    }
    u.status = status;
    u.deactivated_at = active ? undefined : now;
    await writeFileStore(file);
    return { ok: true };
  },

  /**
   * The consultant force-blocking a customer account, or unblocking it
   * (the team's paper, 13 October 2026). A blocked customer can't sign in
   * and is signed out on their next page; unblocked, they sign in with the
   * same email and password, their bookings, projects and courses as they
   * were. Supabase: the profile reads "blocked" (migration 031 lets the
   * status say so) and the sign-in is banned, as for a deactivated staff
   * account. A deleted account stays deleted.
   */
  async setCustomerBlocked(id: string, blocked: boolean): Promise<AccountChange> {
    const now = new Date().toISOString();
    const status: AccountStatus = blocked ? "blocked" : "active";
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data: current, error: readErr } = await sb
        .from("profiles")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (readErr) throw readErr;
      if (!current) return { ok: false, reason: "not_found" };
      if (isStaffRole(current.role as string)) {
        return { ok: false, reason: "refused", message: "Staff accounts are deactivated, not blocked." };
      }
      if (current.status === "deleted") {
        return { ok: false, reason: "refused", message: "This customer deleted their account." };
      }
      const { error } = await sb
        .from("profiles")
        .update({ status, deactivated_at: blocked ? now : null, updated_at: now })
        .eq("id", id);
      if (error) {
        // 23514: the status check from migration 027 doesn't know
        // "blocked" yet — migration 031 adds it.
        if (
          String(error.code) === "23514" ||
          isMissingColumn(error, "status") ||
          isMissingColumn(error, "deactivated_at")
        ) {
          return { ok: false, reason: "not_set_up" };
        }
        throw error;
      }
      const { error: banErr } = await sb.auth.admin.updateUserById(id, {
        ban_duration: blocked ? "876000h" : "none",
      });
      if (banErr) {
        await sb
          .from("profiles")
          .update({ status: blocked ? "active" : "blocked", deactivated_at: blocked ? null : now })
          .eq("id", id);
        return { ok: false, reason: "refused", message: banErr.message };
      }
      return { ok: true };
    }
    const file = await readFileStore();
    const u = file.users.find((x) => x.id === id);
    if (!u) return { ok: false, reason: "not_found" };
    if (isStaffRole(u.role)) {
      return { ok: false, reason: "refused", message: "Staff accounts are deactivated, not blocked." };
    }
    if (u.status === "deleted") {
      return { ok: false, reason: "refused", message: "This customer deleted their account." };
    }
    u.status = status;
    u.deactivated_at = blocked ? now : undefined;
    await writeFileStore(file);
    return { ok: true };
  },

  /**
   * The admin adding an account (the client's request of 8 October 2026):
   * a staff member, or a customer the admin signs up on their behalf. It
   * is ready to use at once — no confirmation email — with the temporary
   * password the admin passes on; the person changes it in Manage profile.
   */
  async create(input: AccountDetails & { password: string }): Promise<AccountChange & { id?: string }> {
    const email = input.email.trim().toLowerCase();
    const full_name = fullNameOf(input);
    const country = input.country?.trim() || null;
    const organization = input.organization?.trim() || null;
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb.auth.admin.createUser({
        email,
        password: input.password,
        email_confirm: true,
        user_metadata: {
          first_name: input.first_name.trim(),
          last_name: input.last_name.trim(),
          full_name,
          country,
          organization,
        },
      });
      if (error || !data.user) {
        if (/already|exists|registered/i.test(error?.message ?? "")) return { ok: false, reason: "exists" };
        return { ok: false, reason: "refused", message: error?.message ?? "The account couldn't be made." };
      }
      const id = data.user.id;
      // The sign-up trigger has made the profile; the role is the admin's
      // to set, and nothing the trigger can know.
      const { error: pErr } = await sb.from("profiles").upsert(
        {
          id,
          full_name,
          first_name: input.first_name.trim(),
          last_name: input.last_name.trim(),
          email,
          country,
          organization,
          role: input.role,
          status: "active",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
      if (pErr) {
        // Half an account is worse than none: take the sign-in back out.
        await sb.auth.admin.deleteUser(id).catch(() => {});
        if (isMissingColumn(pErr, "first_name") || isMissingColumn(pErr, "status")) {
          return { ok: false, reason: "not_set_up" };
        }
        throw pErr;
      }
      return { ok: true, id };
    }
    const made = await Users.create({
      email,
      password: input.password,
      name: full_name,
      first_name: input.first_name,
      last_name: input.last_name,
      country: country ?? undefined,
      organization: organization ?? undefined,
      role: input.role,
    });
    if (!made.ok) return { ok: false, reason: "exists" };
    return { ok: true, id: made.user.id };
  },

  /**
   * The admin editing an account: name, email, role, country, company,
   * and — only when given — a new temporary password. A deleted account is
   * not edited, and no one changes their own role (an admin who made
   * themselves a customer would lock themselves out of this page).
   */
  async update(
    id: string,
    input: AccountDetails & { password?: string },
    actorId: string,
  ): Promise<AccountChange> {
    const current = await this.get(id);
    if (!current) return { ok: false, reason: "not_found" };
    if (current.status === "deleted") {
      return { ok: false, reason: "refused", message: "A deleted account can't be edited." };
    }
    if (id === actorId && input.role !== current.role) {
      return { ok: false, reason: "refused", message: "You can't change your own role." };
    }
    const email = input.email.trim().toLowerCase();
    const full_name = fullNameOf(input);
    const country = input.country?.trim() || null;
    const organization = input.organization?.trim() || null;
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error: authErr } = await sb.auth.admin.updateUserById(id, {
        ...(email !== current.email ? { email, email_confirm: true } : {}),
        ...(input.password ? { password: input.password } : {}),
        user_metadata: { first_name: input.first_name.trim(), last_name: input.last_name.trim(), full_name },
      });
      if (authErr) {
        if (/already|exists|registered/i.test(authErr.message)) return { ok: false, reason: "exists" };
        return { ok: false, reason: "refused", message: authErr.message };
      }
      const { error } = await sb
        .from("profiles")
        .update({
          full_name,
          first_name: input.first_name.trim(),
          last_name: input.last_name.trim(),
          email,
          country,
          organization,
          role: input.role,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) {
        if (isMissingColumn(error, "first_name") || isMissingColumn(error, "email")) {
          return { ok: false, reason: "not_set_up" };
        }
        throw error;
      }
      return { ok: true };
    }
    const file = await readFileStore();
    const u = file.users.find((x) => x.id === id);
    if (!u) return { ok: false, reason: "not_found" };
    if (
      email !== u.email.toLowerCase() &&
      file.users.some((x) => x.id !== id && x.email.toLowerCase() === email && x.status !== "deleted")
    ) {
      return { ok: false, reason: "exists" };
    }
    u.email = email;
    u.name = full_name;
    u.first_name = input.first_name.trim();
    u.last_name = input.last_name.trim();
    u.country = country ?? undefined;
    u.organization = organization ?? undefined;
    u.role = input.role;
    if (input.password) u.password_hash = hashPassword(input.password);
    await writeFileStore(file);
    return { ok: true };
  },
};

/* ─── helpers ─────────────────────────────────────────────────────────── */

function hhmmTo12h(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${period}`;
}

/**
 * Whether a Supabase error means "that column doesn't exist" — Postgres
 * reports 42703, PostgREST's schema cache PGRST204.
 */
function isMissingColumn(error: unknown, column: string): boolean {
  const e = error as { code?: string; message?: string };
  return (
    (e.code === "42703" || e.code === "PGRST204") &&
    (e.message ?? "").includes(column)
  );
}
