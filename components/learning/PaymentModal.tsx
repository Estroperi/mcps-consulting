"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { IconClose, IconCheck, IconArrowRight, IconSparkle } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

type PaymentMethod = "gcash" | "maya";

const methods: Array<{ id: PaymentMethod; label: string; tagline: string; accent: string }> = [
  {
    id: "gcash",
    label: "GCash",
    tagline: "0917 555 0144",
    accent: "from-[#0070ff] to-[#0046aa]",
  },
  {
    id: "maya",
    label: "Maya",
    tagline: "0917 555 0144",
    accent: "from-[#00c2a8] to-[#005f4e]",
  },
];

interface PaymentModalProps {
  open: boolean;
  amount: number;
  courseTitle: string;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

/**
 * GCash / Maya payment sheet.
 * Demo flow: pick method → show QR → "I've sent payment" calls onConfirm.
 * Real billing integration is intentionally deferred — this is the
 * pattern customers expect from a Filipino consultancy site.
 */
export function PaymentModal({
  open,
  amount,
  courseTitle,
  onClose,
  onConfirm,
}: PaymentModalProps) {
  const [method, setMethod] = React.useState<PaymentMethod>("gcash");
  const [step, setStep] = React.useState<"choose" | "confirming">("choose");

  React.useEffect(() => {
    if (!open) {
      setMethod("gcash");
      setStep("choose");
    }
  }, [open]);

  async function handleConfirm() {
    setStep("confirming");
    try {
      await onConfirm();
    } finally {
      setStep("choose");
    }
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-end justify-center bg-ink-900/40 p-4 backdrop-blur-sm sm:items-center"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-3xl bg-cream-50 shadow-glow"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-bone-100 text-ink-400 transition hover:text-ink-900"
            >
              <IconClose className="h-4 w-4" />
            </button>

            <div className="px-7 pt-7 pb-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
                <IconSparkle className="h-3 w-3" /> Secure checkout
              </span>
              <h2 className="mt-3 font-display text-2xl text-ink-900">
                Pay with GCash or Maya.
              </h2>
              <p className="mt-1 text-sm text-ink-400">
                Scan the QR or send to the number below. We&rsquo;ll unlock
                lifetime access the moment payment is received.
              </p>
            </div>

            <div className="px-7 pt-4">
              <div className="grid grid-cols-2 gap-2">
                {methods.map((m) => {
                  const active = method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMethod(m.id)}
                      className={cn(
                        "rounded-2xl border p-3 text-left transition",
                        active
                          ? `border-transparent bg-gradient-to-br ${m.accent} text-cream-50 shadow-soft`
                          : "border-ink-900/10 hover:border-maroon-700/40",
                      )}
                    >
                      <p className={cn("font-display text-base", active && "text-cream-50")}>
                        {m.label}
                      </p>
                      <p
                        className={cn(
                          "mt-0.5 text-[0.65rem] uppercase tracking-[0.18em]",
                          active ? "text-cream-50/80" : "text-ink-400",
                        )}
                      >
                        {m.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-7 py-5">
              <div className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-5">
                <div className="flex items-center justify-between">
                  <p className="text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
                    Amount due
                  </p>
                  <p className="font-display text-xl text-ink-900">
                    ₱{amount.toLocaleString()}
                  </p>
                </div>
                <p className="mt-1 line-clamp-1 text-xs text-ink-400">{courseTitle}</p>

                <div className="mt-4 grid place-items-center rounded-2xl bg-white p-5">
                  <FauxQR method={method} />
                </div>

                <p className="mt-3 text-center text-xs text-ink-400">
                  Send payment to{" "}
                  <span className="font-medium text-ink-900">
                    {methods.find((m) => m.id === method)!.tagline}
                  </span>
                </p>
              </div>
            </div>

            <div className="border-t border-cocoa-700/10 bg-bone-50/60 px-7 py-5">
              <button
                type="button"
                onClick={handleConfirm}
                disabled={step === "confirming"}
                className="btn-primary w-full justify-center"
              >
                {step === "confirming" ? (
                  "Activating access…"
                ) : (
                  <>
                    <IconCheck className="h-4 w-4" />
                    I&rsquo;ve sent the payment
                    <IconArrowRight />
                  </>
                )}
              </button>
              <p className="mt-2 text-center text-[0.7rem] text-ink-400">
                Manual confirmation in the demo. Payments verify automatically
                in production.
              </p>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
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
      className="h-44 w-44"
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
