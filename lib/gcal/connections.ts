import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { noStoreFetch } from "@/lib/supabase/no-store";
import { open, seal } from "@/lib/gcal/crypto";

/**
 * Consultants' Google Calendar links (migration 034). Supabase only: with
 * no database configured there is nowhere safe to keep a token, so the
 * feature reports "not set up" instead of keeping one in memory.
 *
 * If the table doesn't exist yet (034 not run), reads return nothing and
 * the site behaves exactly as before.
 */
export type CalendarConnection = {
  user_id: string;
  user_email: string;
  user_name: string | null;
  google_email: string;
  takes_bookings: boolean;
  status: "connected" | "reconnect";
  last_error: string | null;
  connected_at: string;
};

const PUBLIC_COLS =
  "user_id,user_email,user_name,google_email,takes_bookings,status,last_error,connected_at";

let client: SupabaseClient | null | undefined;
function db(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  client = url && key
    ? createClient(url, key, {
        auth: { autoRefreshToken: false, persistSession: false },
        global: { fetch: noStoreFetch },
      })
    : null;
  return client;
}

export function connectionsAvailable(): boolean {
  return db() !== null;
}

/** "relation does not exist" — 034 hasn't been run. Treated as empty. */
function missingTable(e: { code?: string; message?: string } | null): boolean {
  return Boolean(e && (e.code === "42P01" || e.code === "PGRST205" || /calendar_connections/.test(e.message ?? "")));
}

export const CalendarConnections = {
  async list(): Promise<CalendarConnection[]> {
    const sb = db();
    if (!sb) return [];
    const { data, error } = await sb.from("calendar_connections").select(PUBLIC_COLS).order("connected_at");
    if (missingTable(error)) return [];
    if (error) throw error;
    return (data ?? []) as CalendarConnection[];
  },

  async get(userId: string): Promise<CalendarConnection | null> {
    return (await this.list()).find((c) => c.user_id === userId) ?? null;
  },

  /** The decrypted refresh token. Server code only; never returned to a page. */
  async refreshTokenOf(userId: string): Promise<string | null> {
    const sb = db();
    if (!sb) return null;
    const { data, error } = await sb
      .from("calendar_connections")
      .select("refresh_token_enc,status")
      .eq("user_id", userId)
      .maybeSingle();
    if (missingTable(error) || !data || data.status !== "connected") return null;
    if (error) throw error;
    try {
      return open(data.refresh_token_enc as string);
    } catch {
      // Key changed since it was saved: same as a revoked grant.
      await this.markReconnect(userId, "Saved token can't be read (secret changed). Reconnect.");
      return null;
    }
  },

  async save(input: {
    user_id: string;
    user_email: string;
    user_name?: string | null;
    google_email: string;
    refresh_token: string;
  }): Promise<void> {
    const sb = db();
    if (!sb) throw new Error("Supabase is not configured");
    const now = new Date().toISOString();
    const { error } = await sb.from("calendar_connections").upsert({
      user_id: input.user_id,
      user_email: input.user_email,
      user_name: input.user_name ?? null,
      google_email: input.google_email,
      refresh_token_enc: seal(input.refresh_token),
      status: "connected",
      last_error: null,
      connected_at: now,
      updated_at: now,
    });
    if (error) throw error;
  },

  async setTakesBookings(userId: string, on: boolean): Promise<void> {
    const sb = db();
    if (!sb) return;
    const { error } = await sb
      .from("calendar_connections")
      .update({ takes_bookings: on, updated_at: new Date().toISOString() })
      .eq("user_id", userId);
    if (error) throw error;
  },

  async markReconnect(userId: string, why: string): Promise<void> {
    const sb = db();
    if (!sb) return;
    await sb
      .from("calendar_connections")
      .update({ status: "reconnect", last_error: why.slice(0, 300), updated_at: new Date().toISOString() })
      .eq("user_id", userId);
  },

  async remove(userId: string): Promise<void> {
    const sb = db();
    if (!sb) return;
    const { error } = await sb.from("calendar_connections").delete().eq("user_id", userId);
    if (error && !missingTable(error)) throw error;
  },

  /** Remember which consultant's calendar holds a booking's event. */
  async linkBooking(bookingId: string, eventId: string | null, ownerId: string | null): Promise<void> {
    const sb = db();
    if (!sb) return;
    await sb.from("bookings").update({ gcal_event_id: eventId, gcal_owner_id: ownerId }).eq("id", bookingId);
  },

  async bookingEvent(bookingId: string): Promise<{ eventId: string; ownerId: string } | null> {
    const sb = db();
    if (!sb) return null;
    const { data, error } = await sb
      .from("bookings")
      .select("gcal_event_id,gcal_owner_id")
      .eq("id", bookingId)
      .maybeSingle();
    if (error || !data?.gcal_event_id || !data.gcal_owner_id) return null;
    return { eventId: data.gcal_event_id as string, ownerId: data.gcal_owner_id as string };
  },
};
