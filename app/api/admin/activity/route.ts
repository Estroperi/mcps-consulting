import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { adminActivity } from "@/lib/admin/activity";

export const dynamic = "force-dynamic";

/** GET /api/admin/activity — the bell's feed. See lib/admin/activity.ts. */
export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const items = await adminActivity(40);
  return NextResponse.json(
    { ok: true, items },
    { headers: { "cache-control": "no-store" } },
  );
}
