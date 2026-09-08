import { NextResponse } from "next/server";
import { Courses } from "@/lib/db/store";
import { getCurrentUser, canAccessAdmin } from "@/lib/auth";

export const runtime = "nodejs";

/** Remove a section from a draft lesson. */
export async function DELETE(
  _req: Request,
  ctx: { params: { id: string; sectionId: string } },
) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const result = await Courses.removeSection(ctx.params.id, ctx.params.sectionId);
  if (!result.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: result.reason,
        message:
          result.reason === "published"
            ? "This course is published. Its lessons can no longer be changed."
            : undefined,
      },
      { status: result.reason === "not_found" ? 404 : 409 },
    );
  }
  return NextResponse.json({ ok: true });
}

/**
 * Download the file a section carries.
 *
 * Streamed back rather than handed over as base64 in JSON: the browser
 * should be able to open a video by following a link, not by decoding it
 * in script first.
 */
export async function GET(
  _req: Request,
  ctx: { params: { id: string; sectionId: string } },
) {
  const user = await getCurrentUser();
  if (!canAccessAdmin(user)) {
    return new Response("Forbidden", { status: 403 });
  }

  const file = await Courses.sectionFile(ctx.params.sectionId);
  if (!file) return new Response("Not found", { status: 404 });

  const bytes = Buffer.from(file.base64, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": file.type,
      "Content-Disposition": `inline; filename="${file.name.replace(/"/g, "")}"`,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, max-age=300",
    },
  });
}
