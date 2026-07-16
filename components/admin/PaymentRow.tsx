"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { type Payment, type PaymentStatus } from "@/lib/db/store";
import { cn } from "@/lib/utils";
import { IconCheck, IconClose, IconClock, IconArrowRight } from "@/components/icons/Icon";

const statusStyle: Record<PaymentStatus, string> = {
  pending: "bg-gold-500/15 text-cocoa-900 ring-gold-500/30",
  verified: "bg-maroon-50 text-maroon-800 ring-maroon-700/20",
  rejected: "bg-cocoa-900 text-cream-50",
  refunded: "bg-bone-100 text-cocoa-700 ring-cocoa-700/10",
};

const methodStyle: Record<string, string> = {
  gcash: "bg-[#0070ff]/10 text-[#0046aa]",
  maya: "bg-[#00c2a8]/15 text-[#00695b]",
  bank_transfer: "bg-bone-100 text-cocoa-700",
  other: "bg-bone-100 text-cocoa-700",
};

export function PaymentRow({ payment }: { payment: Payment }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<null | PaymentStatus>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function setStatus(status: PaymentStatus) {
    setBusy(status);
    setError(null);
    try {
      const res = await fetch(`/api/admin/payments/${payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        setError(j?.error ?? "Update failed");
        setBusy(null);
        return;
      }
      router.refresh();
      setBusy(null);
    } catch {
      setError("Network error");
      setBusy(null);
    }
  }

  const when = new Date(payment.created_at).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <article className="rounded-2xl border border-cocoa-700/8 bg-bone-50 p-5 transition-shadow hover:shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
                methodStyle[payment.method] ?? methodStyle.other,
              )}
            >
              {payment.method === "bank_transfer" ? "Bank" : payment.method}
            </span>
            <span className="font-mono text-xs text-ink-400">
              Ref {payment.reference}
            </span>
          </div>
          <p className="mt-1.5 font-display text-lg text-ink-900">
            {payment.description ?? payment.course_id ?? "Payment"}
          </p>
          <p className="text-xs text-ink-400">
            {payment.payer_name ?? "Guest"}
            {payment.payer_email ? ` · ${payment.payer_email}` : ""}
          </p>
          <p className="mt-0.5 text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
            Submitted {when}
            {payment.reviewed_by ? ` · reviewed by ${payment.reviewed_by}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-right">
          <p className="font-display text-xl text-ink-900">
            ₱{payment.amount.toLocaleString()}
          </p>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] ring-1",
              statusStyle[payment.status],
            )}
          >
            {payment.status}
          </span>
        </div>
      </div>

      {payment.status === "pending" ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatus("verified")}
            disabled={!!busy}
            className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-1.5 text-xs font-medium text-cream-50 hover:bg-maroon-700 disabled:opacity-50"
          >
            <IconCheck className="h-3.5 w-3.5" />
            {busy === "verified" ? "Verifying…" : "Verify payment"}
          </button>
          <button
            type="button"
            onClick={() => setStatus("rejected")}
            disabled={!!busy}
            className="inline-flex items-center gap-1.5 rounded-full border border-maroon-800 px-4 py-1.5 text-xs font-medium text-maroon-800 hover:bg-maroon-50 disabled:opacity-50"
          >
            <IconClose className="h-3.5 w-3.5" />
            {busy === "rejected" ? "Rejecting…" : "Reject"}
          </button>
          <span className="ml-auto inline-flex items-center gap-1 text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
            <IconClock className="h-3.5 w-3.5" /> Awaiting review
          </span>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {payment.status === "verified" ? (
            <button
              type="button"
              onClick={() => setStatus("refunded")}
              disabled={!!busy}
              className="text-[0.65rem] uppercase tracking-[0.22em] text-ink-400 hover:text-maroon-800 disabled:opacity-50"
            >
              <IconArrowRight className="mr-1 inline-block h-3 w-3 rotate-180" />
              {busy === "refunded" ? "Refunding…" : "Mark refunded"}
            </button>
          ) : null}
          {payment.status === "rejected" ? (
            <button
              type="button"
              onClick={() => setStatus("verified")}
              disabled={!!busy}
              className="text-[0.65rem] uppercase tracking-[0.22em] text-ink-400 hover:text-maroon-800 disabled:opacity-50"
            >
              {busy === "verified" ? "Verifying…" : "Verify after all"}
            </button>
          ) : null}
        </div>
      )}

      <AnimatePresence>
        {error ? (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mt-3 text-xs text-maroon-800"
          >
            {error}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </article>
  );
}
