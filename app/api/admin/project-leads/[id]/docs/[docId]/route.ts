import { NextResponse } from "next/server";
import { z } from "zod";
import { ProjectLeads, Audit, docLabel } from "@/lib/db/store";
import { getCurrentUser, canEditLeads, canViewLeads } from "@/lib/auth";
import { DOC_LABELS } from "@/lib/finance";

export const runtime = "nodejs";

/**
 * Correct a document's type.
 *
 * The type is guessed from the filename on upload, and a typo in the
 * filename produces the wrong guess. Without this, fixing it meant
 * uploading the same file a second time — and the engagement kept
 * reading "no contract attached" until someone did.
 *
 * Staff and finance only: the label decides whether an engagement has
 * a contract on file, which is a finance control, not a customer one.
 */
const PatchBody = z.object({
  label: z.enum(DOC_LABELS),
});

export async function PATCH(
  req: Request,
  ctx: { params: { id: string; docId: string } },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Sign in required" }, { status: 401 });
  }
  if (!canEditLeads(user)) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => ({}));
  const parsed = PatchBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Pick a document type" },
      { status: 400 },
    );
  }

  const before = await ProjectLeads.getDoc(ctx.params.id, ctx.params.docId);
  const result = await ProjectLeads.setDocLabel(
    ctx.params.id,
    ctx.params.docId,
    parsed.data.label,
  );
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  // Retyping a file as (or away from) the contract changes whether the
  // engagement can show a paper trail, so it belongs in the log.
  await Audit.log({
    actor_name: user.name ?? user.email,
    actor_email: user.email,
    actor_role: user.role,
    action: "lead.document_attached",
    entity_kind: "document",
    entity_id: ctx.params.docId,
    summary: `Retyped ${result.doc.name} from ${before ? docLabel(before) : "unknown"} to ${parsed.data.label}.`,
    meta: {
      lead_id: ctx.params.id,
      document: result.doc.name,
      from: before ? docLabel(before) : "unknown",
      to: parsed.data.label,
    },
  });

  return NextResponse.json({ ok: true, doc: result.doc });
}

/** Streams the file payload back. Staff and finance can always read; customers can read their own leads only. */
export async function GET(
  _req: Request,
  ctx: { params: { id: string; docId: string } },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "unauthenticated" }, { status: 401 });
  }

  const lead = await ProjectLeads.byId(ctx.params.id);
  if (!lead) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  }

  const isOwner =
    user.email.toLowerCase() === lead.customerEmail.toLowerCase();
  if (!canViewLeads(user) && !isOwner) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const doc = await ProjectLeads.getDoc(ctx.params.id, ctx.params.docId);
  if (!doc || !doc.data) {
    return NextResponse.json({ ok: false, error: "doc_missing" }, { status: 404 });
  }

  const bytes = Buffer.from(doc.data, "base64");
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": doc.mime_type || "application/octet-stream",
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `attachment; filename="${encodeURIComponent(doc.name)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
