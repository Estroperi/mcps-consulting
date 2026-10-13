import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { Accounts } from "@/lib/db/store";
import { getServerSupabase } from "@/lib/supabase/server";
import { clearSessionCookie } from "@/lib/auth/session";
import { writeRoleCookie } from "@/lib/auth/role-cookie";

const Body = z.object({ confirm: z.literal(true) });

/**
 * POST /api/account/delete — a customer deleting their own account, once
 * they have said yes in the confirmation pop-up (the client's list of
 * 7 October 2026). The account moves to the admin's "Deleted accounts"
 * and the bell tells the admin. They are signed out here and now.
 *
 * Staff accounts can't be deleted this way; the admin deactivates them.
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Confirm that you want to delete the account." }, { status: 400 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  if (user.role !== "client") {
    return NextResponse.json(
      { ok: false, error: "Staff accounts are managed by the consultant." },
      { status: 403 },
    );
  }

  const result = await Accounts.deleteOwn(user.id);
  if (!result.ok) {
    if (result.reason === "not_set_up") {
      return NextResponse.json(
        { ok: false, error: "Accounts can't be deleted yet: run migration 027 in the Supabase SQL editor first." },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { ok: false, error: result.message ?? "The account couldn't be deleted. Try again." },
      { status: 400 },
    );
  }

  // Signed out on the spot. The sign-in no longer exists, so Supabase may
  // refuse the sign-out call itself; its cookies are cleared either way.
  const sb = getServerSupabase();
  if (sb) await sb.auth.signOut({ scope: "local" }).catch(() => {});
  const jar = cookies();
  for (const c of jar.getAll()) {
    if (c.name.startsWith("sb-")) jar.set({ name: c.name, value: "", path: "/", maxAge: 0 });
  }
  clearSessionCookie();
  writeRoleCookie(null);

  return NextResponse.json({ ok: true });
}
