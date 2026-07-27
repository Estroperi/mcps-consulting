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
import { hashPassword, verifyPassword } from "@/lib/auth/passwords";

/* ─── Public types ───────────────────────────────────────────────────── */

export type DemoUser = {
  id: string;
  email: string;
  name: string;
  organization?: string;
  /** scrypt-hashed; never returned from any public API */
  password_hash: string;
  role: "client" | "employee" | "admin" | "accountant";
  created_at: string;
};

export type Subscriber = {
  id: string;
  email: string;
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
  meeting_link?: string;
  meeting_provider?: "zoom" | "meet" | "other";
  rejection_reason?: string;
  created_at: string;
};

export type ContactRequest = {
  id: string;
  reason: "consult" | "training" | "speaking" | "media" | "other";
  name: string;
  email: string;
  message: string;
  created_at: string;
};

export type Enrollment = {
  id: string;
  user_id: string;
  course_id: string;
  progress: number;
  enrolled_at: string;
};

export type PaymentMethod = "gcash" | "maya" | "bank_transfer" | "other";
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
  /** Sum of items — stored so a historical invoice can't drift. */
  amount: number;
  currency: string;
  status: InvoiceStatus;
  issued_at: string;
  due_at: string;
  notes?: string;
  created_by: string;
  /** Set when status moves to "paid". */
  paid_at?: string | null;
};

export type NewsletterDraft = {
  id: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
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
  | "payment.note_added"
  | "lead.created"
  | "lead.document_attached"
  | "invoice.created"
  | "invoice.status_changed"
  | "receipt.viewed"
  | "ledger.exported";

export type AuditEvent = {
  id: string;
  at: string;
  /** Who did it. "System" for automated entries like auto-verification. */
  actor_name: string;
  actor_email?: string;
  actor_role: string;
  action: AuditAction;
  /** What it happened to. */
  entity_kind: "payment" | "lead" | "document" | "ledger" | "invoice";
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
};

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
  const payments = client ? seedPayments(client) : [];
  const project_leads = seedProjectLeads();

  return {
    users,
    subscribers: seedSubscribers(),
    bookings: seedBookings(clientId),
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
    invoices: seedInvoices(project_leads),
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

  return [
    {
      ...base,
      id: "inv-seed-1",
      number: "INV-2026-0001",
      items: [
        { description: "Discovery & diagnostic workshop", quantity: 1, unit_amount: 85_000 },
        { description: "Stakeholder interviews", quantity: 12, unit_amount: 4_500 },
      ],
      amount: 85_000 + 12 * 4_500,
      status: "paid",
      issued_at: daysFromNow(-58, 9, 0),
      due_at: daysFromNow(-28, 9, 0),
      paid_at: daysFromNow(-33, 14, 20),
      notes: "Settled by bank transfer, ref BPI-449021.",
    },
    {
      ...base,
      id: "inv-seed-2",
      number: "INV-2026-0002",
      items: [
        { description: "Cohort 1 facilitation — 6 sessions", quantity: 6, unit_amount: 32_000 },
        { description: "Materials & workbooks", quantity: 24, unit_amount: 1_200 },
      ],
      amount: 6 * 32_000 + 24 * 1_200,
      status: "sent",
      issued_at: daysFromNow(-12, 10, 30),
      due_at: daysFromNow(18, 10, 30),
      paid_at: null,
      notes: "Net 30. PO reference MAR-2026-114.",
    },
  ];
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
        { id: "doc-1", name: "Cohort 1 — Kickoff brief.pdf", size: "1.8 MB", byte_size: 1_881_088, kind: "pdf", mime_type: "application/pdf", uploadedAt: "2026-04-14T10:14:00+08:00", uploadedBy: "Coach Tina" },
        { id: "doc-2", name: "Module 1 deck — Coaching foundations.pptx", size: "12.4 MB", byte_size: 13_002_752, kind: "slide", mime_type: "application/vnd.openxmlformats-officedocument.presentationml.presentation", uploadedAt: "2026-04-21T15:02:00+08:00", uploadedBy: "Coach Tina" },
        { id: "doc-3", name: "Pulse survey — wave 1 results.xlsx", size: "640 KB", byte_size: 655_360, kind: "sheet", mime_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", uploadedAt: "2026-05-02T08:30:00+08:00", uploadedBy: "Coach Tina" },
      ],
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
        { id: "doc-4", name: "Listening sessions — synthesis.docx", size: "320 KB", byte_size: 327_680, kind: "doc", mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", uploadedAt: "2026-05-06T11:48:00+08:00", uploadedBy: "Coach Tina" },
        { id: "doc-5", name: "Anonymized quote bank.xlsx", size: "210 KB", byte_size: 215_040, kind: "sheet", mime_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", uploadedAt: "2026-05-08T16:21:00+08:00", uploadedBy: "Coach Tina" },
      ],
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
        { id: "doc-7", name: "Welcome packet — Cohort 1.pdf", size: "1.1 MB", byte_size: 1_153_434, kind: "pdf", mime_type: "application/pdf", uploadedAt: "2026-04-02T09:30:00+08:00", uploadedBy: "Coach Tina" },
        { id: "doc-8", name: "Reflection prompts — Weeks 1-4.docx", size: "180 KB", byte_size: 184_320, kind: "doc", mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", uploadedAt: "2026-04-09T10:14:00+08:00", uploadedBy: "Coach Tina" },
      ],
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
  const project_leads =
    s.project_leads && s.project_leads.length > 0
      ? s.project_leads
      : seedProjectLeads();

  return {
    users,
    subscribers: s.subscribers ?? [],
    bookings: s.bookings ?? [],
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
  async add(email: string, source = "site"): Promise<{ ok: true; alreadyExists: boolean }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb
        .from("subscribers")
        .upsert({ email, source }, { onConflict: "email" });
      if (error) throw error;
      return { ok: true, alreadyExists: false };
    }

    const data = await readFileStore();
    const exists = data.subscribers.find((s) => s.email === email);
    if (exists) return { ok: true, alreadyExists: true };

    data.subscribers.push({
      id: uuid(),
      email,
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
};

/* ─── API: Bookings ──────────────────────────────────────────────────── */

export const Bookings = {
  /** Returns ISO date strings for slots that are taken on a given local date. */
  async takenSlotsOn(localDate: Date): Promise<string[]> {
    const start = new Date(localDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("bookings")
        .select("scheduled_at")
        .gte("scheduled_at", start.toISOString())
        .lt("scheduled_at", end.toISOString())
        .in("status", ["pending", "confirmed"]);
      if (error) throw error;
      return (data ?? []).map((r) => isoToLocalHHMM(r.scheduled_at as string));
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
      .map((b) => isoToLocalHHMM(b.scheduled_at));
  },

  async create(input: {
    date: Date;
    time: string; // "HH:MM"
    type: Booking["type"];
    name: string;
    email: string;
    organization?: string;
    notes?: string;
    user_id?: string | null;
  }): Promise<{ ok: true; id: string } | { ok: false; reason: "conflict" | "invalid" }> {
    const scheduled_at = combineDateTime(input.date, input.time);
    if (!scheduled_at) return { ok: false, reason: "invalid" };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("bookings")
        .insert({
          type: input.type,
          scheduled_at: scheduled_at.toISOString(),
          duration_minutes: 30,
          name: input.name,
          email: input.email,
          organization: input.organization ?? null,
          notes: input.notes ?? null,
          status: "confirmed",
          user_id: input.user_id ?? null,
        })
        .select("id")
        .single();

      if (error) {
        // Postgres unique-violation on scheduled_at = slot taken
        if ((error as { code?: string }).code === "23505") {
          return { ok: false, reason: "conflict" };
        }
        throw error;
      }
      return { ok: true, id: data.id as string };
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
      status: "confirmed",
      user_id: input.user_id ?? null,
      created_at: new Date().toISOString(),
    });
    await writeFileStore(file);
    return { ok: true, id };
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
  }): Promise<{ ok: true; id: string }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("contact_requests")
        .insert(input)
        .select("id")
        .single();
      if (error) throw error;
      return { ok: true, id: data.id as string };
    }

    const file = await readFileStore();
    const id = uuid();
    file.contact_requests.push({
      id,
      ...input,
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
};

/* ─── API: Payments ──────────────────────────────────────────────────── */

/** Maps the file-store Payment shape to the Supabase `payments` row shape. */
function paymentToRow(p: Payment): Record<string, unknown> {
  return {
    id: p.id,
    user_id: p.user_id ?? null,
    course_id: p.course_id ?? null,
    booking_id: p.booking_id ?? null,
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
  await Audit.log({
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
}

export const Payments = {
  async create(input: {
    user_id?: string | null;
    course_id?: string | null;
    booking_id?: string | null;
    amount: number;
    method: PaymentMethod;
    reference: string;
    description?: string;
    payer_name?: string;
    payer_email?: string;
  }): Promise<{ ok: true; payment: Payment }> {
    const payment: Payment = {
      // Bare uuid — payments.id is a `uuid` column in Supabase, so a
      // "pay-" prefix would make every production insert fail.
      id: uuid(),
      user_id: input.user_id ?? null,
      course_id: input.course_id ?? null,
      booking_id: input.booking_id ?? null,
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
      reviewed_by: AUTO_VERIFIER,
      reviewed_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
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
      await logPaymentRecorded(saved);
      return { ok: true, payment: saved };
    }

    const file = await readFileStore();
    file.payments.unshift(payment);
    await writeFileStore(file);
    await logPaymentRecorded(payment);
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
      // upsert pattern: try insert, on conflict do nothing
      const { data, error } = await sb
        .from("event_registrations")
        .upsert(input, { onConflict: "event_slug,email" })
        .select("id")
        .single();
      if (error) throw error;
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
};

/* ─── API: Notifications ─────────────────────────────────────────────── */

export const Notifications = {
  async push(n: Omit<Notification, "id" | "created_at">): Promise<{ ok: true; id: string }> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("notifications")
        .insert(n)
        .select("id")
        .single();
      if (error) throw error;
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
  };
}

/** Lead + its docs, in one round trip. Bytes are excluded from lists. */
const LEAD_SELECT =
  "*, docs:project_lead_docs(id,lead_id,name,size,byte_size,kind,label,mime_type,uploaded_at,uploaded_by)";

export const ProjectLeads = {
  async list(): Promise<ProjectLead[]> {
    const sb = getSupabaseAdmin();
    if (sb) {
      const { data, error } = await sb
        .from("project_leads")
        .select(LEAD_SELECT)
        .order("started_at", { ascending: false });
      if (error) throw error;
      // The select omits `data`, so flag downloadability explicitly.
      return (data as Record<string, unknown>[]).map((r) => {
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
      const { data, error } = await sb
        .from("project_leads")
        .select(LEAD_SELECT)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const lead = rowToLead(data as Record<string, unknown>);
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
      const { data, error } = await sb
        .from("project_leads")
        .select(LEAD_SELECT)
        .ilike("customer_email", e)
        .order("started_at", { ascending: false });
      if (error) throw error;
      return (data as Record<string, unknown>[]).map((r) => {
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
  }): Promise<{ ok: true; lead: ProjectLead }> {
    const lead: ProjectLead = {
      id: `lead-${uuid()}`,
      title: input.title.trim(),
      customerName: input.customerName.trim(),
      customerEmail: input.customerEmail.trim().toLowerCase(),
      organization: input.organization.trim(),
      owner: input.owner?.trim() || "Coach Tina Sioson",
      status: "active",
      startedAt: new Date().toISOString(),
      summary: input.summary.trim(),
      docs: [],
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("project_leads").insert(leadToRow(lead));
      if (error) throw error;
      return { ok: true, lead };
    }

    const file = await readFileStore();
    file.project_leads.unshift(lead);
    await writeFileStore(file);
    return { ok: true, lead };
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
      uploadedAt: new Date().toISOString(),
      uploadedBy: input.uploadedBy ?? "Coach Tina",
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const lead = await this.byId(leadId);
      if (!lead) return { ok: false, reason: "not_found" };

      const { error } = await sb
        .from("project_lead_docs")
        .insert(docToRow(leadId, doc));
      if (error) throw error;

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
    amount_centavos: Math.round(i.amount * 100),
    currency: i.currency,
    status: i.status,
    issued_at: i.issued_at,
    due_at: i.due_at,
    paid_at: i.paid_at ?? null,
    notes: i.notes ?? null,
    created_by: i.created_by,
  };
}

function rowToInvoice(r: Record<string, unknown>): Invoice {
  return {
    id: r.id as string,
    number: r.number as string,
    lead_id: r.lead_id as string,
    lead_title: r.lead_title as string,
    customer_name: r.customer_name as string,
    customer_email: r.customer_email as string,
    organization: (r.organization as string) ?? "",
    items: (r.items as InvoiceItem[]) ?? [],
    amount: Math.round(Number(r.amount_centavos ?? 0)) / 100,
    currency: (r.currency as string) ?? "PHP",
    status: r.status as InvoiceStatus,
    issued_at: r.issued_at as string,
    due_at: r.due_at as string,
    paid_at: (r.paid_at as string | null) ?? null,
    notes: (r.notes as string | undefined) ?? undefined,
    created_by: r.created_by as string,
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
    return [...file.invoices].sort(
      (a, b) => new Date(b.issued_at).getTime() - new Date(a.issued_at).getTime(),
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
    return file.invoices.find((i) => i.id === id) ?? null;
  },

  async create(input: {
    lead: ProjectLead;
    items: InvoiceItem[];
    due_at: string;
    notes?: string;
    created_by: string;
  }): Promise<{ ok: true; invoice: Invoice }> {
    const sb = getSupabaseAdmin();
    const year = new Date().getFullYear();

    // Numbered at creation and stored, so an issued invoice number never
    // shifts when another is added or voided.
    let usedThisYear: number;
    let file: FileShape | null = null;
    if (sb) {
      const { count, error } = await sb
        .from("invoices")
        .select("id", { count: "exact", head: true })
        .like("number", `INV-${year}-%`);
      if (error) throw error;
      usedThisYear = count ?? 0;
    } else {
      file = await readFileStore();
      usedThisYear = file.invoices.filter((i) =>
        i.number.startsWith(`INV-${year}-`),
      ).length;
    }

    const amount = input.items.reduce(
      (sum, it) => sum + it.quantity * it.unit_amount,
      0,
    );

    const invoice: Invoice = {
      id: `inv-${uuid()}`,
      number: `INV-${year}-${String(usedThisYear + 1).padStart(4, "0")}`,
      lead_id: input.lead.id,
      lead_title: input.lead.title,
      customer_name: input.lead.customerName,
      customer_email: input.lead.customerEmail,
      organization: input.lead.organization,
      items: input.items,
      amount,
      currency: "PHP",
      status: "draft",
      issued_at: new Date().toISOString(),
      due_at: input.due_at,
      notes: input.notes?.trim() || undefined,
      created_by: input.created_by,
      paid_at: null,
    };

    if (sb) {
      const { data, error } = await sb
        .from("invoices")
        .insert(invoiceToRow(invoice))
        .select("*")
        .single();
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
    return { ok: true, invoice: file.invoices[idx]! };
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

/* ─── API: Newsletter comments ──────────────────────────────────────── */

export const NewsletterComments = {
  async listForPost(post_slug: string): Promise<NewsletterComment[]> {
    const file = await readFileStore();
    return file.newsletter_comments
      .filter((c) => c.post_slug === post_slug)
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
  },

  async add(input: {
    post_slug: string;
    author_name: string;
    author_email?: string;
    body: string;
  }): Promise<{ ok: true; comment: NewsletterComment }> {
    const file = await readFileStore();
    const comment: NewsletterComment = {
      id: `cmt-${uuid()}`,
      post_slug: input.post_slug,
      author_name: input.author_name.trim(),
      author_email: input.author_email?.trim().toLowerCase(),
      body: input.body.trim(),
      created_at: new Date().toISOString(),
    };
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
  async findByEmail(email: string): Promise<DemoUser | null> {
    const file = await readFileStore();
    const e = email.trim().toLowerCase();
    return file.users.find((u) => u.email.toLowerCase() === e) ?? null;
  },

  async create(input: {
    email: string;
    password: string;
    name: string;
    organization?: string;
    role?: DemoUser["role"];
  }): Promise<{ ok: true; user: PublicUser } | { ok: false; reason: "exists" }> {
    const file = await readFileStore();
    const e = input.email.trim().toLowerCase();
    if (file.users.some((u) => u.email.toLowerCase() === e)) {
      return { ok: false, reason: "exists" };
    }
    const user: DemoUser = {
      id: uuid(),
      email: e,
      name: input.name.trim(),
      organization: input.organization,
      password_hash: hashPassword(input.password),
      role: input.role ?? "client",
      created_at: new Date().toISOString(),
    };
    file.users.push(user);
    await writeFileStore(file);
    return { ok: true, user: toPublic(user) };
  },

  /** Returns the public user shape on success, or null on bad credentials. */
  async authenticate(email: string, password: string): Promise<PublicUser | null> {
    const u = await this.findByEmail(email);
    if (!u) return null;
    if (!verifyPassword(password, u.password_hash)) return null;
    return toPublic(u);
  },

  async list(): Promise<PublicUser[]> {
    const file = await readFileStore();
    return file.users.map(toPublic);
  },
};

/* ─── helpers ─────────────────────────────────────────────────────────── */

function combineDateTime(date: Date, hhmm: string): Date | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
  const d = new Date(date);
  d.setHours(h, mi, 0, 0);
  return d;
}

function isoToLocalHHMM(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours().toString().padStart(2, "0");
  const m = d.getMinutes().toString().padStart(2, "0");
  return `${h}:${m}`;
}
