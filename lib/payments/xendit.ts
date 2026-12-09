import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { PaymentMethod } from "@/lib/db/store";

/**
 * Xendit checkout (Xendit Invoices API) for engagement invoices.
 *
 * Off unless XENDIT_SECRET_KEY is set (Vercel → Environment Variables),
 * so without a key the site keeps the GCash/Maya reference-number flow
 * only. A key starting "xnd_development_" is Xendit's test mode: the
 * checkout simulates payments and no money moves.
 *
 * The checkout offers every method switched on in MCPS's Xendit
 * dashboard (Settings, Payment methods): GCash and Maya, and also bank
 * options such as online banking (BPI, UnionBank and others), QR Ph and
 * cards once Xendit has approved them for the account. No list is sent,
 * so turning a method on or off in the dashboard needs no code change.
 */

const API = "https://api.xendit.co";

export type XenditInvoice = {
  id: string;
  external_id: string;
  status: "PENDING" | "PAID" | "SETTLED" | "EXPIRED";
  amount: number;
  paid_amount?: number;
  invoice_url: string;
  payment_method?: string;
  payment_channel?: string;
  expiry_date?: string;
  paid_at?: string;
};

/** What we put in external_id: whose invoice and which tranche. */
export type CheckoutRef = { invoice: string; tranche: string; user: string };

export function xenditEnabled(): boolean {
  return Boolean(process.env.XENDIT_SECRET_KEY);
}

export function xenditTestMode(): boolean {
  return (process.env.XENDIT_SECRET_KEY ?? "").startsWith("xnd_development_");
}

function headers(): HeadersInit {
  const key = process.env.XENDIT_SECRET_KEY;
  if (!key) throw new Error("Xendit is not set up");
  return {
    Authorization: "Basic " + Buffer.from(key + ":").toString("base64"),
    "Content-Type": "application/json",
  };
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API + path, { ...init, headers: headers(), cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (body as { message?: string })?.message ?? `Xendit error ${res.status}`;
    throw new Error(msg);
  }
  return body as T;
}

export function encodeRef(ref: CheckoutRef): string {
  return "mcps_" + Buffer.from(JSON.stringify(ref)).toString("base64url");
}

export function decodeRef(externalId: string): CheckoutRef | null {
  if (!externalId.startsWith("mcps_")) return null;
  try {
    const r = JSON.parse(Buffer.from(externalId.slice(5), "base64url").toString("utf8"));
    return typeof r?.invoice === "string" && typeof r?.tranche === "string" && typeof r?.user === "string" ? r : null;
  } catch {
    return null;
  }
}

export async function createCheckout(input: {
  ref: CheckoutRef;
  amount: number;
  description: string;
  payer_email: string;
  return_url: string;
}): Promise<XenditInvoice> {
  return call<XenditInvoice>("/v2/invoices", {
    method: "POST",
    body: JSON.stringify({
      external_id: encodeRef(input.ref),
      amount: input.amount,
      currency: "PHP",
      description: input.description,
      payer_email: input.payer_email,
      invoice_duration: 60 * 60 * 24,
      success_redirect_url: input.return_url,
      failure_redirect_url: `${input.return_url}?status=failed`,
    }),
  });
}

export async function getCheckout(id: string): Promise<XenditInvoice> {
  return call<XenditInvoice>(`/v2/invoices/${encodeURIComponent(id)}`);
}

export function isPaid(x: XenditInvoice): boolean {
  return x.status === "PAID" || x.status === "SETTLED";
}

/** Bank and other channel codes Xendit reports, as people read them. */
const CHANNEL_NAMES: Record<string, string> = {
  BPI: "BPI",
  UBP: "UnionBank",
  RCBC: "RCBC",
  CHINABANK: "Chinabank",
  BDO: "BDO",
  METROBANK: "Metrobank",
  LANDBANK: "Landbank",
  PNB: "PNB",
  SECURITYBANK: "Security Bank",
  GRABPAY: "GrabPay",
  SHOPEEPAY: "ShopeePay",
  QRPH: "QR Ph",
  "7ELEVEN": "7-Eleven",
  CEBUANA: "Cebuana Lhuillier",
  MLHUILLIER: "M Lhuillier",
  CREDIT_CARD: "Card",
};

export function methodFor(x: XenditInvoice): { method: PaymentMethod; label: string } {
  const ch = (x.payment_channel ?? "").toUpperCase();
  const kind = (x.payment_method ?? "").toUpperCase();
  const all = ch + " " + kind;
  if (all.includes("PAYMAYA") || all.includes("MAYA")) return { method: "maya", label: "Maya" };
  if (all.includes("GCASH")) return { method: "gcash", label: "GCash" };
  const code = ch.replace(/^(DD|DP|ID|PH)_/, "");
  const name =
    CHANNEL_NAMES[code] ??
    (code ? code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, " ") : "");
  if (kind === "CREDIT_CARD" || code === "CREDIT_CARD") return { method: "other", label: "Card" };
  if (kind === "DIRECT_DEBIT") return { method: "other", label: `${name || "Bank"} online banking` };
  if (kind === "BANK_TRANSFER") return { method: "other", label: `${name || "Bank"} transfer` };
  return { method: "other", label: name || "Online payment" };
}

/**
 * Our payment id for a Xendit checkout: the same every time it's asked,
 * shaped like a uuid (payments.id is a uuid column), so the webhook and
 * the status check can't both record it.
 */
export function paymentIdFor(xenditId: string): string {
  const h = createHash("sha256").update("xendit:" + xenditId).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** Whether a webhook's x-callback-token is Xendit's, without timing leaks. */
export function webhookTokenOk(received: string | null): boolean {
  const expected = process.env.XENDIT_WEBHOOK_TOKEN;
  if (!expected || !received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
