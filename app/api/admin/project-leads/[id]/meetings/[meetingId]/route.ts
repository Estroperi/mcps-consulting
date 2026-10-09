import { NextResponse } from "next/server";
import { z } from "zod";
import { Meetings, ProjectLeads, Audit } from "@/lib/db/store";
import { getCurrentUser, canEditLeads } from "@/lib/auth";
import { ATTENDANCE_LABEL, meetingLabel } from "@/lib/meetings";

export const runtime = "nodejs";

/**
 * One session: put a date on it, or record whether it pushed through.
 *
 * Attendance is deliberately not part of a general-purpose update. It is
 * written once and never revised, so it gets its own action rather than
 * riding along in a patch that also moves dates.
 *
 * A session that didn't push through comes with why, from the tracker's
 * list, and where it goes instead (client, 9 October 2026): the
 * replacement session is created here, already on its new date — or
 * unscheduled, when the admin will set the date later.
 */
const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("schedule"),
    // Null clears the booking — a session can go back to unscheduled
    // while it's still in the future.
    scheduledAt: z.string().datetime({ offset: true }).nullable(),
  }),
  z.object({
    action: z.literal("attendance"),
    attendance: z.enum(["present", "no_show"]),
    /** Why it didn't push through. Required with no_show. */
    reason: z.string().trim().min(2).max(300).optional(),
    /** When the replacement is; null or absent leaves it to be set later. */
    rescheduleAt: z.string().datetime({ offset: true }).nullable().optional(),
  }),
]);

const CONFLICT: Record<string, string> = {
  already_marked: "Attendance was already recorded and can't be changed.",
  not_scheduled: "Give this session a date before marking attendance.",
  needs_migration:
    "Saving a reason needs migration 029 — run it in the Supabase SQL editor, then save again.",
};

export async function PATCH(
  req: Request,
  ctx: { params: { id: string; meetingId: string } },
) {
  const user = await getCurrentUser();
  if (!canEditLeads(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const lead = await ProjectLeads.byId(ctx.params.id);
  if (!lead) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }
  const meeting = lead.meetings.find((m) => m.id === ctx.params.meetingId);
  if (!meeting) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  if (parsed.data.action === "schedule") {
    const result = await Meetings.schedule(
      ctx.params.id,
      ctx.params.meetingId,
      parsed.data.scheduledAt,
    );
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.reason, message: CONFLICT[result.reason] },
        { status: result.reason === "not_found" ? 404 : 409 },
      );
    }
    return NextResponse.json({ ok: true });
  }

  const { attendance, reason, rescheduleAt } = parsed.data;
  if (attendance === "no_show" && !reason) {
    return NextResponse.json(
      { ok: false, error: "reason", message: "Pick why the session didn't push through." },
      { status: 400 },
    );
  }
  if (attendance === "no_show" && rescheduleAt && new Date(rescheduleAt).getTime() <= Date.now()) {
    return NextResponse.json(
      { ok: false, error: "past", message: "The new date has to be later than now." },
      { status: 400 },
    );
  }

  const result = await Meetings.markAttendance(
    ctx.params.id,
    ctx.params.meetingId,
    attendance,
    user!.name ?? user!.email,
    reason,
  );
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason, message: CONFLICT[result.reason] },
      {
        status:
          result.reason === "not_found" ? 404 : result.reason === "needs_migration" ? 503 : 409,
      },
    );
  }

  // Didn't push through: the session it's owed is made now, on its new
  // date when one was picked. A failure here leaves the old "Add
  // replacement" prompt on the tracker, so nothing is lost.
  let rescheduled: string | null = null;
  if (attendance === "no_show") {
    const replacement = await Meetings.addReplacement(ctx.params.id, ctx.params.meetingId);
    if (replacement.ok && rescheduleAt) {
      const moved = await Meetings.schedule(ctx.params.id, replacement.meeting.id, rescheduleAt);
      if (moved.ok) rescheduled = rescheduleAt;
    }
  }

  // Logged because attendance decides both the progress figure the
  // customer sees and whether they're owed a replacement session. Who
  // recorded it, and when, has to be answerable afterwards.
  await Audit.log({
    actor_name: user!.name ?? user!.email,
    actor_email: user!.email,
    actor_role: user!.role,
    action: "lead.attendance_marked",
    entity_kind: "lead",
    entity_id: ctx.params.id,
    summary:
      `Marked ${meetingLabel(meeting)} on ${lead.title} as ` +
      `${ATTENDANCE_LABEL[attendance].toLowerCase()}` +
      (attendance === "no_show" ? ` (${reason})` : "") +
      ".",
    meta: {
      lead_title: lead.title,
      meeting_id: meeting.id,
      attendance,
      ...(attendance === "no_show"
        ? { reason: reason ?? "", rescheduled_to: rescheduled ?? "set later" }
        : {}),
    },
  });

  return NextResponse.json({ ok: true, meeting: result.meeting, rescheduled });
}
