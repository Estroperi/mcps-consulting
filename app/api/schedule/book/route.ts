import { NextResponse } from "next/server";
import { z } from "zod";
import { Bookings, Notifications } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { sessionOption } from "@/lib/pricing";

/**
 * Request a session. No money changes hands here — see lib/pricing.ts.
 */

const HHMM = /^\d{1,2}:\d{2}$/;

const Body = z.object({
  date: z.string(),                                  // ISO date (any time within target day)
  time: z.string().regex(HHMM),                      // "HH:MM" — the slot the request holds
  /** Every pick, in order; the first must be `time`. */
  times: z.array(z.string().regex(HHMM)).min(1).max(3).optional(),
  // The customer no longer chooses a session type — the booking form
  // stopped asking. Every request comes in as a discovery call, and the
  // admin scopes it from there. Still accepted so older clients work.
  type: z
    .enum(["discovery", "coaching", "consult", "speaking"])
    .default("discovery"),
  name: z.string().min(1).max(120),
  email: z.string().email(),
  org: z.string().max(160).optional(),
  notes: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  // Booking needs an account. A guest request had nowhere to be tracked —
  // no dashboard to watch it move from pending to confirmed — and the
  // client asked for the calendar to stay public but the booking itself
  // to sit behind a login. The picker says so before anyone fills it in;
  // this is the check that holds whatever the page shows.
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Please log in to book an appointment." },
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

  // Tied to the account, and addressed to the account's email rather than
  // whatever was typed — a mistyped address used to mean the confirmation
  // went nowhere and the booking never showed on the customer's own
  // dashboard.
  const user_id = user.id;
  const email = user.email;

  const date = new Date(parsed.data.date);
  if (Number.isNaN(date.getTime())) {
    return NextResponse.json({ ok: false, error: "Invalid date" }, { status: 400 });
  }

  const session = sessionOption(parsed.data.type);

  // The slot the booking holds always leads the list, whatever order the
  // client sent, and a time picked twice counts once.
  const preferred_times = [
    ...new Set([parsed.data.time, ...(parsed.data.times ?? [])]),
  ].slice(0, 3);

  const result = await Bookings.create({
    date,
    time: parsed.data.time,
    type: parsed.data.type,
    name: parsed.data.name,
    email,
    organization: parsed.data.org,
    notes: parsed.data.notes,
    user_id,
    preferred_times,
  });

  if (!result.ok) {
    if (result.reason === "conflict") {
      return NextResponse.json(
        { ok: false, error: "That slot was just taken — please pick another." },
        { status: 409 },
      );
    }
    if (result.reason === "blocked") {
      return NextResponse.json(
        {
          ok: false,
          error: "That time isn't available any more — please pick another.",
        },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: false, error: "Invalid time" }, { status: 400 });
  }

  const when = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  // The request itself. A booking isn't confirmed on submission — it
  // waits for approval — so the customer gets told what state it's in
  // and where to watch it change.
  await Notifications.push({
    user_id,
    email,
    kind: "booking_requested",
    title: "Appointment request received",
    body: `Your ${session.label.toLowerCase()} for ${when}, ${parsed.data.time} is pending confirmation. We'll email you the moment it's approved.`,
    ref_kind: "booking",
    ref_id: result.id,
    href: "/dashboard/appointments",
  });

  // Booking used to silently add the email to the newsletter list. That
  // was the one signup path a person couldn't see or decline, so it went
  // with the public subscribe form rather than outliving it.

  return NextResponse.json({
    ok: true,
    id: result.id,
    status: "pending",
    tracked: true,
  });
}
