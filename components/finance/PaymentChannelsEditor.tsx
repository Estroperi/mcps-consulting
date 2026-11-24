"use client";

import * as React from "react";
import type { PaymentChannelKind, PaymentChannelView } from "@/lib/db/store";
import {
  IconCheck,
  IconPlus,
  IconClose,
  IconChevronDown,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

/**
 * Finance → Payment methods.
 *
 * The accountant lists every account customers may pay an invoice into
 * (GCash, Maya, a bank's InstaPay / QR Ph account) and uploads each one's
 * QR code. Customers see the methods that are on, in this order, on the
 * pay sheet in My Profile → Project and Billing.
 */

type Row = {
  key: string;
  id?: string;
  kind: PaymentChannelKind;
  label: string;
  account_name: string;
  account_number: string;
  /** The saved QR's link (to preview), unless replaced or removed. */
  qr_src: string | null;
  /** "keep" the saved one, "" none, or a new data URL. */
  qr: string;
  enabled: boolean;
  qrWarning?: string;
};

const KINDS: { id: PaymentChannelKind; label: string; hint: string }[] = [
  { id: "gcash", label: "GCash", hint: "Mobile number registered to GCash" },
  { id: "maya", label: "Maya", hint: "Mobile number registered to Maya" },
  { id: "bank_transfer", label: "Bank (InstaPay / QR Ph)", hint: "Bank account number" },
];

const fromView = (c: PaymentChannelView): Row => ({
  key: c.id,
  id: c.id,
  kind: c.kind,
  label: c.label,
  account_name: c.account_name,
  account_number: c.account_number,
  qr_src: c.qr_src,
  qr: c.qr_src ? "keep" : "",
  enabled: c.enabled,
});

/** Shrinks a photo or screenshot to at most 640 px a side, as PNG. */
async function toQrDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("That file isn't an image we can read."));
      i.src = url;
    });
    const scale = Math.min(1, 640 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let out = canvas.toDataURL("image/png");
    // A busy screenshot compresses badly as PNG; JPEG keeps it small.
    if (out.length > 900_000) out = canvas.toDataURL("image/jpeg", 0.85);
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Chrome and Edge can read QR codes; elsewhere we skip the check. */
async function looksLikeQr(dataUrl: string): Promise<boolean | null> {
  const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (s: ImageBitmapSource) => Promise<unknown[]> } }).BarcodeDetector;
  if (!BD) return null;
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const found = await new BD({ formats: ["qr_code"] }).detect(img);
    return found.length > 0;
  } catch {
    return null;
  }
}

export function PaymentChannelsEditor({ initial }: { initial: PaymentChannelView[] }) {
  const [rows, setRows] = React.useState<Row[]>(() => initial.map(fromView));
  const [saving, setSaving] = React.useState(false);
  const [status, setStatus] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = React.useState(false);

  const update = (key: string, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setDirty(true);
    setStatus(null);
  };

  const move = (i: number, d: -1 | 1) => {
    setRows((rs) => {
      const j = i + d;
      if (j < 0 || j >= rs.length) return rs;
      const next = rs.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setDirty(true);
  };

  const add = () => {
    setRows((rs) => [
      ...rs,
      {
        key: `new-${Date.now()}`,
        kind: "bank_transfer",
        label: "",
        account_name: "",
        account_number: "",
        qr_src: null,
        qr: "",
        enabled: true,
      },
    ]);
    setDirty(true);
  };

  const remove = (key: string) => {
    setRows((rs) => rs.filter((r) => r.key !== key));
    setDirty(true);
  };

  async function pickQr(key: string, file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      update(key, { qrWarning: "Use a PNG, JPG or WebP image of the QR code." });
      return;
    }
    try {
      const dataUrl = await toQrDataUrl(file);
      const isQr = await looksLikeQr(dataUrl);
      update(key, {
        qr: dataUrl,
        qr_src: dataUrl,
        qrWarning:
          isQr === false
            ? "We couldn't find a QR code in that picture. Check it's the right image before saving."
            : undefined,
      });
    } catch (e) {
      update(key, { qrWarning: e instanceof Error ? e.message : "Couldn't read that image." });
    }
  }

  async function save() {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/finance/payment-channels", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channels: rows.map((r) => ({
            id: r.id,
            kind: r.kind,
            label: r.label,
            account_name: r.account_name,
            account_number: r.account_number,
            qr: r.qr,
            enabled: r.enabled,
          })),
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j?.error ?? "Couldn't save. Please try again.");
      setRows((j.channels as PaymentChannelView[]).map(fromView));
      setDirty(false);
      setStatus({ ok: true, text: "Saved. Customers see these methods the next time they open Pay now." });
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : "Couldn't save." });
    } finally {
      setSaving(false);
    }
  }

  const onCount = rows.filter((r) => r.enabled).length;

  return (
    <div className="space-y-4">
      {rows.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-cocoa-700/20 bg-bone-50 p-6 text-sm text-ink-400">
          No payment methods yet. Add one so customers can pay their invoices online.
        </p>
      ) : null}

      {rows.map((r, i) => {
        const kind = KINDS.find((k) => k.id === r.kind)!;
        return (
          <section
            key={r.key}
            aria-label={r.label || "New payment method"}
            className={cn(
              "rounded-3xl border bg-bone-50 p-5 shadow-soft sm:p-6",
              r.enabled ? "border-cocoa-700/10" : "border-dashed border-cocoa-700/20 opacity-80",
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-maroon-50 text-xs font-semibold text-maroon-800">
                  {i + 1}
                </span>
                <h2 className="font-display text-lg text-ink-900">{r.label || "New payment method"}</h2>
                {!r.enabled ? (
                  <span className="rounded-full bg-bone-100 px-2 py-0.5 text-[0.58rem] font-bold uppercase tracking-[0.14em] text-ink-400">
                    Off
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-1">
                <label className="mr-2 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-700">
                  <input
                    type="checkbox"
                    checked={r.enabled}
                    onChange={(e) => update(r.key, { enabled: e.target.checked })}
                    className="h-4 w-4 accent-maroon-800"
                  />
                  Show to customers
                </label>
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label="Move up"
                  className="grid h-8 w-8 place-items-center rounded-full bg-bone-100 text-ink-700 transition hover:bg-bone-200 disabled:opacity-30"
                >
                  <IconChevronDown className="h-4 w-4 rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === rows.length - 1}
                  aria-label="Move down"
                  className="grid h-8 w-8 place-items-center rounded-full bg-bone-100 text-ink-700 transition hover:bg-bone-200 disabled:opacity-30"
                >
                  <IconChevronDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(r.key)}
                  aria-label={`Remove ${r.label || "this method"}`}
                  className="grid h-8 w-8 place-items-center rounded-full bg-bone-100 text-maroon-800 transition hover:bg-maroon-50"
                >
                  <IconClose className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,1fr)_12rem]">
              <div className="grid min-w-0 content-start gap-3 sm:grid-cols-2">
                <Labelled label="Type">
                  <select
                    value={r.kind}
                    onChange={(e) => update(r.key, { kind: e.target.value as PaymentChannelKind })}
                    className={inputCls}
                  >
                    {KINDS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </Labelled>
                <Labelled label="Name customers see">
                  <input
                    value={r.label}
                    onChange={(e) => update(r.key, { label: e.target.value })}
                    placeholder={r.kind === "bank_transfer" ? "e.g. BPI" : kind.label}
                    maxLength={40}
                    className={inputCls}
                  />
                </Labelled>
                <Labelled label="Account name">
                  <input
                    value={r.account_name}
                    onChange={(e) => update(r.key, { account_name: e.target.value })}
                    placeholder="As the app shows it"
                    maxLength={80}
                    className={inputCls}
                  />
                </Labelled>
                <Labelled label={r.kind === "bank_transfer" ? "Account number" : "Mobile number"}>
                  <input
                    value={r.account_number}
                    onChange={(e) => update(r.key, { account_number: e.target.value })}
                    placeholder={kind.hint}
                    maxLength={40}
                    inputMode="numeric"
                    className={cn(inputCls, "font-mono")}
                  />
                </Labelled>
              </div>

              <div className="min-w-0">
                <p className="text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-ink-400">QR code</p>
                <div className="mt-1.5 grid aspect-square place-items-center overflow-hidden rounded-2xl border border-cocoa-700/10 bg-white">
                  {r.qr_src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.qr_src} alt={`${r.label} QR code`} className="h-full w-full object-contain p-2" />
                  ) : (
                    <span className="px-4 text-center text-xs text-ink-400">No QR yet. Customers copy the number instead.</span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <label className="cursor-pointer rounded-full bg-maroon-50 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-maroon-800 transition hover:bg-maroon-100">
                    {r.qr_src ? "Replace" : "Upload QR"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        pickQr(r.key, e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {r.qr_src ? (
                    <button
                      type="button"
                      onClick={() => update(r.key, { qr: "", qr_src: null, qrWarning: undefined })}
                      className="rounded-full bg-bone-100 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink-700 transition hover:bg-bone-200"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                {r.qrWarning ? <p className="mt-2 text-xs text-maroon-800">{r.qrWarning}</p> : null}
              </div>
            </div>
          </section>
        );
      })}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-cocoa-700/10 bg-bone-50/70 p-4">
        <button type="button" onClick={add} className="btn-ghost text-xs" disabled={rows.length >= 12}>
          <IconPlus className="h-3.5 w-3.5" /> Add a payment method
        </button>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-ink-400">
            {onCount === 0
              ? "Every method is off: customers can't pay online."
              : `${onCount} shown to customers`}
          </p>
          <button
            type="button"
            onClick={save}
            disabled={saving || !dirty}
            className="btn-primary text-xs disabled:opacity-50"
          >
            {saving ? "Saving…" : (
              <>
                <IconCheck className="h-3.5 w-3.5" /> Save changes
              </>
            )}
          </button>
        </div>
      </div>
      {status ? (
        <p role="status" className={cn("text-sm font-medium", status.ok ? "text-maroon-800" : "text-maroon-900")}>
          {status.text}
        </p>
      ) : null}
    </div>
  );
}

const inputCls =
  "w-full rounded-xl border border-cocoa-700/15 bg-white px-3 py-2 text-sm text-ink-900 outline-none focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10";

function Labelled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-ink-400">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
