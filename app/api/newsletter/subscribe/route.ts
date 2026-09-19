import { NextResponse } from "next/server";
import { z } from "zod";
import { Subscribers } from "@/lib/db/store";

const Body = z.object({
  email: z.string().email(),
  source: z.string().max(80).optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid email" },
      { status: 400 },
    );
  }

  try {
    const { alreadyExists } = await Subscribers.add(
      parsed.data.email.trim().toLowerCase(),
      parsed.data.source ?? "site",
    );
    return NextResponse.json({
      ok: true,
      alreadyExists,
      message: alreadyExists ? "Already on the list." : "You're in. Talk Friday.",
    });
  } catch (err) {
    console.error("subscribe error", err);
    return NextResponse.json(
      { ok: false, error: "Could not save subscription" },
      { status: 500 },
    );
  }
}
