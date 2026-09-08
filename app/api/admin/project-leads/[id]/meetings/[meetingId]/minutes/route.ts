import { NextResponse } from "next/server";
import { z } from "zod";
import {
  saveMeetingWriteUp,
  ProjectLeads,
  Audit,
  isAiEnabled,
  hasAiKey,
  Settings,
} from "@/lib/db/store";
import { getCurrentUser, canManageLeads } from "@/lib/auth";
import { meetingLabel } from "@/lib/meetings";
import { summariseMinutes } from "@/lib/clairea/minutes";

export const runtime = "nodejs";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), minutes: z.string().max(20_000) }),
  // Generating a summary saves the notes first — the model has to read
  // what's on screen, not what was last persisted.
  z.object({ action: z.literal("summarise"), minutes: z.string().max(20_000) }),
  z.object({ action: z.literal("share") }),
]);

const REASON: Record<string, string> = {
  not_scheduled: "This session has no date yet.",
  not_marked: "Mark attendance before writing this up.",
  locked: "The minutes were shared and can no longer be edited.",
};

export async function POST(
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
  const meeting = lead?.meetings.find((m) => m.id === ctx.params.meetingId);
  if (!lead || !meeting) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  if (parsed.data.action === "summarise") {
    // Two independent gates, same as everywhere else: an admin has to
    // have switched the layer on, and a key has to exist.
    if (!(await isAiEnabled())) {
      const settings = await Settings.get();
      return NextResponse.json(
        {
          ok: false,
          error: "ai_off",
          message: !hasAiKey()
            ? "No API key is configured, so the summarizer can't run."
            : settings.ai_enabled
              ? "The AI layer is unavailable right now."
              : "The AI layer is switched off. Turn it on from the admin dashboard.",
        },
        { status: 409 },
      );
    }

    // Persist the notes first so a failed summary never loses typing.
    const saved = await saveMeetingWriteUp(ctx.params.id, ctx.params.meetingId, {
      minutes: parsed.data.minutes,
    });
    if (!saved.ok) {
      return NextResponse.json(
        { ok: false, error: saved.reason, message: REASON[saved.reason] },
        { status: 409 },
      );
    }

    const summary = await summariseMinutes({
      minutes: parsed.data.minutes,
      meetingTitle: meetingLabel(meeting),
      engagement: lead.title,
      customer: lead.customerName,
    });
    if (!summary.ok) {
      return NextResponse.json(
        { ok: false, error: "summary_failed", message: summary.message },
        { status: 502 },
      );
    }

    const stored = await saveMeetingWriteUp(ctx.params.id, ctx.params.meetingId, {
      aiSummary: summary.text,
    });
    if (!stored.ok) {
      return NextResponse.json({ ok: false, error: stored.reason }, { status: 409 });
    }
    return NextResponse.json({ ok: true, aiSummary: summary.text });
  }

  if (parsed.data.action === "save") {
    const result = await saveMeetingWriteUp(ctx.params.id, ctx.params.meetingId, {
      minutes: parsed.data.minutes,
    });
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.reason, message: REASON[result.reason] },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true });
  }

  // Sharing is the point of no return for the text.
  const result = await saveMeetingWriteUp(ctx.params.id, ctx.params.meetingId, {
    lock: true,
  });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.reason, message: REASON[result.reason] },
      { status: 409 },
    );
  }

  await Audit.log({
    actor_name: user!.name ?? user!.email,
    actor_email: user!.email,
    actor_role: user!.role,
    action: "lead.minutes_shared",
    entity_kind: "lead",
    entity_id: ctx.params.id,
    summary: `Shared the write-up for ${meetingLabel(meeting)} on ${lead.title}.`,
    meta: { lead_title: lead.title, meeting_id: meeting.id },
  });

  return NextResponse.json({ ok: true, locked: true });
}
