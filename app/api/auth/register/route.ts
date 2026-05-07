import { NextResponse } from "next/server";
import { z } from "zod";
import { Users } from "@/lib/db/store";
import { setSessionCookie } from "@/lib/auth/session";

const Body = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(200),
  organization: z.string().max(160).optional(),
});

/** Demo-mode register. Always creates a 'client' role; admin promotion
 *  happens manually via the seed accounts or, in production, via Supabase. */
export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Invalid input. Password must be at least 8 characters.",
      },
      { status: 400 },
    );
  }

  const result = await Users.create({
    email: parsed.data.email.trim().toLowerCase(),
    password: parsed.data.password,
    name: parsed.data.name.trim(),
    organization: parsed.data.organization?.trim(),
    role: "client",
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: "An account with that email already exists." },
      { status: 409 },
    );
  }

  setSessionCookie({
    user_id: result.user.id,
    email: result.user.email,
    role: result.user.role,
    name: result.user.name,
  });

  return NextResponse.json({ ok: true, user: result.user });
}
