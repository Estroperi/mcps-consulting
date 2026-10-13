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
import { getCurrentUser, canEditLeads } from "@/lib/auth";
import { computeProgress, meetingLabel, reasonsText, NO_SHOW_REASONS } from "@/lib/meetings";
import {
  noShowReportTemplate,
  summariseMinutes,
  writeNoShowReport,
  type SessionFacts,
} from "@/lib/clairea/minutes";
import type { Meeting, ProjectLead } from "@/lib/db/store";

export const runtime = "nodejs";

const Reasons = z.object({
  reasons: z.array(z.enum(NO_SHOW_REASONS)).max(NO_SHOW_REASONS.length),
  other: z.string().max(300).default(""),
});

const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save"),
    minutes: z.string().max(20_000),
    /** A no-show report's ticked reasons, saved with it. */
    noShow: Reasons.optional(),
  }),
  // A no-show report written from the ticked reasons and notes — by Claude
  // when the AI layer is on, from the formal template when it isn't.
  z.object({
    action: z.literal("report"),
    notes: z.string().max(5_000).default(""),
    noShow: Reasons,
  }),
  // Generating a summary saves the notes first — the model has to read
  // what's on screen, not what was last persisted.
  z.object({ action: z.literal("summarise"), minutes: z.string().max(20_000) }),
  z.object({ action: z.literal("share") }),
]);

const REASON: Record<string, string> = {
  not_scheduled: "This session has no date yet.",
  not_marked: "Mark attendance before writing this up.",
  locked: "The minutes were shared and can no longer be edited.",
  needs_migration: "Saving the reasons needs migration 029 — run it in the Supabase SQL editor.",
};

const manila = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });

/** What every write-up opens with, so nobody retypes it. */
function factsOf(lead: ProjectLead, meeting: Meeting): SessionFacts {
  return {
    engagement: lead.title,
    customer: lead.customerName,
    organization: lead.organization,
    meetingTitle: meetingLabel(meeting),
    when: meeting.scheduledAt ? manila(meeting.scheduledAt) : null,
  };
}

export async function POST(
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
              : "The AI layer is switched off. Turn it on from the consultant dashboard.",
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
      ...factsOf(lead, meeting),
      minutes: parsed.data.minutes,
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

  if (parsed.data.action === "report") {
    if (meeting.attendance !== "no_show") {
      return NextResponse.json(
        { ok: false, error: "not_no_show", message: "Only a session that didn't push through has a no-show report." },
        { status: 409 },
      );
    }
    const { reasons, other } = parsed.data.noShow;
    if (reasons.length === 0) {
      return NextResponse.json(
        { ok: false, error: "reasons", message: "Tick at least one reason first." },
        { status: 400 },
      );
    }
    const replacement = lead.meetings.find((m) => m.replacesMeetingId === meeting.id);
    const progress = computeProgress(lead.meetings, lead.contractedMeetings);
    const facts = {
      ...factsOf(lead, meeting),
      reasons: reasons.map((r) => (r === "Others" ? `Others: ${other.trim()}` : r)),
      notes: parsed.data.notes,
      rescheduledTo: replacement?.scheduledAt ? manila(replacement.scheduledAt) : null,
      contracted: lead.contractedMeetings,
      held: progress.present,
    };
    const ai = await isAiEnabled();
    const written = ai ? await writeNoShowReport(facts) : { ok: true as const, text: noShowReportTemplate(facts) };
    if (!written.ok) {
      return NextResponse.json({ ok: false, error: "report_failed", message: written.message }, { status: 502 });
    }
    // The report goes into the editable box, saved with its reasons.
    const saved = await saveMeetingWriteUp(ctx.params.id, ctx.params.meetingId, {
      minutes: written.text,
      missedReason: reasonsText(reasons, other),
    });
    if (!saved.ok) {
      return NextResponse.json(
        { ok: false, error: saved.reason, message: REASON[saved.reason] },
        { status: saved.reason === "needs_migration" ? 503 : 409 },
      );
    }
    return NextResponse.json({ ok: true, report: written.text, by: ai ? "ai" : "template" });
  }

  if (parsed.data.action === "save") {
    const noShow = parsed.data.noShow;
    const result = await saveMeetingWriteUp(ctx.params.id, ctx.params.meetingId, {
      minutes: parsed.data.minutes,
      ...(noShow && meeting.attendance === "no_show"
        ? { missedReason: noShow.reasons.length ? reasonsText(noShow.reasons, noShow.other) : null }
        : {}),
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
