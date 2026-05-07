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

/* ─── Public types ───────────────────────────────────────────────────── */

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
  status: "pending" | "confirmed" | "cancelled" | "completed";
  user_id?: string | null;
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
  subscribers: Subscriber[];
  bookings: Booking[];
  contact_requests: ContactRequest[];
  enrollments: Enrollment[];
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

function emptyStore(): FileShape {
  return { subscribers: [], bookings: [], contact_requests: [], enrollments: [] };
}

async function readFileStore(): Promise<FileShape> {
  if (isServerlessRuntime) {
    if (!memoryStore) memoryStore = emptyStore();
    return memoryStore;
  }
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    return JSON.parse(raw) as FileShape;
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
