import { NextResponse } from "next/server";
import { z } from "zod";
import { Bookings, Subscribers, Payments, Notifications } from "@/lib/db/store";
import { getServerSupabase } from "@/lib/supabase/server";
import { sessionOption } from "@/lib/pricing";

const PaymentInput = z.object({
  method: z.enum(["gcash", "maya"]),
  reference: z
    .string()
    .trim()
    .min(6, "Enter the reference number from your receipt")
    .max(40)
    .regex(/^[A-Za-z0-9-]+$/, "Reference can only contain letters and numbers"),
});

const Body = z.object({
  date: z.string(),                                  // ISO date (any time within target day)
  time: z.string().regex(/^\d{1,2}:\d{2}$/),         // "HH:MM"
  type: z.enum(["discovery", "coaching", "consult", "speaking"]),
  name: z.string().min(1).max(120),
  email: z.string().email(),
  org: z.string().max(160).optional(),
  notes: z.string().max(2000).optional(),
  payment: PaymentInput.optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Tie booking to the signed-in user when possible.
  let user_id: string | null = null;
  const sb = getServerSupabase();
  if (sb) {
    const { data } = await sb.auth.getUser();
    user_id = data.user?.id ?? null;
  }

  const date = new Date(parsed.data.date);
  if (Number.isNaN(date.getTime())) {
    return NextResponse.json({ ok: false, error: "Invalid date" }, { status: 400 });
  }

  // Price is decided here from the session catalog — never by the client.
  const session = sessionOption(parsed.data.type);
  if (session.price > 0 && !parsed.data.payment) {
    return NextResponse.json(
      { ok: false, error: "Payment details required for this session type" },
      { status: 400 },
    );
  }

  const result = await Bookings.create({
    date,
    time: parsed.data.time,
    type: parsed.data.type,
    name: parsed.data.name,
    email: parsed.data.email,
    organization: parsed.data.org,
    notes: parsed.data.notes,
    user_id,
  });

  if (!result.ok) {
    if (result.reason === "conflict") {
      return NextResponse.json(
        { ok: false, error: "That slot was just taken — please pick another." },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: false, error: "Invalid time" }, { status: 400 });
  }

  // Paid sessions: record the GCash/Maya payment against the booking.
  // It auto-verifies on submission, so the seat is confirmed straight
  // away; finance reviews the ledger afterwards.
  let paymentStatus: string | null = null;
  if (session.price > 0 && parsed.data.payment) {
    const when = date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const { payment } = await Payments.create({
      user_id,
      booking_id: result.id,
      amount: session.price,
      method: parsed.data.payment.method,
      reference: parsed.data.payment.reference,
      description: `${session.label} — ${when}, ${parsed.data.time}`,
      payer_name: parsed.data.name,
      payer_email: parsed.data.email,
    });
    paymentStatus = payment.status;

    await Notifications.push({
      user_id,
      email: parsed.data.email,
      kind: "payment_received",
      title: `Payment confirmed — ${session.label}`,
      body: `Your ${parsed.data.payment.method === "maya" ? "Maya" : "GCash"} payment of ₱${session.price.toLocaleString()} (ref ${payment.reference}) is confirmed for ${when}, ${parsed.data.time}.`,
      ref_kind: "payment",
      ref_id: payment.id,
      href: "/dashboard",
    });
  }

  // Booking a session auto-subscribes the email to MCPS site-wide
  // updates (new posts, events, courses). Best-effort — booking still
  // succeeds even if the subscribe side-effect fails.
  try {
    await Subscribers.add(parsed.data.email, "booking");
  } catch {
    /* ignore */
  }

  return NextResponse.json({ ok: true, id: result.id, paymentStatus });
}
