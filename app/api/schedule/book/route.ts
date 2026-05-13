import { NextResponse } from "next/server";
import { z } from "zod";
import { Bookings, Subscribers } from "@/lib/db/store";
import { getServerSupabase } from "@/lib/supabase/server";

const Body = z.object({
  date: z.string(),                                  // ISO date (any time within target day)
  time: z.string().regex(/^\d{1,2}:\d{2}$/),         // "HH:MM"
  type: z.enum(["discovery", "coaching", "consult", "speaking"]),
  name: z.string().min(1).max(120),
  email: z.string().email(),
  org: z.string().max(160).optional(),
  notes: z.string().max(2000).optional(),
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

  // Booking a session auto-subscribes the email to MCPS site-wide
  // updates (new posts, events, courses). Best-effort — booking still
  // succeeds even if the subscribe side-effect fails.
  try {
    await Subscribers.add(parsed.data.email, "booking");
  } catch {
    /* ignore */
  }

  return NextResponse.json({ ok: true, id: result.id });
}
