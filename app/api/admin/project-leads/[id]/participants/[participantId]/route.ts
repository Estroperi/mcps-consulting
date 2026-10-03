import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { ProjectAccess } from "@/lib/db/store";

export const runtime = "nodejs";

/**
 * DELETE /api/admin/project-leads/[id]/participants/[participantId] —
 * take someone off the project's roster. Their access to the project's
 * courses ends with it; their own account and progress are untouched.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: { id: string; participantId: string } },
) {
  try {
    await requireAdmin();
  } catch (err) {
    const unauthenticated = (err as Error).message === "UNAUTHENTICATED";
    return NextResponse.json(
      { ok: false, error: unauthenticated ? "Sign in required" : "Forbidden" },
      { status: unauthenticated ? 401 : 403 },
    );
  }

  const result = await ProjectAccess.removeParticipant(params.id, params.participantId);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
