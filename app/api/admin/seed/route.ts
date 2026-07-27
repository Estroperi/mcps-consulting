import { NextResponse } from "next/server";
import { seedSupabase } from "@/lib/db/seed-supabase";
import { isSupabaseConfigured } from "@/lib/db/store";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * One-shot Supabase seeder.
 *
 * Deliberately *not* gated on an admin session: it has to run before any
 * admin exists, so it authenticates on the service-role key itself —
 * whoever holds that key already has full database access, so requiring
 * it grants nothing new. It is not usable by a browser visitor.
 *
 *   curl -X POST https://<host>/api/admin/seed \
 *        -H "x-seed-token: <SUPABASE_SERVICE_ROLE_KEY>"
 *
 * Safe to run more than once: rows are upserted and existing auth users
 * are reused rather than duplicated.
 */
export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Supabase isn't configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, then redeploy.",
      },
      { status: 400 },
    );
  }

  const token = req.headers.get("x-seed-token");
  const expected = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !expected || token !== expected) {
    return NextResponse.json(
      { ok: false, error: "Bad or missing x-seed-token." },
      { status: 401 },
    );
  }

  try {
    const report = await seedSupabase();
    return NextResponse.json(report, { status: report.ok ? 200 : 207 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
