import { NextResponse } from "next/server";
import { z } from "zod";
import { Bookings, Notifications } from "@/lib/db/store";
import { requireAdmin } from "@/lib/auth";
import {
  preferredTimesOf,
  localHHMM,
  to12h,
  hasLapsed,
  slotInstant,
} from "@/lib/schedule/preferred";
import { formatManila } from "@/lib/time/manila";
import { makeMeetForBooking, syncBookingEvent } from "@/lib/gcal/schedule";
import { splitTopic } from "@/lib/schedule/topics";

const Body = z.object({
  status: z
    .enum(["pending", "confirmed", "rejected", "cancelled", "completed"])
    .optional(),
  meeting_link: z.string().url().or(z.literal("")).optional(),
  meeting_provider: z.enum(["zoom", "meet", "other"]).optional(),
  rejection_reason: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
  /** Move the booking to this "HH:MM" on the same day — one of the
   *  customer's preferred times. Applied before any status change, so
   *  "confirm at this time" is one request. */
  time: z.string().regex(/^\d{1,2}:\d{2}$/).optional(),
  /** Approve with a Google Meet link made on a consultant's Google
   *  Calendar (migration 034) instead of a pasted one. */
  auto_meet: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  let approver;
  try {
    approver = await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Read it first: the notification has to be addressed to whoever made
  // the booking. Pushed without a user_id or email it belonged to
  // nobody, so the customer was never told the decision.
  const booking = await Bookings.byId(params.id);
  if (!booking) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const { time, auto_meet, ...patch } = parsed.data;

  // A request is answered once. Approving means sending the link — the
  // console has no separate Confirm button any more — and a rejection,
  // once sent, is final. Held here as well as in the page, so no request
  // from anywhere can flip a decision the customer has already been told.
  if (booking.status === "rejected") {
    return NextResponse.json(
      { ok: false, error: "This request was rejected — that decision is final." },
      { status: 409 },
    );
  }
  if (patch.status === "rejected" && booking.status !== "pending") {
    return NextResponse.json(
      { ok: false, error: "Only a pending request can be rejected." },
      { status: 409 },
    );
  }

  // A request whose date has gone by is nobody's to decide any more —
  // approving a meeting that can no longer happen, or rejecting one, tells
  // the customer nothing. The team asked for this on 29 September 2026;
  // the console shows such a request as expired and offers no decision.
  const now = Date.now();
  const deciding =
    patch.status === "confirmed" || patch.status === "rejected" || Boolean(time);
  if (booking.status === "pending" && deciding && hasLapsed(booking, now)) {
    return NextResponse.json(
      {
        ok: false,
        error: "This request's date has passed, so it can't be approved or rejected any more.",
      },
      { status: 409 },
    );
  }
  // Still today, but the time picked has already gone.
  const approvingAt = time ?? localHHMM(booking.scheduled_at);
  if (
    booking.status === "pending" &&
    patch.status === "confirmed" &&
    (slotInstant(booking, approvingAt)?.getTime() ?? 0) <= now
  ) {
    return NextResponse.json(
      { ok: false, error: `${to12h(approvingAt)} has already passed — pick a later time.` },
      { status: 409 },
    );
  }
  if (patch.status === "confirmed" && booking.status === "pending" && !patch.meeting_link && !auto_meet) {
    return NextResponse.json(
      { ok: false, error: "Add the meeting link — sending it is what approves the request." },
      { status: 400 },
    );
  }
  if (patch.status === "rejected" && !patch.rejection_reason?.trim()) {
    return NextResponse.json(
      { ok: false, error: "Give the customer a reason for the rejection." },
      { status: 400 },
    );
  }

  // Picking one of the customer's other preferred times. The time has to
  // be one they actually offered — the console only shows those, but the
  // endpoint shouldn't take anyone's word for it — and it has to still be
  // free, since the fallbacks were never held.
  // Google Meet: made before the time moves, on the final time, so a
  // failure leaves the request exactly as it was.
  let madeMeetFor: string | null = null;
  if (auto_meet && patch.status === "confirmed" && booking.status === "pending" && !patch.meeting_link) {
    const start = slotInstant(booking, approvingAt);
    if (!start) {
      return NextResponse.json({ ok: false, error: "Invalid time" }, { status: 400 });
    }
    const { topic } = splitTopic(booking.notes);
    const made = await makeMeetForBooking({
      bookingId: params.id,
      approverId: approver.id,
      start,
      minutes: booking.duration_minutes || 60,
      customerName: booking.name,
      customerEmail: booking.email,
      topic: topic || "Session",
    });
    if ("error" in made) {
      return NextResponse.json({ ok: false, error: made.error }, { status: 409 });
    }
    patch.meeting_link = made.link;
    patch.meeting_provider = "meet";
    madeMeetFor = params.id;
  }

  let scheduledAt = booking.scheduled_at;
  const moved = Boolean(time) && localHHMM(booking.scheduled_at) !== time;
  if (time) {
    if (!preferredTimesOf(booking).includes(time)) {
      return NextResponse.json(
        { ok: false, error: "That isn't one of the customer's preferred times." },
        { status: 400 },
      );
    }
    const r = await Bookings.reschedule(params.id, time);
    if (!r.ok) {
      const error =
        r.reason === "conflict"
          ? `${to12h(time)} has been taken by another booking since — pick another.`
          : r.reason === "blocked"
            ? `${to12h(time)} is blocked off on the calendar.`
            : r.reason === "not_found"
              ? "Not found"
              : "Invalid time";
      const status = r.reason === "not_found" ? 404 : r.reason === "invalid" ? 400 : 409;
      if (madeMeetFor) await syncBookingEvent(madeMeetFor, { cancel: true });
      return NextResponse.json({ ok: false, error }, { status });
    }
    scheduledAt = r.scheduled_at;
  }

  if (Object.keys(patch).length > 0) {
    const result = await Bookings.update(params.id, patch);
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
    }
  }

  // Keep an approved session's Google Calendar event in step.
  if (patch.status === "cancelled") {
    await syncBookingEvent(params.id, { cancel: true });
  } else if (moved && booking.status === "confirmed") {
    await syncBookingEvent(params.id, {
      start: new Date(scheduledAt),
      minutes: booking.duration_minutes || 60,
    });
  }

  const recipient = {
    user_id: booking.user_id ?? null,
    email: booking.email,
  };
  // Manila's clock: on the server's own, 8:30 AM went out as 12:30 AM.
  const when = formatManila(
    scheduledAt,
    { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" },
    "en-PH",
  );

  // Fire a notification when status changes meaningfully
  if (parsed.data.status === "confirmed") {
    await Notifications.push({
      ...recipient,
      kind: "booking_confirmed",
      title: "Your appointment is approved",
      body: parsed.data.meeting_link
        ? `${when} is locked in. Meeting link is ready: ${parsed.data.meeting_link}`
        : `${when} is locked in. We'll send the meeting link 24h before the session.`,
      ref_kind: "booking",
      ref_id: params.id,
      href: "/dashboard/appointments",
    });
  } else if (parsed.data.status === "rejected") {
    await Notifications.push({
      ...recipient,
      kind: "booking_rejected",
      title: "Your appointment request was declined",
      body:
        parsed.data.rejection_reason ??
        "We weren't able to accommodate this request. Please pick another time.",
      ref_kind: "booking",
      ref_id: params.id,
      // Straight back to the calendar with this request's details filled
      // in — only a new date and times are left to pick.
      href: `/schedule?rebook=${params.id}`,
    });
  } else if (parsed.data.status === "cancelled") {
    await Notifications.push({
      ...recipient,
      kind: "booking_rescheduled",
      title: "Your appointment was cancelled",
      body: `${when} is no longer scheduled. Book another time whenever you're ready.`,
      ref_kind: "booking",
      ref_id: params.id,
      href: "/schedule",
    });
  } else if (moved && booking.status === "confirmed") {
    // An already-confirmed session moved to another of the customer's
    // times. They agreed to that time, but they still need telling which
    // one it is now.
    await Notifications.push({
      ...recipient,
      kind: "booking_rescheduled",
      title: "Your appointment time changed",
      body: `Your session is now ${when} — one of the times you offered.`,
      ref_kind: "booking",
      ref_id: params.id,
      href: "/dashboard/appointments",
    });
  } else if (parsed.data.meeting_link) {
    await Notifications.push({
      ...recipient,
      kind: "session_link_ready",
      title: "Your meeting link is ready",
      body: parsed.data.meeting_link,
      ref_kind: "booking",
      ref_id: params.id,
      href: "/dashboard/appointments",
    });
  }

  return NextResponse.json({ ok: true });
}
