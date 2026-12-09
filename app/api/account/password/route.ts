import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { Accounts } from "@/lib/db/store";
import { PASSWORD_MIN, passwordProblem } from "@/lib/accounts";

const Body = z
  .object({
    current: z.string().min(1, "Enter your current password.").max(200),
    next: z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters for the new password.`).max(200).refine((p) => !passwordProblem(p), "Use an uppercase letter, a lowercase letter, a number and a symbol in the password."),
    confirm: z.string(),
  })
  .refine((b) => b.next === b.confirm, { message: "The two new passwords don't match.", path: ["confirm"] })
  .refine((b) => b.next !== b.current, {
    message: "The new password is the same as the current one.",
    path: ["next"],
  });

/**
 * POST /api/account/password — change your own password, from Manage
 * profile. Every role has it: the customer, the admin and the accountant.
 * The current password is asked for first.
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." }, { status: 400 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });

  const result = await Accounts.changePassword({
    id: user.id,
    email: user.email,
    current: parsed.data.current,
    next: parsed.data.next,
  });
  if (!result.ok) {
    if (result.reason === "wrong_password") {
      return NextResponse.json({ ok: false, error: "Your current password isn't right." }, { status: 400 });
    }
    return NextResponse.json(
      { ok: false, error: result.message ?? "The password couldn't be changed. Try again." },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true });
}
