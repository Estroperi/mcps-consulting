import { NextResponse } from "next/server";
import { z } from "zod";
import { Contact } from "@/lib/db/store";

const Body = z.object({
  reason: z.enum(["consult", "training", "speaking", "media", "other"]),
  name: z.string().min(1).max(120),
  email: z.string().email(),
  message: z.string().min(1).max(4000),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  try {
    const result = await Contact.create(parsed.data);
    return NextResponse.json({ ok: true, id: result.id });
  } catch (err) {
    console.error("contact error", err);
    return NextResponse.json(
      { ok: false, error: "Could not save your message" },
      { status: 500 },
    );
  }
}
