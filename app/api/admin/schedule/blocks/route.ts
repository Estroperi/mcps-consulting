import { NextResponse } from "next/server";
import { z } from "zod";
import { ScheduleBlocks, Bookings, Notifications } from "@/lib/db/store";
import { requireAdmin } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * Take time off the booking calendar.
 *
 * Approving and declining are decisions about *requests*; this is a
 * decision about availability — leave, a conference, a day already
 * committed elsewhere. Blocked time disappears from the customer's
 * picker immediately and can't be booked even by a stale form.
 *
 * Anyone already holding a request in blocked time is declined here
 * rather than left in limbo, and told why. Silently blocking around a
 * live request is how someone shows up to a meeting nobody is at.
 */

const Body = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  /** Empty closes the whole day. */
  times: z.array(z.string().regex(/^\d{1,2}:\d{2}$/)).max(24).default([]),
  reason: z.string().max(300).optional(),
});

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const blocks = await ScheduleBlocks.listUpcoming();
  return NextResponse.json({ ok: true, blocks });
}

export async function POST(req: Request) {
  let staff;
  try {
    staff = await requireAdmin();
  } catch (err) {
    const unauthenticated = (err as Error).message === "UNAUTHENTICATED";
    return NextResponse.json(
      { ok: false, error: unauthenticated ? "Sign in required" : "Forbidden" },
      { status: unauthenticated ? 401 : 403 },
    );
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const { date, times, reason } = parsed.data;
  const wholeDay = times.length === 0;

  const { created } = await ScheduleBlocks.create({
    date,
    times,
    reason,
    created_by: staff.name ?? staff.email,
  });

  // Clear out anything already sitting in the time being closed.
  const all = await Bookings.listAll();
  const affected = all.filter((b) => {
    if (b.status !== "pending" && b.status !== "confirmed") return false;
    const at = new Date(b.scheduled_at);
    const day = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
    if (day !== date) return false;
    if (wholeDay) return true;
    const hhmm = `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
    return times.includes(hhmm);
  });

  for (const b of affected) {
    await Bookings.update(b.id, {
      status: "rejected",
      rejection_reason:
        reason?.trim() ||
        "That time is no longer available. Please pick another slot.",
    });
    await Notifications.push({
      user_id: b.user_id ?? null,
      email: b.email,
      kind: "booking_rejected",
      title: "Your appointment slot is no longer available",
      body:
        (reason?.trim() ? `${reason.trim()} ` : "") +
        "Please pick another time — we've kept the rest of the calendar open.",
      ref_kind: "booking",
      ref_id: b.id,
      href: "/schedule",
    });
  }

  return NextResponse.json({
    ok: true,
    created: created.length,
    /** Requests that had to be declined because they sat in blocked time. */
    declined: affected.length,
  });
}
