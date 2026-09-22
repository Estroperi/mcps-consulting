import { NextResponse } from "next/server";
import { z } from "zod";
import { EventRegistrations, Notifications } from "@/lib/db/store";
import { getServerSupabase } from "@/lib/supabase/server";
import { getEvent } from "@/data/events";

const Body = z.object({
  event_slug: z.string().min(1),
  name: z.string().min(1).max(120),
  email: z.string().email(),
  organization: z.string().max(160).optional(),
  notes: z.string().max(1000).optional(),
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

  const event = getEvent(parsed.data.event_slug);
  if (!event) {
    return NextResponse.json(
      { ok: false, error: "Unknown event" },
      { status: 404 },
    );
  }
  // Started (or finished) is closed, whatever the stored status says —
  // the page stops offering it at that moment, and so does this.
  if (event.status !== "upcoming" || new Date(event.starts_at).getTime() <= Date.now()) {
    return NextResponse.json(
      { ok: false, error: "Registration is closed for this event" },
      { status: 400 },
    );
  }

  // Capacity check (best-effort — race-tolerant)
  if (event.capacity) {
    const registered = await EventRegistrations.countForEvent(event.slug);
    const baseline = event.registered ?? 0; // pre-existing display count
    const live = Math.max(registered, 0);
    if (baseline + live >= event.capacity) {
      return NextResponse.json(
        { ok: false, error: "This event is fully booked." },
        { status: 409 },
      );
    }
  }

  // Tie to the signed-in user when possible.
  let user_id: string | null = null;
  const sb = getServerSupabase();
  if (sb) {
    const { data } = await sb.auth.getUser();
    user_id = data.user?.id ?? null;
  }

  const result = await EventRegistrations.register({
    event_slug: parsed.data.event_slug,
    name: parsed.data.name,
    email: parsed.data.email.trim().toLowerCase(),
    organization: parsed.data.organization,
    notes: parsed.data.notes,
    user_id,
  });

  // Queue the confirmation as an in-app notification (real email transport
  // is the next-pass upgrade — see ROADMAP.md).
  await Notifications.push({
    user_id,
    email: parsed.data.email.trim().toLowerCase(),
    kind: "event_registered",
    title: `You're registered: ${event.title}`,
    body: `See you on ${new Date(event.starts_at).toLocaleString("en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} PHT. We'll send the join link 24h before.`,
    href: `/events/${event.slug}`,
    ref_kind: "event",
  });

  return NextResponse.json({
    ok: true,
    alreadyRegistered: result.alreadyRegistered,
    message: result.alreadyRegistered
      ? "You were already registered. We've resent the confirmation."
      : "You're in. Confirmation sent.",
  });
}
