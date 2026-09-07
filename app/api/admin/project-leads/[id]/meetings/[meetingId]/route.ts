import { NextResponse } from "next/server";
import { z } from "zod";
import { Meetings, ProjectLeads, Audit } from "@/lib/db/store";
import { getCurrentUser, canManageLeads } from "@/lib/auth";
import { meetingLabel } from "@/lib/meetings";

export const runtime = "nodejs";

/**
 * One session: put a date on it, or record whether the client came.
 *
 * Attendance is deliberately not part of a general-purpose update. It is
 * written once and never revised, so it gets its own action rather than
 * riding along in a patch that also moves dates.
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
  }),
]);

const CONFLICT: Record<string, string> = {
  already_marked: "Attendance was already recorded and can't be changed.",
  not_scheduled: "Give this session a date before marking attendance.",
};

export async function PATCH(
  req: Request,
  ctx: { params: { id: string; meetingId: string } },
) {
  const user = await getCurrentUser();
  if (!canManageLeads(user)) {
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

  const result = await Meetings.markAttendance(
    ctx.params.id,
    ctx.params.meetingId,
    parsed.data.attendance,
    user!.name ?? user!.email,
  );
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason, message: CONFLICT[result.reason] },
      { status: result.reason === "not_found" ? 404 : 409 },
    );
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
      `${parsed.data.attendance === "present" ? "present" : "a no-show"}.`,
    meta: {
      lead_title: lead.title,
      meeting_id: meeting.id,
      attendance: parsed.data.attendance,
    },
  });

  return NextResponse.json({ ok: true, meeting: result.meeting });
}
