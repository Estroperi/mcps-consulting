"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  IconClose,
  IconCheck,
  IconArrowRight,
  IconArrowUpRight,
  IconSparkle,
  IconShield,
  IconClock,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";
import { site } from "@/lib/site";
import type { PaymentChannelKind, PaymentChannelView } from "@/lib/db/store";

export type PaymentMethod = PaymentChannelKind;

export type PaymentSubmission = {
  channel_id: string;
  method: PaymentMethod;
  reference: string;
};

/* The accounts customers pay into are the accountant's list on Finance >
   Payment methods: any number of GCash, Maya and bank (InstaPay / QR Ph)
   accounts, each with its own QR code (client, 24 November 2026:
   "multiple QR payments"). */
const ACCENT: Record<PaymentMethod, string> = {
  gcash: "from-[#0070ff] to-[#0046aa]",
  maya: "from-[#00c2a8] to-[#005f4e]",
  bank_transfer: "from-maroon-700 to-maroon-900",
};
const KIND_NOTE: Record<PaymentMethod, string> = {
  gcash: "e-wallet",
  maya: "e-wallet",
  bank_transfer: "bank · InstaPay",
};

/** "₱336,000.00" — centavos kept, since invoices carry VAT. */
function peso(n: number): string {
  return `₱${n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface PaymentModalProps {
  open: boolean;
  amount: number;
  /** The methods the accountant has switched on, in their order. */
  channels: PaymentChannelView[];
  /** What the customer is paying for — course title, session summary, … */
  itemLabel: string;
  onClose: () => void;
  onSubmit: (submission: PaymentSubmission) => void | Promise<void>;
}

/**
 * GCash / Maya / bank pay sheet for an issued invoice (My Profile →
 * Project and Billing).
 *
 * Two steps:
 *   1. "pay"     — pick an account, scan its QR or copy the number, send.
 *   2. "confirm" — paste the transaction reference from the receipt.
 *
 * On submit we hand { channel_id, method, reference } up to the caller, which
 * records the payment. It auto-verifies on submission — finance reviews
 * the ledger afterwards rather than gating access.
 * This mirrors how almost every Filipino SME actually collects payment.
 */
export function PaymentModal({
  open,
  amount,
  channels,
  itemLabel,
  onClose,
  onSubmit,
}: PaymentModalProps) {
  const [method, setMethod] = React.useState<string>(channels[0]?.id ?? "");
  const [step, setStep] = React.useState<"pay" | "confirm">("pay");
  const [reference, setReference] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setMethod(channels[0]?.id ?? "");
      setStep("pay");
      setReference("");
      setSubmitting(false);
      setError(null);
      setCopied(false);
    }
  }, [open, channels]);

  /* Rendered straight onto <body>. Inside the page it sat under the
     Reveal sections, whose transforms make "position: fixed" fixed to
     them rather than to the screen — so scrolling carried the sheet away
     and the curriculum painted over it. */
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  // The page behind stays put while the sheet is open.
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const active = channels.find((m) => m.id === method) ?? channels[0];
  const isBank = active?.kind === "bank_transfer";

  async function copyNumber() {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(active.account_number.replace(/\s/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the number is visible anyway */
    }
  }

  async function handleSubmit() {
    if (!active) return;
    const ref = reference.trim();
    if (ref.length < 6) {
      setError("Enter the reference number from your receipt (min 6 characters).");
      return;
    }
    if (!/^[A-Za-z0-9-]+$/.test(ref)) {
      setError("Reference can only contain letters, numbers, and dashes.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ channel_id: active.id, method: active.kind, reference: ref });
    } catch (e) {
      // The server's own reason ("already settled", a bad reference…),
      // not a generic line.
      setError(e instanceof Error && e.message && e.message !== "failed" ? e.message : "We couldn't record that payment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-end justify-center overflow-y-auto overscroll-contain bg-ink-900/40 p-4 backdrop-blur-sm sm:items-center"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            className="relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl bg-cream-50 shadow-glow"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-bone-100 text-ink-400 transition hover:text-ink-900"
            >
              <IconClose className="h-4 w-4" />
            </button>

            {/* Header */}
            <div className="px-7 pt-7 pb-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
                <IconShield className="h-3 w-3" />{" "}
                {channels.length
                  ? `Pay by ${channels.length > 1 ? `${channels.slice(0, -1).map((c) => c.label).join(", ")} or ${channels[channels.length - 1].label}` : channels[0].label}`
                  : "Pay this invoice"}
              </span>
              {/* Step indicator */}
              <div className="mt-4 flex items-center gap-2 text-[0.6rem] font-semibold uppercase tracking-[0.18em]">
                <StepDot active={step === "pay"} done={step === "confirm"} label="1 · Pay" />
                <span className="h-px flex-1 bg-cocoa-700/15" />
                <StepDot active={step === "confirm"} label="2 · Confirm" />
              </div>
            </div>

            {/* Amount summary — always visible */}
            <div className="px-7 pt-4">
              <div className="flex items-center justify-between rounded-2xl bg-bone-50 px-4 py-3 ring-1 ring-cocoa-700/8">
                <div className="min-w-0">
                  <p className="text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
                    Amount due
                  </p>
                  <p className="line-clamp-1 text-xs text-ink-400">{itemLabel}</p>
                </div>
                <p className="font-display text-2xl tabular-nums text-ink-900">{peso(amount)}</p>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {!active ? (
                <div key="none" className="px-7 py-6 text-sm leading-relaxed text-ink-700">
                  <p>
                    Online payment isn&rsquo;t set up yet. Please contact MCPS at{" "}
                    <a href={`mailto:${site.email}`} className="font-medium text-maroon-800 underline">
                      {site.email}
                    </a>{" "}
                    for the payment details.
                  </p>
                </div>
              ) : step === "pay" ? (
                <motion.div
                  key="pay"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.18 }}
                >
                  {/* Method picker: every account the accountant switched on */}
                  <div className="px-7 pt-4">
                    <p className="mb-2 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
                      Choose where to send it
                    </p>
                    <div className={cn("grid gap-2", channels.length > 2 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2")}>
                      {channels.map((m) => {
                        const isActive = active.id === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => setMethod(m.id)}
                            className={cn(
                              "min-w-0 rounded-2xl border p-3 text-left transition",
                              isActive
                                ? `border-transparent bg-gradient-to-br ${ACCENT[m.kind]} text-cream-50 shadow-soft`
                                : "border-ink-900/10 hover:border-maroon-700/40",
                            )}
                          >
                            <p className={cn("truncate font-display text-base", isActive && "text-cream-50")}>
                              {m.label}
                            </p>
                            <p
                              className={cn(
                                "mt-0.5 text-[0.6rem] uppercase tracking-[0.16em]",
                                isActive ? "text-cream-50/80" : "text-ink-400",
                              )}
                            >
                              {KIND_NOTE[m.kind]}
                              {m.qr_src ? " · QR" : ""}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* QR + account */}
                  <div className="px-7 py-5">
                    <div className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-5">
                      {active.qr_src ? (
                        <div className="mb-4 rounded-2xl bg-white p-4 text-center">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            key={active.qr_src}
                            src={active.qr_src}
                            alt={`${active.label} QR code`}
                            className="mx-auto h-52 w-52 object-contain"
                          />
                          {/* On a phone they can't scan their own screen: save it,
                              then upload it in the app's Scan QR screen. */}
                          <a
                            href={active.qr_src}
                            download={`${active.label}-QR`}
                            className="mt-2 inline-flex items-center gap-1 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-maroon-800 underline-grow"
                          >
                            Save QR image
                            <IconArrowUpRight className="h-3 w-3" />
                          </a>
                        </div>
                      ) : null}

                      <div className="space-y-2.5">
                        {active.account_name ? <Field label="Account name" value={active.account_name} /> : null}
                        <div className="flex items-end justify-between gap-3">
                          <Field
                            label={isBank ? `${active.label} account number` : `${active.label} number`}
                            value={active.account_number}
                            mono
                          />
                          <button
                            type="button"
                            onClick={copyNumber}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-maroon-50 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-maroon-800 transition hover:bg-maroon-100"
                          >
                            {copied ? (
                              <>
                                <IconCheck className="h-3 w-3" /> Copied
                              </>
                            ) : (
                              "Copy"
                            )}
                          </button>
                        </div>
                      </div>

                      <ol className="mt-4 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-ink-700">
                        {isBank ? (
                          <li>
                            Open your bank or e-wallet app and choose {active.qr_src ? "Scan QR (QR Ph) or " : ""}
                            Send via InstaPay to {active.label}.
                          </li>
                        ) : (
                          <li>
                            Open {active.label} and choose {active.qr_src ? "Scan QR or " : ""}Send Money.
                          </li>
                        )}
                        <li>
                          Send exactly <span className="font-semibold text-ink-900">{peso(amount)}</span>
                          {active.qr_src ? "" : " to the number above"}.
                        </li>
                        <li>Keep the receipt screen open: you&rsquo;ll need its reference number next.</li>
                      </ol>
                    </div>
                  </div>

                  <div className="border-t border-cocoa-700/10 bg-bone-50/60 px-7 py-5">
                    <button
                      type="button"
                      onClick={() => setStep("confirm")}
                      className="btn-primary w-full justify-center"
                    >
                      I&rsquo;ve sent it — next
                      <IconArrowRight />
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="confirm"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="px-7 py-5">
                    <h2 className="font-display text-xl text-ink-900">
                      Drop your reference number.
                    </h2>
                    <p className="mt-1 text-sm text-ink-400">
                      It&rsquo;s on your {isBank ? "transfer" : active.label} receipt — usually labelled
                      &ldquo;Ref No.&rdquo; or &ldquo;Reference&rdquo;. We use it to match your payment.
                    </p>

                    <label className="mt-5 block text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
                      {active.label} reference number
                    </label>
                    <input
                      type="text"
                      inputMode="text"
                      autoFocus
                      value={reference}
                      onChange={(e) => {
                        setReference(e.target.value.toUpperCase());
                        if (error) setError(null);
                      }}
                      onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                      placeholder="e.g. 7F2K9Q4M"
                      className="mt-2 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-3 font-mono text-sm tracking-wider outline-none focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
                    />

                    {error ? (
                      <p className="mt-2 text-xs text-maroon-800">{error}</p>
                    ) : (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-400">
                        <IconClock className="h-3.5 w-3.5" />
                        Your receipt is issued straight away. MCPS checks each
                        reference against its {active.label} statement.
                      </p>
                    )}
                  </div>

                  <div className="border-t border-cocoa-700/10 bg-bone-50/60 px-7 py-5">
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={submitting}
                      className="btn-primary w-full justify-center disabled:opacity-60"
                    >
                      {submitting ? (
                        "Submitting…"
                      ) : (
                        <>
                          <IconCheck className="h-4 w-4" />
                          Submit payment
                          <IconArrowUpRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep("pay")}
                      disabled={submitting}
                      className="mt-2 w-full text-center text-[0.7rem] uppercase tracking-[0.22em] text-ink-400 transition hover:text-maroon-800 disabled:opacity-50"
                    >
                      ← Back to payment details
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

function StepDot({
  active,
  done,
  label,
}: {
  active: boolean;
  done?: boolean;
  label: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition",
        active
          ? "bg-maroon-800 text-cream-50"
          : done
            ? "bg-maroon-50 text-maroon-800"
            : "bg-bone-100 text-ink-400",
      )}
    >
      {done ? <IconCheck className="h-3 w-3" /> : null}
      {label}
    </span>
  );
}

function Field({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
        {label}
      </p>
      <p className={cn("text-sm font-medium text-ink-900", mono && "font-mono tracking-wide")}>
        {value}
      </p>
    </div>
  );
}
