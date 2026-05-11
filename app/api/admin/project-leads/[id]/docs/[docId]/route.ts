import { NextResponse } from "next/server";
import { ProjectLeads } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

/** Streams the file payload back. Admin can always read; customers can read their own leads only. */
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

  const isStaff = user.role === "admin" || user.role === "employee";
  const isOwner =
    user.email.toLowerCase() === lead.customerEmail.toLowerCase();
  if (!isStaff && !isOwner) {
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
