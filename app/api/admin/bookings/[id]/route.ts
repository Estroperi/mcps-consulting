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

  const result = await Bookings.update(params.id, parsed.data);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  // Fire a notification when status changes meaningfully
  if (parsed.data.status === "confirmed") {
    await Notifications.push({
      kind: "booking_confirmed",
      title: "Your booking is confirmed",
      body: parsed.data.meeting_link
        ? `Meeting link is ready. Join at: ${parsed.data.meeting_link}`
        : "We'll send the meeting link 24h before the session.",
      ref_kind: "booking",
      ref_id: params.id,
      href: "/dashboard",
    });
  } else if (parsed.data.status === "rejected") {
    await Notifications.push({
      kind: "booking_rejected",
      title: "Your booking request was declined",
      body:
        parsed.data.rejection_reason ??
        "We weren't able to accommodate this request. Please pick another time.",
      ref_kind: "booking",
      ref_id: params.id,
      href: "/schedule",
    });
  } else if (parsed.data.meeting_link) {
    await Notifications.push({
      kind: "session_link_ready",
      title: "Your meeting link is ready",
      body: parsed.data.meeting_link,
      ref_kind: "booking",
      ref_id: params.id,
      href: "/dashboard",
    });
  }

  return NextResponse.json({ ok: true });
}
