import { NextResponse } from "next/server";
import { z } from "zod";
import { Bookings, Notifications } from "@/lib/db/store";
import { requireAdmin } from "@/lib/auth";

const Body = z.object({
  status: z
    .enum(["pending", "confirmed", "rejected", "cancelled", "completed"])
    .optional(),
  meeting_link: z.string().url().or(z.literal("")).optional(),
  meeting_provider: z.enum(["zoom", "meet", "other"]).optional(),
  rejection_reason: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
});

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    await requireAdmin();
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

  const result = await Bookings.update(params.id, parsed.data);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const recipient = {
    user_id: booking.user_id ?? null,
    email: booking.email,
  };
  const when = new Date(booking.scheduled_at).toLocaleString("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  // Fire a notification when status changes meaningfully
  if (parsed.data.status === "confirmed") {
    await Notifications.push({
      ...recipient,
      kind: "booking_confirmed",
      title: "Your appointment is confirmed",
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
      href: "/schedule",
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
