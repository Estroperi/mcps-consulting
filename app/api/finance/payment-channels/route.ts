import { NextResponse } from "next/server";
import { z } from "zod";
import {
  PaymentChannels,
  paymentChannelView,
  Audit,
  type PaymentChannel,
} from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * Finance → Payment methods: the GCash, Maya and bank accounts customers
 * pay invoices into, each with its own QR code.
 *
 * GET  the list, QR codes as links.
 * PUT  the whole list, in order. A QR is sent as a new data URL, "" to
 *      remove it, or "keep" to leave the saved one as it is — so saving
 *      a renamed label doesn't re-upload every image.
 */

/** Roughly 700 KB of image once decoded: plenty for a QR code. */
const MAX_QR_CHARS = 950_000;

const Channel = z.object({
  id: z.string().trim().max(60).optional(),
  kind: z.enum(["gcash", "maya", "bank_transfer"]),
  label: z.string().trim().min(1, "Give each method a name, like GCash or BPI").max(40),
  account_name: z.string().trim().max(80),
  account_number: z.string().trim().min(4, "Each method needs its number").max(40),
  qr: z
    .string()
    .max(MAX_QR_CHARS, "That QR image is too large. Use a screenshot under 700 KB.")
    .refine(
      (s) => s === "" || s === "keep" || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s),
      "The QR code must be a PNG, JPG or WebP image",
    ),
  enabled: z.boolean(),
});

const Body = z.object({ channels: z.array(Channel).max(12, "Twelve methods at most") });

async function guard() {
  try {
    return await requireFinance();
  } catch {
    return null;
  }
}

export async function GET() {
  const user = await guard();
  if (!user) return NextResponse.json({ ok: false, error: "Finance only" }, { status: 403 });
  const list = await PaymentChannels.all();
  return NextResponse.json({ ok: true, channels: list.map(paymentChannelView) });
}

export async function PUT(req: Request) {
  const user = await guard();
  if (!user) return NextResponse.json({ ok: false, error: "Finance only" }, { status: 403 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const before = await PaymentChannels.all();
  const byId = new Map(before.map((c) => [c.id, c]));
  const now = new Date().toISOString();

  const next: PaymentChannel[] = parsed.data.channels.map((c) => {
    const old = c.id ? byId.get(c.id) : undefined;
    const qr = c.qr === "keep" ? (old?.qr ?? "") : c.qr;
    const changed =
      !old ||
      old.kind !== c.kind ||
      old.label !== c.label ||
      old.account_name !== c.account_name ||
      old.account_number !== c.account_number ||
      old.qr !== qr ||
      old.enabled !== c.enabled;
    return {
      id: old?.id ?? crypto.randomUUID(),
      kind: c.kind,
      label: c.label,
      account_name: c.account_name,
      account_number: c.account_number,
      qr,
      enabled: c.enabled,
      updated_at: changed ? now : old!.updated_at,
    };
  });

  let saved: PaymentChannel[];
  try {
    saved = await PaymentChannels.save(next, user.name ?? user.email);
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: `Couldn't save: ${e instanceof Error ? e.message : "database error"}` },
      { status: 500 },
    );
  }

  const on = saved.filter((c) => c.enabled);
  await Audit.log({
    actor_name: user.name ?? user.email,
    actor_email: user.email,
    actor_role: user.role,
    action: "settings.payment_methods",
    entity_kind: "setting",
    entity_id: "payment_channels",
    summary: on.length
      ? `Payment methods updated: ${on.map((c) => c.label).join(", ")} on for customers.`
      : "Payment methods updated: every method is off, so customers can't pay online.",
    meta: { total: String(saved.length), enabled: String(on.length) },
  });

  return NextResponse.json({ ok: true, channels: saved.map(paymentChannelView) });
}
