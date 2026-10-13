import { NextResponse } from "next/server";
import { z } from "zod";
import { Users, isSupabaseConfigured } from "@/lib/db/store";
import { setSessionCookie } from "@/lib/auth/session";
import { writeRoleCookie } from "@/lib/auth/role-cookie";
import { BLOCKED_MESSAGE, DEACTIVATED_MESSAGE } from "@/lib/accounts";

const Body = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});

/**
 * Demo-mode login, for when Supabase isn't configured.
 *
 * Once it is, the browser signs in through Supabase directly and never
 * reaches this route — and this route must refuse rather than issue a
 * demo cookie, because getCurrentUser() ignores that cookie in Supabase
 * mode. Serving one anyway produced the worst possible outcome: a 200
 * that looked like a successful login, followed by every page bouncing
 * back to /login.
 */
export async function POST(req: Request) {
  if (isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "This deployment uses Supabase Auth — sign in through the login page.",
      },
      { status: 410 },
    );
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid input" },
      { status: 400 },
    );
  }

  const user = await Users.authenticate(
    parsed.data.email.trim().toLowerCase(),
    parsed.data.password,
  );
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Invalid email or password" },
      { status: 401 },
    );
  }
  if (user === "deactivated" || user === "blocked") {
    return NextResponse.json(
      { ok: false, error: user === "blocked" ? BLOCKED_MESSAGE : DEACTIVATED_MESSAGE },
      { status: 403 },
    );
  }

  setSessionCookie({
    user_id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  });
  writeRoleCookie(user.role);

  return NextResponse.json({
    ok: true,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  });
}
