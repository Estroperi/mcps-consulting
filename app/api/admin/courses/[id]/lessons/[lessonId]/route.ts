import { NextResponse } from "next/server";
import { Courses, type SectionType } from "@/lib/db/store";
import { getCurrentUser, canAccessAdmin } from "@/lib/auth";

export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const TYPES: SectionType[] = ["description", "file", "multiplechoice"];

const REASON: Record<string, string> = {
  published:
    "This course is published. Learners are enrolled against it, so its lessons can no longer be changed.",
  not_found: "That lesson no longer exists.",
};

function deny(reason: string) {
  return NextResponse.json(
    { ok: false, error: reason, message: REASON[reason] },
    { status: reason === "not_found" ? 404 : 409 },
  );
}

/**
 * Add a section to a lesson.
 *
 * multipart rather than JSON because a section may carry a file, and a
 * video base64-encoded into a JSON body is both larger and clumsier than
 * the form encoding the browser already has for exactly this.
 */
export async function POST(
  req: Request,
  ctx: { params: { id: string; lessonId: string } },
) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ ok: false, error: "invalid_form" }, { status: 400 });
  }

  const rawType = String(form.get("type") ?? "description");
  const type = TYPES.includes(rawType as SectionType)
    ? (rawType as SectionType)
    : "description";

  // Options arrive as JSON inside the form — an array is awkward to
  // express in form fields and this keeps the correct-answer flag typed.
  let options: Array<{ text: string; isCorrect: boolean }> = [];
  if (type === "multiplechoice") {
    try {
      const raw = JSON.parse(String(form.get("options") ?? "[]")) as unknown;
      if (Array.isArray(raw)) {
        options = raw
          .slice(0, 12)
          .map((o) => ({
            text: String((o as { text?: unknown }).text ?? "").slice(0, 300),
            isCorrect: Boolean((o as { isCorrect?: unknown }).isCorrect),
          }))
          .filter((o) => o.text.trim());
      }
    } catch {
      return NextResponse.json({ ok: false, error: "bad_options" }, { status: 400 });
    }
    if (options.length < 2) {
      return NextResponse.json(
        { ok: false, error: "too_few_options", message: "A question needs at least two options." },
        { status: 400 },
      );
    }
    if (options.filter((o) => o.isCorrect).length !== 1) {
      return NextResponse.json(
        { ok: false, error: "no_answer", message: "Mark the correct answer for this question." },
        { status: 400 },
      );
    }
  }

  let fileFields: {
    fileName?: string;
    fileType?: string;
    fileSize?: number;
    base64?: string;
  } = {};

  const file = form.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: "too_large", message: "That file is over 25 MB." },
        { status: 413 },
      );
    }
    const buf = Buffer.from(await file.arrayBuffer());
    fileFields = {
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
      fileSize: file.size,
      base64: buf.toString("base64"),
    };
  }

  if (type === "file" && !fileFields.base64) {
    return NextResponse.json(
      { ok: false, error: "no_file", message: "Choose a file for this section." },
      { status: 400 },
    );
  }

  const result = await Courses.addSection(ctx.params.id, ctx.params.lessonId, {
    title: String(form.get("title") ?? "").slice(0, 150),
    type,
    body: String(form.get("body") ?? "").slice(0, 20_000),
    options,
    ...fileFields,
  });

  if (!result.ok) return deny(result.reason);
  return NextResponse.json({ ok: true, section: result.section });
}

/** Rename a page. */
export async function PATCH(
  req: Request,
  ctx: { params: { id: string; lessonId: string } },
) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const json = (await req.json().catch(() => ({}))) as { title?: string };
  const result = await Courses.renameLesson(
    ctx.params.id,
    ctx.params.lessonId,
    String(json.title ?? "").slice(0, 150),
  );
  if (!result.ok) return deny(result.reason);
  return NextResponse.json({ ok: true });
}

/** Delete a page, and everything on it. */
export async function DELETE(
  _req: Request,
  ctx: { params: { id: string; lessonId: string } },
) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const result = await Courses.removeLesson(ctx.params.id, ctx.params.lessonId);
  if (!result.ok) return deny(result.reason);
  return NextResponse.json({ ok: true });
}
