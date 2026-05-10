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
  role: "client" | "employee" | "admin";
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
  notifications: Notification[];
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
  role: "client" | "employee" | "admin";
  organization?: string;
}> = [
  {
    email: "admin@mcps.test",
    password: "admin123",
    name: "Tina Sioson (Demo Admin)",
    role: "admin",
  },
  {
    email: "employee@mcps.test",
    password: "employee123",
    name: "Wesly Owenz (Demo Associate)",
    role: "employee",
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
  return {
    users,
    subscribers: seedSubscribers(),
    bookings: seedBookings(clientId),
    contact_requests: seedContactRequests(),
    enrollments: clientId ? seedEnrollments(clientId) : [],
    event_registrations: clientEmail ? seedEventRegistrations(client!) : [],
    notifications: seedNotifications(clientId),
  };
}

/* ─── Demo seed data ─────────────────────────────────────────────────── */
/**
 * Seeds a believable snapshot of activity so the admin console shows real
 * shapes on first run. All timestamps are anchored relative to "now" so
 * the data feels current regardless of when the project is built.
 */
function daysFromNow(days: number, hour = 9, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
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

function seedEventRegistrations(client: DemoUser): EventRegistration[] {
  return [
    {
      id: "evr-seed-1",
      event_slug: "rest-as-strategy-panel",
      email: client.email,
      name: client.name,
      organization: client.organization,
      user_id: client.id,
      created_at: daysFromNow(-9, 13, 18),
    },
    {
      id: "evr-seed-2",
      event_slug: "feedback-fluency-workshop",
      email: client.email,
      name: client.name,
      organization: client.organization,
      user_id: client.id,
      created_at: daysFromNow(-3, 11, 5),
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
  return {
    users,
    subscribers: s.subscribers ?? [],
    bookings: s.bookings ?? [],
    contact_requests: s.contact_requests ?? [],
    enrollments: s.enrollments ?? [],
    event_registrations: s.event_registrations ?? [],
    notifications: s.notifications ?? [],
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
