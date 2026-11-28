import { NextResponse } from "next/server";
import { ProjectLeads, Audit, isAiEnabled } from "@/lib/db/store";
import type { ProjectLeadDocLabel } from "@/lib/db/store";
import { getCurrentUser, canEditLeads } from "@/lib/auth";
import { classifyByRules, analyzeWithClaude, extractText } from "@/lib/clairea/documents";
import { readContractFormat } from "@/lib/clairea/contract-format-ai";
import { checkContractPass, fileHash } from "@/lib/leads/contract-pass";

export const runtime = "nodejs";

// 25 MB cap on uploaded files — keeps the demo store from blowing up.
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const LABELS: ProjectLeadDocLabel[] = [
  "contract",
  "invoice",
  "receipt",
  "proposal",
  "brief",
  "other",
];

/** What may be attached to a single session. See the check below. */
const MEETING_SHAREABLE: ProjectLeadDocLabel[] = ["brief", "proposal", "other"];

export async function POST(
  req: Request,
  ctx: { params: { id: string } },
) {
  const user = await getCurrentUser();
  if (!canEditLeads(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ ok: false, error: "invalid_form" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, error: "no_file" }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { ok: false, error: "too_large", limit_mb: MAX_UPLOAD_BYTES / (1024 * 1024) },
      { status: 413 },
    );
  }

  // What the document *is* — contract, invoice, brief. Optional, and
  // inferred from the filename downstream when omitted.
  const rawLabel = String(form.get("label") ?? "");
  const label = LABELS.includes(rawLabel as ProjectLeadDocLabel)
    ? (rawLabel as ProjectLeadDocLabel)
    : undefined;

  // Attaching to a session rather than to the engagement as a whole.
  const rawMeetingId = String(form.get("meetingId") ?? "").trim();
  const meetingId = rawMeetingId || null;

  if (meetingId) {
    const lead = await ProjectLeads.byId(ctx.params.id);
    const meeting = lead?.meetings.find((m) => m.id === meetingId);
    if (!meeting) {
      return NextResponse.json(
        { ok: false, error: "meeting_not_found" },
        { status: 404 },
      );
    }
    // Same gate as the write-up: nothing is shared at a session that
    // hasn't happened.
    if (!meeting.scheduledAt || !meeting.attendance) {
      return NextResponse.json(
        { ok: false, error: "meeting_not_ready" },
        { status: 409 },
      );
    }
    // Money leaves the firm through Finance, where an invoice gets a
    // number, VAT and a due date. A bill attached to a meeting write-up
    // would be a second, unnumbered path to the client for the one
    // document that must have exactly one.
    if (label && !MEETING_SHAREABLE.includes(label)) {
      return NextResponse.json(
        { ok: false, error: "label_not_allowed" },
        { status: 422 },
      );
    }
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const base64 = buf.toString("base64");
  const mimeType = file.type || "application/octet-stream";

  // A contract has to be in MCPS's format (client, 28 November 2026). The
  // New Project form sends the pass it got for this exact file; any other
  // contract upload is read and checked here.
  if (label === "contract" && !checkContractPass(form.get("contractPass"), fileHash(buf))) {
    const { text } = await extractText(buf, mimeType, file.name);
    const format = await readContractFormat(text, await isAiEnabled());
    if (!format.ok) {
      return NextResponse.json(
        { ok: false, error: "contract_format", message: format.reason, format },
        { status: 422 },
      );
    }
  }

  // Read the document before filing it. The rule pass always runs and is
  // what the verdict rests on; the model, when switched on, only refines
  // it. An analysis failure must never cost the upload, so the whole
  // thing is wrapped — the file is the point, the reading is the bonus.
  let analysis = await classifyByRules({
    filename: file.name,
    mimeType,
    buffer: buf,
    declared: label,
  });

  if (await isAiEnabled()) {
    analysis = await analyzeWithClaude({
      filename: file.name,
      mimeType,
      buffer: buf,
      declared: label,
      baseline: analysis,
    });
  }

  // An uploader who picked a label keeps it — the warning tells them it
  // looks wrong, but it is not our place to silently overrule them. Only
  // an unlabelled upload gets filed by what the content says it is.
  const filedLabel =
    label ?? (analysis.confidence === "low" ? undefined : analysis.label);

  const result = await ProjectLeads.addDoc(ctx.params.id, {
    name: file.name,
    mime_type: mimeType,
    byte_size: file.size,
    base64,
    uploadedBy: user!.name ?? "Coach Tina",
    label: filedLabel,
    meetingId,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.reason }, { status: 404 });
  }

  await Audit.log({
    actor_name: user!.name ?? user!.email,
    actor_email: user!.email,
    actor_role: user!.role,
    action: "lead.document_attached",
    entity_kind: "document",
    entity_id: result.doc.id,
    summary: `Attached ${label ?? "document"} “${file.name}” to ${result.lead.title}.`,
    meta: {
      lead_id: ctx.params.id,
      lead_title: result.lead.title,
      size: result.doc.size,
      label: filedLabel ?? "auto",
      // Recorded so a wrongly-filed document can be traced back to what
      // the classifier saw at the time, not what it would say today.
      detected: analysis.label,
      detected_by: analysis.source,
      confidence: analysis.confidence,
      mismatch: String(Boolean(analysis.mismatch)),
    },
  });

  return NextResponse.json({ ok: true, doc: result.doc, analysis });
}
