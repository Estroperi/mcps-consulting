import { NextResponse } from "next/server";
import { z } from "zod";
import { Subscribers } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";

/**
 * Newsletter subscription, one click.
 *
 * There is no email to type any more. The client asked for the address
 * field to go from every subscribe box — a customer should only have to
 * press Subscribe — so the address comes from the account. A guest is
 * sent to sign in first, and the box finishes the subscription when they
 * land back on it.
 */

const Body = z.object({
  /** Which page the click came from, kept for the admin's source chart. */
  source: z.string().max(80).optional(),
});

/** Whether the signed-in customer is on the list, so the button can say so. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: true, signedIn: false, subscribed: false },
      { headers: { "cache-control": "no-store" } },
    );
  }
  const email = user.email.trim().toLowerCase();
  return NextResponse.json(
    { ok: true, signedIn: true, subscribed: await Subscribers.has(email), email },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Log in to subscribe with one click." },
      { status: 401 },
    );
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  const source = parsed.success ? (parsed.data.source ?? "site") : "site";
  const email = user.email.trim().toLowerCase();

  try {
    const { alreadyExists } = await Subscribers.add(email, source, user.name ?? null);
    return NextResponse.json({
      ok: true,
      alreadyExists,
      email,
      message: alreadyExists
        ? `You're already subscribed as ${email}.`
        : `You're in — Field Notes will come to ${email}.`,
    });
  } catch (err) {
    console.error("subscribe error", err);
    return NextResponse.json(
      { ok: false, error: "Could not save subscription" },
      { status: 500 },
    );
  }
}

/** One click back out: the signed-in customer's own address, nobody else's. */
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "Log in to manage your subscription." }, { status: 401 });
  }
  const email = user.email.trim().toLowerCase();
  try {
    await Subscribers.remove(email);
    return NextResponse.json({
      ok: true,
      email,
      message: `You've unsubscribed. Field Notes won't come to ${email} any more.`,
    });
  } catch (err) {
    console.error("unsubscribe error", err);
    return NextResponse.json({ ok: false, error: "Could not unsubscribe. Please try again." }, { status: 500 });
  }
}
