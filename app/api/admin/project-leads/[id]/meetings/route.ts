import { NextResponse } from "next/server";
import { z } from "zod";
import { Meetings, ProjectLeads, Audit } from "@/lib/db/store";
import { getCurrentUser, canEditLeads } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * The meeting plan for an engagement.
 *
 * Two operations, because they're the two ways a plan changes: setting
 * how many sessions were contracted, and appending a replacement for one
 * the client missed.
 */
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("set_plan"), count: z.number().int().min(0).max(200) }),
  z.object({
    action: z.literal("add_replacement"),
    forMeetingId: z.string().min(1),
    /** Its date and time, picked on the calendar (client, 11 October 2026). */
    scheduledAt: z.string().datetime({ offset: true }).optional(),
  }),
]);

export async function POST(req: Request, ctx: { params: { id: string } }) {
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

  if (parsed.data.action === "set_plan") {
    const result = await Meetings.setPlan(ctx.params.id, parsed.data.count);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.reason },
        { status: result.reason === "not_found" ? 404 : 400 },
      );
    }

    await Audit.log({
      actor_name: user!.name ?? user!.email,
      actor_email: user!.email,
      actor_role: user!.role,
      action: "lead.meeting_plan_set",
      entity_kind: "lead",
      entity_id: ctx.params.id,
      summary:
        `Set ${lead.title} to ${result.contracted} contracted ` +
        `${result.contracted === 1 ? "session" : "sessions"}.`,
      meta: {
        lead_title: lead.title,
        contracted: String(result.contracted),
        planned: String(result.planned),
      },
    });

    // `planned` can exceed `contracted` — sessions that are already
    // booked or attended are never deleted to satisfy a smaller number.
    return NextResponse.json({
      ok: true,
      contracted: result.contracted,
      planned: result.planned,
    });
  }

  const at = parsed.data.scheduledAt;
  if (at && new Date(at).getTime() <= Date.now()) {
    return NextResponse.json(
      { ok: false, error: "past", message: "The new date has to be later than now." },
      { status: 400 },
    );
  }
  const result = await Meetings.addReplacement(
    ctx.params.id,
    parsed.data.forMeetingId,
  );
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason },
      { status: result.reason === "not_found" ? 404 : 409 },
    );
  }
  if (at) await Meetings.schedule(ctx.params.id, result.meeting.id, at);

  await Audit.log({
    actor_name: user!.name ?? user!.email,
    actor_email: user!.email,
    actor_role: user!.role,
    action: "lead.meeting_added",
    entity_kind: "lead",
    entity_id: ctx.params.id,
    summary: `Added a replacement session to ${lead.title} for a missed meeting.`,
    meta: {
      lead_title: lead.title,
      meeting_id: result.meeting.id,
      replaces: parsed.data.forMeetingId,
    },
  });

  return NextResponse.json({ ok: true, meeting: result.meeting });
}
