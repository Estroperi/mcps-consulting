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

export type PaymentMethod = "gcash" | "maya";

export type PaymentSubmission = {
  method: PaymentMethod;
  reference: string;
};

const ACCOUNT_NAME = "MCPS Consulting Inc.";

const methods: Array<{
  id: PaymentMethod;
  label: string;
  number: string;
  accent: string;
}> = [
  {
    id: "gcash",
    label: "GCash",
    number: "0917 555 0144",
    accent: "from-[#0070ff] to-[#0046aa]",
  },
  {
    id: "maya",
    label: "Maya",
    number: "0917 555 0144",
    accent: "from-[#00c2a8] to-[#005f4e]",
  },
];

interface PaymentModalProps {
  open: boolean;
  amount: number;
  /** What the customer is paying for — course title, session summary, … */
  itemLabel: string;
  onClose: () => void;
  onSubmit: (submission: PaymentSubmission) => void | Promise<void>;
}

/**
 * GCash / Maya manual-checkout sheet — shared by the Learning Hub
 * (premium course unlock) and the scheduling flow (paid sessions).
 *
 * Two steps:
 *   1. "pay"     — pick a wallet, scan/copy the number, send the money.
 *   2. "confirm" — paste the transaction reference from the receipt.
 *
 * On submit we hand the { method, reference } up to the caller, which
 * records the payment. It auto-verifies on submission — finance reviews
 * the ledger afterwards rather than gating access.
 * This mirrors how almost every Filipino SME actually collects payment.
 */
export function PaymentModal({
  open,
  amount,
  itemLabel,
  onClose,
  onSubmit,
}: PaymentModalProps) {
  const [method, setMethod] = React.useState<PaymentMethod>("gcash");
  const [step, setStep] = React.useState<"pay" | "confirm">("pay");
  const [reference, setReference] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!open) {
      setMethod("gcash");
      setStep("pay");
      setReference("");
      setSubmitting(false);
      setError(null);
      setCopied(false);
    }
  }, [open]);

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

  const active = methods.find((m) => m.id === method)!;

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(active.number.replace(/\s/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the number is visible anyway */
    }
  }

  async function handleSubmit() {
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
      await onSubmit({ method, reference: ref });
    } catch {
      setError("Something went wrong. Please try again.");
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
                <IconShield className="h-3 w-3" /> Secure checkout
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
                <p className="font-display text-2xl text-ink-900">
                  ₱{amount.toLocaleString()}
                </p>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {step === "pay" ? (
                <motion.div
                  key="pay"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.18 }}
                >
                  {/* Method picker */}
                  <div className="px-7 pt-4">
                    <div className="grid grid-cols-2 gap-2">
                      {methods.map((m) => {
                        const isActive = method === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setMethod(m.id)}
                            className={cn(
                              "rounded-2xl border p-3 text-left transition",
                              isActive
                                ? `border-transparent bg-gradient-to-br ${m.accent} text-cream-50 shadow-soft`
                                : "border-ink-900/10 hover:border-maroon-700/40",
                            )}
                          >
                            <p className={cn("font-display text-base", isActive && "text-cream-50")}>
                              {m.label}
                            </p>
                            <p
                              className={cn(
                                "mt-0.5 text-[0.65rem] uppercase tracking-[0.18em]",
                                isActive ? "text-cream-50/80" : "text-ink-400",
                              )}
                            >
                              e-wallet
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* QR + account */}
                  <div className="px-7 py-5">
                    <div className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-5">
                      <div className="grid place-items-center rounded-2xl bg-white p-5">
                        <FauxQR method={method} />
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <Field label="Account name" value={ACCOUNT_NAME} />
                        <div className="flex items-end justify-between gap-3">
                          <Field label={`${active.label} number`} value={active.number} mono />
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

                      <p className="mt-4 text-xs leading-relaxed text-ink-400">
                        Open {active.label}, send{" "}
                        <span className="font-medium text-ink-900">
                          ₱{amount.toLocaleString()}
                        </span>{" "}
                        to the number above, then come back with your receipt.
                      </p>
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
                      It&rsquo;s on your {active.label} receipt — usually labelled
                      &ldquo;Ref No.&rdquo;. We use it to match your payment.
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
                        Access unlocks straight away. Keep your receipt — we
                        reconcile references against our statements.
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
                          Confirm payment &amp; unlock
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

/**
 * A QR-shaped pattern for the demo. Generated deterministically from the
 * method name so the visual is stable and "scannable-looking" without
 * pulling in a QR encoder dependency. Real QR happens at integration time.
 */
function FauxQR({ method }: { method: PaymentMethod }) {
  const SIZE = 21;
  const seedStr = `mcps-pay-${method}`;
  const cells = React.useMemo(() => buildCells(SIZE, seedStr), [seedStr]);
  const accent = method === "gcash" ? "#0070ff" : "#00a896";

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="h-40 w-40"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`${method.toUpperCase()} payment QR`}
    >
      <rect width={SIZE} height={SIZE} fill="white" />
      {cells.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width={1} height={1} fill="#1a1a1a" />
      ))}
      {/* finder squares */}
      {[
        [0, 0],
        [SIZE - 7, 0],
        [0, SIZE - 7],
      ].map(([fx, fy], i) => (
        <g key={`f-${i}`}>
          <rect x={fx} y={fy} width={7} height={7} fill="#1a1a1a" />
          <rect x={fx + 1} y={fy + 1} width={5} height={5} fill="white" />
          <rect x={fx + 2} y={fy + 2} width={3} height={3} fill={accent} />
        </g>
      ))}
    </svg>
  );
}

function buildCells(size: number, seed: string): Array<[number, number]> {
  // Tiny deterministic PRNG based on the seed string.
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 1000) / 1000;
  };

  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) ||
    (x >= size - 7 && y < 7) ||
    (x < 7 && y >= size - 7);

  const cells: Array<[number, number]> = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y)) continue;
      if (rand() > 0.55) cells.push([x, y]);
    }
  }
  return cells;
}
