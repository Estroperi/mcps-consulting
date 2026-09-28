import { NextResponse } from "next/server";
import { z } from "zod";
import { EventRegistrations, Notifications } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { findEvent } from "@/lib/events-live";

/**
 * Event registration needs an account, like booking an appointment and
 * commenting on a post. The seat is registered to the account's own email
 * — the one the join link is sent to — so it cannot land under a mistyped
 * address, and one person holds one seat per event.
 */

const Body = z.object({
  event_slug: z.string().min(1),
  name: z.string().min(1).max(120),
  organization: z.string().max(160).optional(),
  notes: z.string().max(1000).optional(),
});

/** Who is asking, and whether they already hold a seat, so the form can say so up front. */
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("event_slug") ?? "";
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: true, signedIn: false, registered: false },
      { headers: { "cache-control": "no-store" } },
    );
  }
  const registration = slug ? await EventRegistrations.find(slug, user.email) : null;
  return NextResponse.json(
    {
      ok: true,
      signedIn: true,
      registered: Boolean(registration),
      user: { name: user.name ?? "", email: user.email.trim().toLowerCase() },
    },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Log in to register for this event." },
      { status: 401 },
    );
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  // Seeded or posted from the console — both take registrations.
  const event = await findEvent(parsed.data.event_slug);
  if (!event) {
    return NextResponse.json({ ok: false, error: "Unknown event" }, { status: 404 });
  }
  // Started (or finished) is closed, whatever the stored status says —
  // the page stops offering it at that moment, and so does this.
  if (event.status !== "upcoming" || new Date(event.starts_at).getTime() <= Date.now()) {
    return NextResponse.json(
      { ok: false, error: "Registration is closed for this event" },
      { status: 400 },
    );
  }

  const email = user.email.trim().toLowerCase();

  // Already holding a seat: say so, and do not send a second confirmation.
  if (await EventRegistrations.find(event.slug, email)) {
    return NextResponse.json({
      ok: true,
      alreadyRegistered: true,
      message: "You're already registered for this event.",
    });
  }

  // Capacity check (best-effort — race-tolerant)
  if (event.capacity) {
    const registered = await EventRegistrations.countForEvent(event.slug);
    const baseline = event.registered ?? 0; // pre-existing display count
    if (baseline + Math.max(registered, 0) >= event.capacity) {
      return NextResponse.json(
        { ok: false, error: "This event is fully booked." },
        { status: 409 },
      );
    }
  }

  const result = await EventRegistrations.register({
    event_slug: event.slug,
    name: parsed.data.name,
    email,
    organization: parsed.data.organization,
    notes: parsed.data.notes,
    user_id: user.id,
  });

  if (result.alreadyRegistered) {
    return NextResponse.json({
      ok: true,
      alreadyRegistered: true,
      message: "You're already registered for this event.",
    });
  }

  // Queue the confirmation as an in-app notification (real email transport
  // is the next-pass upgrade — see ROADMAP.md).
  await Notifications.push({
    user_id: user.id,
    email,
    kind: "event_registered",
    title: `You're registered: ${event.title}`,
    body: `See you on ${new Date(event.starts_at).toLocaleString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" })} PHT. We'll send the join link 24h before.`,
    href: `/events/${event.slug}`,
    ref_kind: "event",
  });

  return NextResponse.json({
    ok: true,
    alreadyRegistered: false,
    message: "You're in. Confirmation sent.",
  });
}
