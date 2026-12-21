import { NextResponse } from "next/server";
import { z } from "zod";
import { Bookings, Notifications } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";
import { sessionOption } from "@/lib/pricing";
import { formatManila, manilaInstant, manilaYmd } from "@/lib/time/manila";
import { to12h } from "@/lib/schedule/preferred";
import { googleBusyOn } from "@/lib/gcal/schedule";
import { BOOKING_TOPICS, OTHER_TOPIC, notesWithTopic } from "@/lib/schedule/topics";

/**
 * Request a session. No money changes hands here — see lib/pricing.ts.
 */

const HHMM = /^\d{1,2}:\d{2}$/;

const Body = z.object({
  /** The day picked, "YYYY-MM-DD" in Manila. An ISO timestamp from an
   *  older page is still taken, and read as the Manila day it falls on. */
  date: z.string(),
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
  /** What it's about, from the form's list. "Others" needs the notes to
   *  say what. Optional so an older page still books. */
  topic: z.enum(BOOKING_TOPICS).optional(),
  /** Since 11 October 2026 the customer can pick more than one. */
  topics: z.array(z.enum(BOOKING_TOPICS)).max(BOOKING_TOPICS.length).optional(),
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

  // The day in Manila, where the slots are. Building it from the server's
  // own clock put every booking on UTC time — 8:30 AM saved as 4:30 PM.
  const raw = parsed.data.date;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? raw
    : Number.isNaN(new Date(raw).getTime())
      ? null
      : manilaYmd(raw);
  if (!day || !manilaInstant(day)) {
    return NextResponse.json({ ok: false, error: "Invalid date" }, { status: 400 });
  }

  const session = sessionOption(parsed.data.type);

  const topics = [...new Set([...(parsed.data.topics ?? []), ...(parsed.data.topic ? [parsed.data.topic] : [])])];
  // "Others" is only a topic once the customer has said what it is.
  if (topics.includes(OTHER_TOPIC) && !parsed.data.notes?.trim()) {
    return NextResponse.json(
      { ok: false, error: "Tell us what you'd like to discuss." },
      { status: 400 },
    );
  }

  // The slot the booking holds always leads the list, whatever order the
  // client sent, and a time picked twice counts once.
  const preferred_times = [
    ...new Set([parsed.data.time, ...(parsed.data.times ?? [])]),
  ].slice(0, 3);

  // Exactly three times (client, 11 October 2026: "strictly 3"; it was two
  // or three on 10 October), so the team always has three to choose from.
  // The picker says so first.
  if (preferred_times.length < 3) {
    return NextResponse.json(
      { ok: false, error: "Pick three times so the team can choose one." },
      { status: 400 },
    );
  }

  // A time that has already gone can't be asked for. The picker greys
  // those out; this holds for a page left open past them.
  const now = Date.now();
  const gone = preferred_times.find(
    (t) => (manilaInstant(day, t)?.getTime() ?? 0) <= now,
  );
  if (gone) {
    return NextResponse.json(
      {
        ok: false,
        error: `${to12h(gone)} on that day has already passed — please pick a later time.`,
      },
      { status: 400 },
    );
  }

  // The first pick holds the slot, so it has to be free on the
  // consultants' Google Calendars too (picker greys these already; this
  // catches a meeting added after the page loaded).
  const googleBusy = await googleBusyOn(day).catch(() => [] as string[]);
  if (googleBusy.includes(parsed.data.time)) {
    return NextResponse.json(
      { ok: false, error: `${to12h(parsed.data.time)} isn't available any more — please pick another.` },
      { status: 409 },
    );
  }

  const result = await Bookings.create({
    day,
    time: parsed.data.time,
    type: parsed.data.type,
    name: parsed.data.name,
    email,
    organization: parsed.data.org,
    notes: notesWithTopic(topics.join("; ") || undefined, parsed.data.notes),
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

  const when = formatManila(manilaInstant(day)!, {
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
    body: `Your ${session.label.toLowerCase()} for ${when}, ${to12h(parsed.data.time)} is pending. You'll see the answer in My profile under Bookings.`,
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
