import { NextResponse } from "next/server";
import { getCurrentUser, canAccessAdmin } from "@/lib/auth";
import { Accounts } from "@/lib/db/store";
import { NewAccountBody } from "@/lib/admin/account-form";

/**
 * POST /api/admin/accounts — the admin adding an account from Manage User
 * Accounts (the client's request of 8 October 2026): a staff member, or a
 * customer signed up on their behalf. It can sign in straight away with
 * the temporary password the admin sets and passes on.
 */
export async function POST(req: Request) {
  const parsed = NewAccountBody.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  if (!canAccessAdmin(user)) return NextResponse.json({ ok: false, error: "Admins only." }, { status: 403 });

  const result = await Accounts.create(parsed.data);
  if (!result.ok) {
    if (result.reason === "exists") {
      return NextResponse.json({ ok: false, error: "An account with that email already exists." }, { status: 409 });
    }
    if (result.reason === "not_set_up") {
      return NextResponse.json(
        { ok: false, error: "Accounts can't be added yet: run migration 027 in the Supabase SQL editor first." },
        { status: 503 },
      );
    }
    return NextResponse.json({ ok: false, error: result.message ?? "The account couldn't be made." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, id: result.id });
}
