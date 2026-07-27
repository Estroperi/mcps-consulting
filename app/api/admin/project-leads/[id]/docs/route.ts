import { NextResponse } from "next/server";
import { ProjectLeads, Audit } from "@/lib/db/store";
import type { ProjectLeadDocLabel } from "@/lib/db/store";
import { getCurrentUser, canManageLeads } from "@/lib/auth";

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

export async function POST(
  req: Request,
  ctx: { params: { id: string } },
) {
  const user = await getCurrentUser();
  if (!canManageLeads(user)) {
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

  const buf = Buffer.from(await file.arrayBuffer());
  const base64 = buf.toString("base64");

  const result = await ProjectLeads.addDoc(ctx.params.id, {
    name: file.name,
    mime_type: file.type || "application/octet-stream",
    byte_size: file.size,
    base64,
    uploadedBy: user!.name ?? "Coach Tina",
    label,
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
      label: label ?? "auto",
    },
  });

  return NextResponse.json({ ok: true, doc: result.doc });
}
