import { NextResponse } from "next/server";
import { ProjectLeads } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

// 25 MB cap on uploaded files — keeps the demo store from blowing up.
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export async function POST(
  req: Request,
  ctx: { params: { id: string } },
) {
  const user = await getCurrentUser();
  if (!user || (user.role !== "admin" && user.role !== "employee")) {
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

  const buf = Buffer.from(await file.arrayBuffer());
  const base64 = buf.toString("base64");

  const result = await ProjectLeads.addDoc(ctx.params.id, {
    name: file.name,
    mime_type: file.type || "application/octet-stream",
    byte_size: file.size,
    base64,
    uploadedBy: user.name ?? "Coach Tina",
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.reason }, { status: 404 });
  }
  return NextResponse.json(result);
}
