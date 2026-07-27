"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { IconArrowRight, IconCheck, IconClock, IconLightning } from "@/components/icons/Icon";
import { type Course } from "@/data/courses";
import { PaymentModal, type PaymentSubmission } from "./PaymentModal";

interface EnrollButtonProps {
  course: Course;
}

type PaymentStatus = "pending" | "verified" | "rejected" | "refunded" | null;

/**
 * Enroll/checkout flow.
 *  - Free courses: enroll immediately (after auth gate).
 *  - Premium courses: open the GCash/Maya sheet, collect a reference
 *    number. The payment auto-verifies on submission, so access unlocks
 *    immediately; finance reviews the ledger afterwards.
 */
export function EnrollButton({ course }: EnrollButtonProps) {
  const router = useRouter();
  const [enrolled, setEnrolled] = React.useState(false);
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus>(null);
  const [status, setStatus] = React.useState<"idle" | "loading" | "ok" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [payOpen, setPayOpen] = React.useState(false);

  const isPremium = course.tier === "premium";

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/learning/enroll?course_id=${encodeURIComponent(course.id)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((j) => {
        if (cancelled || !j?.ok) return;
        setEnrolled(Boolean(j.enrolled));
        setPaymentStatus((j.paymentStatus as PaymentStatus) ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [course.id]);

  async function performEnroll(
    payment?: PaymentSubmission,
  ): Promise<"ok" | "auth" | "err"> {
    setStatus("loading");
    setError(null);
    try {
      const res = await fetch("/api/learning/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course_id: course.id, payment }),
      });
      const j = await res.json().catch(() => ({}));

      if (res.status === 401 && j?.redirect) {
        router.push(j.redirect);
        return "auth";
      }
      if (res.ok && j.ok) {
        setEnrolled(true);
        setPaymentStatus((j.paymentStatus as PaymentStatus) ?? null);
        setStatus("ok");
        return "ok";
      }
      setStatus("err");
      setError(j?.error ?? "Could not enroll. Please try again.");
      return "err";
    } catch {
      setStatus("err");
      setError("Network error.");
      return "err";
    }
  }

  function handlePrimary() {
    if (isPremium) {
      setPayOpen(true);
      return;
    }
    void performEnroll();
  }

  async function handlePaySubmit(payment: PaymentSubmission) {
    const result = await performEnroll(payment);
    if (result === "ok") setPayOpen(false);
    else if (result === "err") throw new Error(error ?? "failed");
  }

  // ── Resolved states ───────────────────────────────────────────────
  // Premium + enrolled but awaiting verification.
  if (enrolled && isPremium && paymentStatus === "pending") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="inline-flex items-center gap-2 rounded-full bg-gold-500/15 px-5 py-3 text-sm font-medium text-cocoa-900"
      >
        <IconClock className="h-4 w-4" />
        Payment under review — we&rsquo;ll unlock access shortly.
      </motion.div>
    );
  }

  // Enrolled + access granted (free, or verified premium).
  if (enrolled && (!isPremium || paymentStatus === "verified")) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="inline-flex items-center gap-2 rounded-full bg-maroon-50 px-5 py-3 text-sm font-medium text-maroon-800"
      >
        <IconCheck className="h-4 w-4" />
        You&rsquo;re enrolled. Pick up below ↓
      </motion.div>
    );
  }

  const rejected = paymentStatus === "rejected";

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handlePrimary}
        disabled={status === "loading"}
        className="btn-primary w-full justify-center sm:w-auto"
      >
        {status === "loading" && !payOpen ? (
          "Working…"
        ) : isPremium ? (
          rejected ? (
            "Re-submit payment"
          ) : (
            `Enroll for ₱${course.price?.toLocaleString()}`
          )
        ) : (
          <>
            <IconLightning className="h-4 w-4" />
            Start free
          </>
        )}
        <IconArrowRight />
      </button>

      <AnimatePresence>
        {error && !payOpen ? (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-xs text-maroon-800"
          >
            {error}
          </motion.p>
        ) : null}
      </AnimatePresence>

      {isPremium ? (
        <p className="text-xs text-ink-400">
          {rejected
            ? "Your last reference couldn't be matched. Send again and re-enter the number."
            : "Pay via GCash or Maya. Lifetime access — no subscription."}
        </p>
      ) : null}

      {isPremium ? (
        <PaymentModal
          open={payOpen}
          amount={course.price ?? 0}
          itemLabel={course.title}
          onClose={() => setPayOpen(false)}
          onSubmit={handlePaySubmit}
        />
      ) : null}
    </div>
  );
}
