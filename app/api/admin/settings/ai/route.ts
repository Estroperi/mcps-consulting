import { NextResponse } from "next/server";
import { z } from "zod";
import { Settings, hasAiKey, Audit } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * The AI kill switch.
 *
 * GET reports the current state; POST flips it. Only an admin may flip
 * it — an accountant reading the ledger shouldn't be able to turn on a
 * feature that costs money per request.
 *
 * Every flip is written to the audit log. If the model starts producing
 * something odd, the first question is "when was this turned on, and by
 * whom", and that has to be answerable.
 */

const Body = z.object({ ai_enabled: z.boolean() });

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const settings = await Settings.get();
  return NextResponse.json({
    ok: true,
    ai_enabled: settings.ai_enabled,
    has_key: hasAiKey(),
    // Both halves have to agree before anything reaches the model.
    effective: settings.ai_enabled && hasAiKey(),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const next = await Settings.set({ ai_enabled: parsed.data.ai_enabled });

  await Audit.log({
    actor_name: user.name ?? user.email,
    actor_email: user.email,
    actor_role: user.role,
    action: next.ai_enabled ? "settings.ai_enabled" : "settings.ai_disabled",
    entity_kind: "setting",
    entity_id: "ai_enabled",
    summary: next.ai_enabled
      ? "Turned the Claude document layer on."
      : "Turned the Claude document layer off — back to rules only.",
    meta: { has_key: String(hasAiKey()) },
  });

  return NextResponse.json({
    ok: true,
    ai_enabled: next.ai_enabled,
    has_key: hasAiKey(),
    effective: next.ai_enabled && hasAiKey(),
  });
}
