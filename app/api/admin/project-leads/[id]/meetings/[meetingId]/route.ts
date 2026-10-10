import { NextResponse } from "next/server";
import { z } from "zod";
import { Meetings, ProjectLeads, ProjectAccess, Audit } from "@/lib/db/store";
import { getCurrentUser, canEditLeads } from "@/lib/auth";
import { ATTENDANCE_LABEL, meetingLabel } from "@/lib/meetings";

export const runtime = "nodejs";

/**
 * One session: put a date on it, record whether it pushed through, or
 * issue its code.
 *
 * Attendance is deliberately not part of a general-purpose update. It is
 * written once and never revised, so it gets its own action rather than
 * riding along in a patch that also moves dates.
 *
 *   Held                the session gets a code (client, 10 October 2026)
 *                       that its attendees type to open the course used
 *                       that day — the course picked here, or all of the
 *                       project's connected courses.
 *   Didn't push through the rescheduled session is created here, on its
 *                       new date or unscheduled; why it didn't push
 *                       through is written in its no-show report.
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
    /** Older pages sent the reason here; it now lives in the no-show report. */
    reason: z.string().trim().min(2).max(300).optional(),
    /** When the replacement is; null or absent leaves it to be set later. */
    rescheduleAt: z.string().datetime({ offset: true }).nullable().optional(),
    /** Held: the connected course the code opens; absent or null — all. */
    courseId: z.string().min(1).nullable().optional(),
  }),
  z.object({
    action: z.literal("code"),
    courseId: z.string().min(1).nullable(),
  }),
]);

const CONFLICT: Record<string, string> = {
  already_marked: "Attendance was already recorded and can't be changed.",
  not_scheduled: "Give this session a date before marking attendance.",
  not_held: "Only a session that was held has a code.",
  needs_migration:
    "This needs the latest migrations (029 and 030) — run them in the Supabase SQL editor, then try again.",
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

  const status = (reason: string) =>
    reason === "not_found" ? 404 : reason === "needs_migration" ? 503 : 409;

  if (parsed.data.action === "schedule") {
    const result = await Meetings.schedule(
      ctx.params.id,
      ctx.params.meetingId,
      parsed.data.scheduledAt,
    );
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.reason, message: CONFLICT[result.reason] },
        { status: status(result.reason) },
      );
    }
    return NextResponse.json({ ok: true });
  }

  // The code's course has to be one this project shares.
  const courseId = parsed.data.courseId ?? null;
  if (courseId) {
    const links = await ProjectAccess.links().catch(() => []);
    if (!links.some((l) => l.lead_id === lead.id && l.course_id === courseId)) {
      return NextResponse.json(
        { ok: false, error: "course", message: "That course isn't connected to this project." },
        { status: 400 },
      );
    }
  }

  if (parsed.data.action === "code") {
    const result = await Meetings.issueCode(ctx.params.id, ctx.params.meetingId, courseId);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.reason, message: CONFLICT[result.reason] },
        { status: status(result.reason) },
      );
    }
    return NextResponse.json({ ok: true, code: result.code });
  }

  const { attendance, reason, rescheduleAt } = parsed.data;
  // A session that didn't push through is rescheduled as it's marked —
  // "set the date later" went with the client's list of 11 October 2026.
  if (attendance === "no_show" && !rescheduleAt) {
    return NextResponse.json(
      { ok: false, error: "reschedule", message: "Pick the new date and time for the session." },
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
    courseId,
  );
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason, message: CONFLICT[result.reason] },
      { status: status(result.reason) },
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
      `${ATTENDANCE_LABEL[attendance].toLowerCase()}.`,
    meta: {
      lead_title: lead.title,
      meeting_id: meeting.id,
      attendance,
      ...(attendance === "no_show" ? { rescheduled_to: rescheduled ?? "set later" } : {}),
      ...(result.codeIssued ? { code_course: courseId ?? "all connected courses" } : {}),
    },
  });

  return NextResponse.json({
    ok: true,
    meeting: result.meeting,
    rescheduled,
    code: result.codeIssued ? result.meeting.accessCode : null,
  });
}
