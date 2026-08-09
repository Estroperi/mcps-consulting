import { NextResponse } from "next/server";
import { ScheduleBlocks } from "@/lib/db/store";
import { requireAdmin } from "@/lib/auth";

export const runtime = "nodejs";

/** Reopen blocked time. Nothing is re-booked — the slot just becomes offerable again. */
export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } },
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

  const result = await ScheduleBlocks.remove(params.id);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
