"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { IconArrowUpRight, IconCheck, IconClose } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-maroon-700/30 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50";

function peso(n: number): string {
  return "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

type Checkout = { id: string; url: string; qr: string; amount: number; test: boolean };
type Phase =
  | { kind: "opening" }
  | { kind: "waiting"; checkout: Checkout }
  | { kind: "paid"; checkout: Checkout; receipt_href: string }
  | { kind: "expired" }
  | { kind: "error"; error: string };

/**
 * Pay an invoice online through Xendit (GCash, Maya, online banking or card). Opens a checkout,
 * shows its link and a QR of the link (to pay on a phone), and checks
 * every few seconds until Xendit says it's paid.
 */
export function OnlinePaySheet({
  open,
  invoiceId,
  installmentId,
  itemLabel,
  onClose,
  onPaid,
}: {
  open: boolean;
  invoiceId: string;
  installmentId?: string;
  itemLabel: string;
  onClose: () => void;
  onPaid: (receiptHref: string) => void;
}) {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const [phase, setPhase] = React.useState<Phase>({ kind: "opening" });
  const boxRef = React.useRef<HTMLDivElement>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const ids = React.useId();

  // What this sheet is paying for, fixed when it opens: once a payment
  // lands, the page refreshes and the card's "next amount due" moves on
  // to the following instalment, which must not start a new checkout.
  const target = React.useRef({ invoiceId, installmentId, itemLabel });
  if (!open) target.current = { invoiceId, installmentId, itemLabel };

  const start = React.useCallback(async () => {
    setPhase({ kind: "opening" });
    try {
      const res = await fetch("/api/payments/xendit/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_id: target.current.invoiceId,
          installment_id: target.current.installmentId,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j?.error ?? "Couldn't open the payment page.");
      setPhase({ kind: "waiting", checkout: j as Checkout });
    } catch (e) {
      setPhase({ kind: "error", error: e instanceof Error ? e.message : "Couldn't open the payment page." });
    }
  }, []);

  // Open: start a checkout, lock the page, remember focus.
  React.useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    void start();
    return () => {
      document.body.style.overflow = prev;
      back?.focus?.();
    };
  }, [open, start]);

  // Each new screen: move focus to its heading.
  React.useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => headingRef.current?.focus(), 120);
    return () => window.clearTimeout(t);
  }, [open, phase.kind]);

  // While waiting: ask every 3 seconds whether it's paid.
  React.useEffect(() => {
    if (!open || phase.kind !== "waiting") return;
    const checkout = phase.checkout;
    let stop = false;
    const tick = async () => {
      try {
        const res = await fetch(`/api/payments/xendit/status?id=${encodeURIComponent(checkout.id)}`, { cache: "no-store" });
        const j = await res.json().catch(() => ({}));
        if (stop) return;
        if (j.state === "paid") {
          setPhase({ kind: "paid", checkout, receipt_href: j.receipt_href });
          onPaid(j.receipt_href);
        } else if (j.state === "expired") setPhase({ kind: "expired" });
        else if (j.state === "error") setPhase({ kind: "error", error: j.error ?? "Something went wrong." });
      } catch {
        /* offline for a moment: try again on the next tick */
      }
    };
    const iv = window.setInterval(tick, 3000);
    return () => {
      stop = true;
      window.clearInterval(iv);
    };
  }, [open, phase, onPaid]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !boxRef.current) return;
    const f = Array.from(
      boxRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), [tabindex='-1'][data-heading]"),
    ).filter((el) => el.tabIndex >= 0);
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  if (!mounted) return null;
  const label = target.current.itemLabel;
  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-end justify-center bg-ink-900/50 p-3 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            ref={boxRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${ids}-t`}
            onKeyDown={onKeyDown}
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-cream-50 shadow-glow"
          >
            <span id={`${ids}-t`} className="sr-only">
              Pay {label} online
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={cn("absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full text-ink-700 hover:bg-bone-100", FOCUS)}
            >
              <IconClose className="h-5 w-5" aria-hidden />
            </button>

            <div className="px-6 pb-6 pt-7 sm:px-7" aria-live="polite">
              {phase.kind === "opening" ? (
                <>
                  <h2 ref={headingRef} tabIndex={-1} data-heading className="font-display text-2xl text-ink-900 outline-none">
                    Opening the payment page…
                  </h2>
                  <div className="mx-auto mt-6 h-48 w-48 animate-pulse rounded-2xl bg-bone-100" aria-hidden />
                </>
              ) : phase.kind === "waiting" ? (
                <>
                  <h2 ref={headingRef} tabIndex={-1} data-heading className="pr-10 font-display text-2xl text-ink-900 outline-none">
                    Pay {peso(phase.checkout.amount)}
                  </h2>
                  <p className="mt-1 text-sm text-ink-700">{label} · GCash, Maya, online banking or card</p>
                  {phase.checkout.test ? (
                    <p className="mt-3 rounded-2xl bg-gold-500/20 px-4 py-2 text-xs font-medium text-cocoa-900">
                      Test mode: no real money is charged.
                    </p>
                  ) : null}

                  <a
                    href={phase.checkout.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn("btn-primary mt-5 w-full justify-center", FOCUS)}
                  >
                    Open payment page
                    <IconArrowUpRight className="h-4 w-4" aria-hidden />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>

                  <div className="mt-6 flex flex-col items-center rounded-2xl border border-cocoa-700/10 bg-white p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={phase.checkout.qr}
                      alt="QR code that opens the payment page on your phone"
                      width={192}
                      height={192}
                      className="h-48 w-48"
                    />
                    <p className="mt-2 text-sm font-medium text-ink-900">Or scan to pay on your phone</p>
                  </div>

                  <p className="mt-5 flex items-center justify-center gap-2 text-sm text-ink-700">
                    <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-gold-500" />
                    Waiting for your payment…
                  </p>
                </>
              ) : phase.kind === "paid" ? (
                <div className="text-center">
                  <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-800 text-cream-50">
                    <IconCheck className="h-7 w-7" aria-hidden />
                  </span>
                  <h2 ref={headingRef} tabIndex={-1} data-heading className="mt-4 font-display text-2xl text-ink-900 outline-none">
                    Payment received.
                  </h2>
                  <p className="mt-1 text-sm text-ink-700">{peso(phase.checkout.amount)} · {label}</p>
                  <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
                    <Link href={phase.receipt_href} className={cn("btn-primary justify-center", FOCUS)}>
                      View receipt
                    </Link>
                    <button type="button" onClick={onClose} className={cn("btn-ghost justify-center", FOCUS)}>
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <h2 ref={headingRef} tabIndex={-1} data-heading className="pr-10 font-display text-2xl text-ink-900 outline-none">
                    {phase.kind === "expired" ? "This payment page expired." : "Couldn't open the payment page."}
                  </h2>
                  {phase.kind === "error" ? (
                    <p role="alert" className="mt-3 rounded-2xl bg-maroon-50 px-4 py-3 text-sm text-maroon-900">
                      {phase.error}
                    </p>
                  ) : null}
                  <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
                    <button type="button" onClick={onClose} className={cn("btn-ghost justify-center", FOCUS)}>
                      Close
                    </button>
                    <button type="button" onClick={() => void start()} className={cn("btn-primary justify-center", FOCUS)}>
                      Try again
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
