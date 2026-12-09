import { NextResponse } from "next/server";
import { z } from "zod";
import { Users } from "@/lib/db/store";
import { setSessionCookie } from "@/lib/auth/session";
import { PASSWORD_MIN, passwordProblem } from "@/lib/accounts";
import { isCountry } from "@/lib/countries";

/**
 * What registration asks for since the client's list of 7 October 2026:
 * first and last name, email, country or region, company (optional), and
 * the password twice.
 */
const Body = z
  .object({
    name: z.string().max(240).optional(),
    first_name: z.string().trim().min(1, "Enter your first name.").max(120),
    last_name: z.string().trim().min(1, "Enter your last name.").max(120),
    email: z.string().email("Enter a valid email address."),
    country: z.string().refine(isCountry, "Choose your country or region."),
    organization: z.string().trim().max(160).optional(),
    password: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters for the password.`).max(200).refine((p) => !passwordProblem(p), "Use an uppercase letter, a lowercase letter, a number and a symbol in the password."),
    confirm_password: z.string(),
  })
  .refine((b) => b.password === b.confirm_password, {
    message: "The two passwords don't match.",
    path: ["confirm_password"],
  });

/** Demo-mode register. Always creates a 'client' role; admin promotion
 *  happens manually via the seed accounts or, in production, via Supabase. */
export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." },
      { status: 400 },
    );
  }

  const d = parsed.data;
  const result = await Users.create({
    email: d.email.trim().toLowerCase(),
    password: d.password,
    name: `${d.first_name} ${d.last_name}`,
    first_name: d.first_name,
    last_name: d.last_name,
    country: d.country,
    organization: d.organization || undefined,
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
