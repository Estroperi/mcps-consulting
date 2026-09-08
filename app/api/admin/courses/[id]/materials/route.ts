import { NextResponse } from "next/server";
import { Courses, Audit, type CourseMaterialKind } from "@/lib/db/store";
import { getCurrentUser, canAccessAdmin } from "@/lib/auth";

export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const KINDS: CourseMaterialKind[] = [
  "lesson",
  "video",
  "worksheet",
  "reading",
  "assessment",
];

/**
 * Add material to a course.
 *
 * Allowed on a published course as well as a draft: a course gaining a
 * worksheet is not the same as a course changing underneath the people
 * who bought it. Removing is a different matter and is refused once
 * published — see DELETE.
 */
export async function POST(req: Request, ctx: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ ok: false, error: "invalid_form" }, { status: 400 });
  }

  const title = String(form.get("title") ?? "").trim();
  if (!title) {
    return NextResponse.json({ ok: false, error: "no_title" }, { status: 400 });
  }

  const rawKind = String(form.get("kind") ?? "lesson");
  const kind = KINDS.includes(rawKind as CourseMaterialKind)
    ? (rawKind as CourseMaterialKind)
    : "lesson";

  // A file is optional — a reading or a quiz may be all text.
  const file = form.get("file");
  let fileFields: {
    fileName?: string;
    fileSize?: number;
    mimeType?: string;
    base64?: string;
  } = {};

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: "too_large", limit_mb: 25 },
        { status: 413 },
      );
    }
    const buf = Buffer.from(await file.arrayBuffer());
    fileFields = {
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || "application/octet-stream",
      base64: buf.toString("base64"),
    };
  }

  const result = await Courses.addMaterial(ctx.params.id, {
    title,
    description: String(form.get("description") ?? "").trim(),
    kind,
    createdBy: user!.name ?? user!.email,
    ...fileFields,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.reason }, { status: 404 });
  }

  await Audit.log({
    actor_name: user!.name ?? user!.email,
    actor_email: user!.email,
    actor_role: user!.role,
    action: "course.material_added",
    entity_kind: "course",
    entity_id: ctx.params.id,
    summary: `Added ${kind} “${title}” to a course.`,
    meta: { kind, has_file: String(Boolean(fileFields.base64)) },
  });

  return NextResponse.json({ ok: true, material: result.material });
}

export async function DELETE(req: Request, ctx: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const materialId = new URL(req.url).searchParams.get("materialId");
  if (!materialId) {
    return NextResponse.json({ ok: false, error: "no_material" }, { status: 400 });
  }

  const result = await Courses.removeMaterial(ctx.params.id, materialId);
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.reason,
        message:
          result.reason === "published"
            ? "This course is published. Material can be added but not removed — a learner part-way through should find more than they started with, never less."
            : undefined,
      },
      { status: result.reason === "not_found" ? 404 : 409 },
    );
  }

  return NextResponse.json({ ok: true });
}
