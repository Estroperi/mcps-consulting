import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, canAccessAdmin } from "@/lib/auth";
import { Accounts } from "@/lib/db/store";
import { EditAccountBody } from "@/lib/admin/account-form";

const Body = z.object({ active: z.boolean() });

/**
 * PATCH /api/admin/accounts/[id] — the admin editing an account (the
 * client's request of 8 October 2026): name, email, role, country,
 * company, and a new temporary password when one is typed. Nobody changes
 * their own role, and a deleted account stays as it was deleted.
 */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const parsed = EditAccountBody.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  if (!canAccessAdmin(user)) return NextResponse.json({ ok: false, error: "Admins only." }, { status: 403 });

  const { password, ...details } = parsed.data;
  const result = await Accounts.update(params.id, { ...details, password: password || undefined }, user.id);
  if (!result.ok) {
    if (result.reason === "exists") {
      return NextResponse.json({ ok: false, error: "Another account already uses that email." }, { status: 409 });
    }
    if (result.reason === "not_found") {
      return NextResponse.json({ ok: false, error: "No such account." }, { status: 404 });
    }
    if (result.reason === "not_set_up") {
      return NextResponse.json(
        { ok: false, error: "Accounts can't be edited yet: run migration 027 in the Supabase SQL editor first." },
        { status: 503 },
      );
    }
    return NextResponse.json({ ok: false, error: result.message ?? "That didn't save. Try again." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

/**
 * POST /api/admin/accounts/[id] — the admin deactivating a staff account,
 * or switching it back on (Manage User Accounts, the client's list of
 * 7 October 2026). A deactivated account can't sign in, and is signed out
 * on its next page. Customers aren't deactivated here — they delete their
 * own accounts — and nobody can deactivate themselves.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Invalid input." }, { status: 400 });

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  if (!canAccessAdmin(user)) return NextResponse.json({ ok: false, error: "Admins only." }, { status: 403 });
  if (params.id === user.id) {
    return NextResponse.json({ ok: false, error: "You can't deactivate your own account." }, { status: 400 });
  }

  const result = await Accounts.setStaffActive(params.id, parsed.data.active);
  if (!result.ok) {
    if (result.reason === "not_set_up") {
      return NextResponse.json(
        { ok: false, error: "Accounts can't be deactivated yet: run migration 027 in the Supabase SQL editor first." },
        { status: 503 },
      );
    }
    if (result.reason === "not_found") {
      return NextResponse.json({ ok: false, error: "No such account." }, { status: 404 });
    }
    return NextResponse.json({ ok: false, error: result.message ?? "That didn't work. Try again." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
