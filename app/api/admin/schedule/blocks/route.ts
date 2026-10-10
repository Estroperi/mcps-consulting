import { NextResponse } from "next/server";
import { z } from "zod";
import { ScheduleBlocks, Bookings } from "@/lib/db/store";
import { requireAdmin } from "@/lib/auth";
import { requestsOn, to12h } from "@/lib/schedule/preferred";
import { formatManila, manilaInstant, manilaYmd } from "@/lib/time/manila";

export const runtime = "nodejs";

/**
 * Take time off the booking calendar.
 *
 * Approving and declining are decisions about *requests*; this is a
 * decision about availability — leave, a conference, a day already
 * committed elsewhere. Blocked time disappears from the customer's
 * picker immediately and can't be booked even by a stale form.
 *
 * Time that already has a booking request on it can't be blocked. This
 * used to decline the request by itself and tell the customer, which
 * answered them before anyone had looked at it; the team asked on
 * 29 September 2026 for blocking to stop at the request instead. The
 * admin answers the request first — approve or reject — and blocks the
 * rest. Past dates can't be blocked either: there is nothing left to
 * take off.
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
  if (!manilaInstant(date)) {
    return NextResponse.json({ ok: false, error: "Pick a date" }, { status: 400 });
  }

  const now = Date.now();
  if (date < manilaYmd(now)) {
    return NextResponse.json(
      { ok: false, error: "That date has already passed." },
      { status: 400 },
    );
  }
  const gone = times.filter((t) => (manilaInstant(date, t)?.getTime() ?? 0) <= now);
  if (gone.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: `${gone.map(to12h).join(", ")} ${gone.length === 1 ? "has" : "have"} already passed today.`,
      },
      { status: 400 },
    );
  }

  const requests = requestsOn(await Bookings.listAll(), date, now);
  if (wholeDay && requests.length > 0) {
    const day = formatManila(manilaInstant(date)!, { weekday: "long", month: "long", day: "numeric" });
    const n = requests.length;
    return NextResponse.json(
      {
        ok: false,
        error: `${day} has ${n} booking request${n === 1 ? "" : "s"} on it, so the whole day can't be blocked. Answer ${n === 1 ? "it" : "them"} first, or block only the times nobody asked for.`,
      },
      { status: 409 },
    );
  }
  const clash = times.filter((t) => requests.some((r) => r.times.includes(t)));
  if (clash.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: `${clash.map(to12h).join(", ")} ${clash.length === 1 ? "has" : "have"} a booking request on ${clash.length === 1 ? "it" : "them"}. Answer the request first, then block the time.`,
      },
      { status: 409 },
    );
  }

  // What's already off this day (client, 10 October 2026): a day closed
  // whole takes nothing more until it's reopened, and a day with blocked
  // slots can't be closed whole until those slots are reopened.
  const existing = (await ScheduleBlocks.listUpcoming()).filter((b) => b.date === date);
  if (existing.some((b) => b.time === null)) {
    return NextResponse.json(
      { ok: false, error: "This whole day is already blocked. Reopen it first." },
      { status: 409 },
    );
  }
  if (wholeDay && existing.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "Some slots on this day are already blocked, so the whole day can't be. Reopen them first.",
      },
      { status: 409 },
    );
  }
  const already = new Set(existing.map((b) => b.time));
  const fresh = times.filter((t) => !already.has(t));
  if (!wholeDay && fresh.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Those times are already blocked." },
      { status: 409 },
    );
  }

  const { created } = await ScheduleBlocks.create({
    date,
    times: wholeDay ? [] : fresh,
    reason,
    created_by: staff.name ?? staff.email,
  });

  return NextResponse.json({ ok: true, created: created.length });
}
