import { NextResponse } from "next/server";
import { z } from "zod";
import { Users } from "@/lib/db/store";
import { setSessionCookie } from "@/lib/auth/session";

const Body = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});

/**
 * Demo-mode login. When Supabase is configured, the front-end uses
 * Supabase's signInWithPassword directly and never reaches this route.
 */
export async function POST(req: Request) {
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

  setSessionCookie({
    user_id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  });

  return NextResponse.json({
    ok: true,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  });
}
