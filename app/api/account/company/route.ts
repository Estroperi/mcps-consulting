import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { Accounts } from "@/lib/db/store";

const Body = z.object({ organization: z.string().trim().max(160) });

/**
 * POST /api/account/company — a customer adding or changing the company on
 * their profile. The one detail they can edit there: name and email stay
 * as registered (the client's list of 7 October 2026). Blank removes it.
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Company names are up to 160 characters." }, { status: 400 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  if (user.role !== "client") {
    return NextResponse.json({ ok: false, error: "Only customer profiles have a company." }, { status: 403 });
  }
  const result = await Accounts.setCompany(user.id, parsed.data.organization || null);
  if (!result.ok) return NextResponse.json({ ok: false, error: "We couldn't find your profile." }, { status: 404 });
  return NextResponse.json({ ok: true, organization: parsed.data.organization || null });
}
