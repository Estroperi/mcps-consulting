import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { buildSeedSnapshot, seedAccounts } from "@/lib/db/store";
import { courses } from "@/data/courses";

/**
 * One-shot seeder that fills a fresh Supabase project with the same demo
 * snapshot the local file store has always had.
 *
 * Two things make this more than a bulk insert:
 *
 *   1. **Auth users.** Once Supabase is configured the app authenticates
 *      through Supabase Auth, so the four test accounts have to exist in
 *      `auth.users` — a `profiles` row alone won't let anyone log in.
 *   2. **Id remapping.** The file store uses readable ids ("pay-seed-1",
 *      "seed-client-…"). Postgres declares those columns `uuid`, so every
 *      seeded id is swapped for a real uuid and the foreign keys are
 *      rewritten to match.
 *
 * Idempotent: existing rows are upserted, and an account that already
 * exists in auth is reused rather than duplicated.
 */

export type SeedReport = {
  ok: boolean;
  steps: Array<{ step: string; count: number; note?: string }>;
  errors: string[];
};

function uuid(): string {
  return globalThis.crypto.randomUUID();
}

/**
 * Supabase errors are plain objects, not Errors — String()-ing one gives
 * "[object Object]", which tells you nothing when a step fails.
 */
function describe(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object") {
    const e = err as Record<string, unknown>;
    return (
      [e.message, e.details, e.hint, e.code].filter(Boolean).join(" · ") ||
      JSON.stringify(err)
    );
  }
  return String(err);
}

function admin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase is not configured — set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function seedSupabase(): Promise<SeedReport> {
  const sb = admin();
  const snap = buildSeedSnapshot();
  const report: SeedReport = { ok: true, steps: [], errors: [] };

  const record = (step: string, count: number, note?: string) =>
    report.steps.push({ step, count, note });

  const fail = (step: string, err: unknown) => {
    report.ok = false;
    report.errors.push(`${step}: ${describe(err)}`);
  };

  /**
   * Skips a step whose table already holds rows.
   *
   * Several steps below use plain inserts rather than upserts, because
   * their ids are generated fresh each run — so without this guard a
   * second run would silently duplicate the whole ledger. Making the
   * seeder re-runnable matters: the first run usually fixes one thing
   * and needs repeating.
   */
  const alreadyPopulated = async (table: string): Promise<boolean> => {
    const { count, error } = await sb
      .from(table)
      .select("*", { count: "exact", head: true });
    if (error) return false;
    return (count ?? 0) > 0;
  };

  /* ─── 1. Auth users + profiles ──────────────────────────────────────
   * Maps the file-store user id → the real auth uuid, so every seeded
   * foreign key below can be rewritten.                              */
  const userIdByEmail = new Map<string, string>();
  const uuidBySeedUserId = new Map<string, string>();

  try {
    const { data: existing } = await sb.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });
    for (const u of existing?.users ?? []) {
      if (u.email) userIdByEmail.set(u.email.toLowerCase(), u.id);
    }

    let created = 0;
    for (const acct of seedAccounts()) {
      let id = userIdByEmail.get(acct.email.toLowerCase());

      if (!id) {
        const { data, error } = await sb.auth.admin.createUser({
          email: acct.email,
          password: acct.password,
          email_confirm: true,
          user_metadata: { full_name: acct.name },
        });
        if (error) throw error;
        id = data.user!.id;
        userIdByEmail.set(acct.email.toLowerCase(), id);
        created++;
      }

      // The handle_new_user trigger creates a bare profile; set the role.
      const { error: pErr } = await sb.from("profiles").upsert(
        {
          id,
          full_name: acct.name,
          organization: acct.organization ?? null,
          role: acct.role,
        },
        { onConflict: "id" },
      );
      if (pErr) throw pErr;
    }

    // Link the file-store's synthetic ids to the real auth uuids.
    for (const u of snap.users) {
      const real = userIdByEmail.get(u.email.toLowerCase());
      if (real) uuidBySeedUserId.set(u.id, real);
    }

    record(
      "auth users + profiles",
      seedAccounts().length,
      `${created} created, ${seedAccounts().length - created} already existed`,
    );
  } catch (err) {
    fail("auth users + profiles", err);
    // Everything downstream keys off these ids, so stop here.
    return report;
  }

  const clientId = userIdByEmail.get("client@mcps.test") ?? null;

  /* ─── 2. Courses ────────────────────────────────────────────────────
   * The app reads the catalog from data/courses.ts, but payments and
   * enrollments carry a course_id foreign key, so the rows must exist. */
  try {
    const rows = courses.map((c) => ({
      id: c.id,
      title: c.title,
      tagline: c.tagline,
      category: c.category,
      tier: c.tier,
      level: c.level,
      duration: c.duration,
      lessons: c.lessons,
      rating: c.rating,
      ratings_count: c.ratingsCount,
      enrolled: c.enrolled,
      price: c.price ?? null,
      cover_gradient: c.cover,
      instructor: c.instructor,
      highlights: c.highlights,
      published: true,
    }));
    const { error } = await sb.from("courses").upsert(rows, { onConflict: "id" });
    if (error) throw error;
    record("courses", rows.length);
  } catch (err) {
    fail("courses", err);
  }

  /* ─── 3. Subscribers + inquiries ────────────────────────────────── */
  try {
    const rows = snap.subscribers.map((s) => ({
      email: s.email,
      source: s.source,
      created_at: s.created_at,
    }));
    const { error } = await sb
      .from("subscribers")
      .upsert(rows, { onConflict: "email" });
    if (error) throw error;
    record("subscribers", rows.length);
  } catch (err) {
    fail("subscribers", err);
  }

  try {
    const rows = snap.contact_requests.map((c) => ({
      id: uuid(),
      reason: c.reason,
      name: c.name,
      email: c.email,
      message: c.message,
      created_at: c.created_at,
    }));
    if (await alreadyPopulated("contact_requests")) {
      record("contact requests", 0, "already populated — skipped");
    } else {
      const { error } = await sb.from("contact_requests").insert(rows);
      if (error) throw error;
      record("contact requests", rows.length);
    }
  } catch (err) {
    fail("contact requests", err);
  }

  /* ─── 4. Bookings ───────────────────────────────────────────────── */
  const uuidBySeedBookingId = new Map<string, string>();
  try {
    const rows = snap.bookings.map((b) => {
      const id = uuid();
      uuidBySeedBookingId.set(b.id, id);
      return {
        id,
        user_id: b.user_id ? (uuidBySeedUserId.get(b.user_id) ?? null) : null,
        type: b.type,
        scheduled_at: b.scheduled_at,
        duration_minutes: b.duration_minutes,
        name: b.name,
        email: b.email,
        organization: b.organization ?? null,
        notes: b.notes ?? null,
        status: b.status,
        created_at: b.created_at,
      };
    });
    // Guarded rather than upserted: an upsert replaces the row, and a
    // seeded payment already references its booking id.
    if (await alreadyPopulated("bookings")) {
      record("bookings", 0, "already populated — skipped");
    } else {
      const { error } = await sb.from("bookings").insert(rows);
      if (error) throw error;
      record("bookings", rows.length);
    }
  } catch (err) {
    fail("bookings", err);
  }

  /* ─── 5. Enrollments ────────────────────────────────────────────── */
  try {
    if (clientId) {
      const rows = snap.enrollments.map((e) => ({
        id: uuid(),
        user_id: clientId,
        course_id: e.course_id,
        progress: e.progress,
        enrolled_at: e.enrolled_at,
      }));
      if (await alreadyPopulated("enrollments")) {
        record("enrollments", 0, "already populated — skipped");
      } else {
        const { error } = await sb.from("enrollments").insert(rows);
        if (error) throw error;
        record("enrollments", rows.length);
      }
    }
  } catch (err) {
    fail("enrollments", err);
  }

  /* ─── 5b. Event registrations ───────────────────────────────────── */
  try {
    const rows = snap.event_registrations.map((r) => ({
      id: uuid(),
      event_slug: r.event_slug,
      name: r.name,
      email: r.email,
      organization: r.organization ?? null,
      notes: r.notes ?? null,
      attended: r.attended ?? false,
      user_id: r.user_id ? (uuidBySeedUserId.get(r.user_id) ?? null) : null,
      created_at: r.created_at,
    }));
    const { error } = await sb
      .from("event_registrations")
      .upsert(rows, { onConflict: "event_slug,email" });
    if (error) throw error;
    record("event registrations", rows.length);
  } catch (err) {
    fail("event registrations", err);
  }

  /* ─── 6. Payments (the ledger) ──────────────────────────────────── */
  const uuidBySeedPaymentId = new Map<string, string>();
  try {
    const rows = snap.payments.map((p) => {
      const id = uuid();
      uuidBySeedPaymentId.set(p.id, id);
      return {
        id,
        user_id: p.user_id ? (uuidBySeedUserId.get(p.user_id) ?? null) : null,
        booking_id: p.booking_id
          ? (uuidBySeedBookingId.get(p.booking_id) ?? null)
          : null,
        course_id: p.course_id ?? null,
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
    });
    if (await alreadyPopulated("payments")) {
      record("payments", 0, "already populated — skipped");
    } else {
      const { error } = await sb.from("payments").insert(rows);
      if (error) throw error;
      record("payments", rows.length);
    }
  } catch (err) {
    fail("payments", err);
  }

  /* ─── 7. Project leads + their documents ────────────────────────── */
  try {
    const leadRows = snap.project_leads.map((l) => ({
      id: l.id,
      title: l.title,
      customer_name: l.customerName,
      customer_email: l.customerEmail,
      organization: l.organization,
      owner: l.owner,
      status: l.status,
      started_at: l.startedAt,
      summary: l.summary,
      contracted_meetings: l.contractedMeetings,
    }));
    const { error } = await sb
      .from("project_leads")
      .upsert(leadRows, { onConflict: "id" });
    if (error) throw error;
    record("project leads", leadRows.length);

    const docRows = snap.project_leads.flatMap((l) =>
      l.docs.map((d) => ({
        id: d.id,
        lead_id: l.id,
        name: d.name,
        size: d.size,
        byte_size: d.byte_size,
        kind: d.kind,
        label: d.label ?? null,
        mime_type: d.mime_type,
        data: d.data ?? null,
        uploaded_at: d.uploadedAt,
        uploaded_by: d.uploadedBy,
      })),
    );
    const { error: dErr } = await sb
      .from("project_lead_docs")
      .upsert(docRows, { onConflict: "id" });
    if (dErr) throw dErr;
    record("lead documents", docRows.length);

    // Meetings go in as their own step so a database that hasn't had
    // migration 014 applied yet reports exactly that, rather than
    // failing the whole lead block and leaving no leads at all.
    try {
      const meetingRows = snap.project_leads.flatMap((l) =>
        l.meetings.map((m) => ({
          id: m.id,
          lead_id: l.id,
          seq: m.seq,
          title: m.title,
          scheduled_at: m.scheduledAt ?? null,
          attendance: m.attendance ?? null,
          attendance_marked_at: m.attendanceMarkedAt ?? null,
          attendance_marked_by: m.attendanceMarkedBy ?? null,
          replaces_meeting_id: m.replacesMeetingId ?? null,
          minutes: m.minutes ?? null,
          ai_summary: m.aiSummary ?? null,
          minutes_locked: m.minutesLocked,
          created_at: m.createdAt,
        })),
      );

      if (meetingRows.length === 0) {
        record("lead meetings", 0, "nothing to seed");
      } else {
        // Replacement sessions point at the meeting they stand in for, so
        // the rows that are referenced have to land first.
        const base = meetingRows.filter((r) => !r.replaces_meeting_id);
        const replacements = meetingRows.filter((r) => r.replaces_meeting_id);

        const { error: mErr } = await sb
          .from("lead_meetings")
          .upsert(base, { onConflict: "id" });
        if (mErr) throw mErr;

        if (replacements.length) {
          const { error: rErr } = await sb
            .from("lead_meetings")
            .upsert(replacements, { onConflict: "id" });
          if (rErr) throw rErr;
        }
        record("lead meetings", meetingRows.length);
      }
    } catch (err) {
      fail("lead meetings", err);
    }
  } catch (err) {
    fail("project leads", err);
  }

  /* ─── 8. Invoices ───────────────────────────────────────────────── */
  try {
    const rows = snap.invoices.map((i) => ({
      id: uuid(),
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
    }));
    const { error } = await sb
      .from("invoices")
      .upsert(rows, { onConflict: "number" });
    if (error) throw error;
    record("invoices", rows.length);
  } catch (err) {
    fail("invoices", err);
  }

  /* ─── 9. Audit log ──────────────────────────────────────────────── */
  try {
    const rows = snap.audit_log.map((e) => ({
      id: uuid(),
      at: e.at,
      actor_name: e.actor_name,
      actor_email: e.actor_email ?? null,
      actor_role: e.actor_role,
      action: e.action,
      entity_kind: e.entity_kind,
      // Point payment events at the remapped uuid so "open record" works.
      entity_id: e.entity_id
        ? (uuidBySeedPaymentId.get(e.entity_id) ?? e.entity_id)
        : null,
      summary: e.summary,
      amount_centavos:
        e.amount === undefined ? null : Math.round(e.amount * 100),
      meta: e.meta ?? null,
    }));
    if (await alreadyPopulated("audit_log")) {
      record("audit log", 0, "already populated — skipped");
    } else {
      const { error } = await sb.from("audit_log").insert(rows);
      if (error) throw error;
      record("audit log", rows.length);
    }
  } catch (err) {
    fail("audit log", err);
  }

  /* ─── 10. Notifications ─────────────────────────────────────────── */
  try {
    const rows = snap.notifications.map((n) => ({
      id: uuid(),
      user_id: n.user_id ? (uuidBySeedUserId.get(n.user_id) ?? null) : null,
      email: n.email ?? null,
      kind: n.kind,
      title: n.title,
      body: n.body ?? null,
      href: n.href ?? null,
      ref_kind: n.ref_kind ?? null,
      ref_id: null,
      read_at: n.read_at ?? null,
      created_at: n.created_at,
    }));
    if (await alreadyPopulated("notifications")) {
      record("notifications", 0, "already populated — skipped");
    } else {
      const { error } = await sb.from("notifications").insert(rows);
      if (error) throw error;
      record("notifications", rows.length);
    }
  } catch (err) {
    fail("notifications", err);
  }

  return report;
}
