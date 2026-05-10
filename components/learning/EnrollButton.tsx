"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { IconArrowRight, IconCheck, IconLightning } from "@/components/icons/Icon";
import { type Course } from "@/data/courses";
import { PaymentModal } from "./PaymentModal";

interface EnrollButtonProps {
  course: Course;
}

/**
 * Enroll/checkout flow.
 *  - Free courses: enrolls immediately (after auth gate).
 *  - Premium courses: shows the GCash/Maya payment sheet first; on
 *    "I've sent the payment", we hit /api/learning/enroll the same way.
 */
export function EnrollButton({ course }: EnrollButtonProps) {
  const router = useRouter();
  const [enrolled, setEnrolled] = React.useState(false);
  const [status, setStatus] = React.useState<"idle" | "loading" | "ok" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);
  const [payOpen, setPayOpen] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/learning/enroll?course_id=${encodeURIComponent(course.id)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((j) => !cancelled && j?.ok && setEnrolled(Boolean(j.enrolled)))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [course.id]);

  async function performEnroll(): Promise<"ok" | "auth" | "err"> {
    setStatus("loading");
    setError(null);
    try {
      const res = await fetch("/api/learning/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course_id: course.id }),
      });
      const j = await res.json().catch(() => ({}));

      if (res.status === 401 && j?.redirect) {
        router.push(j.redirect);
        return "auth";
      }
      if (res.ok && j.ok) {
        setEnrolled(true);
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
    if (course.tier === "premium") {
      setPayOpen(true);
      return;
    }
    void performEnroll();
  }

  async function handlePayConfirm() {
    const result = await performEnroll();
    if (result === "ok") setPayOpen(false);
  }

  if (enrolled) {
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

  const isPremium = course.tier === "premium";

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
          `Enroll for ₱${course.price?.toLocaleString()}`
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
          Pay via GCash or Maya. Lifetime access — no subscription.
        </p>
      ) : null}

      {isPremium ? (
        <PaymentModal
          open={payOpen}
          amount={course.price ?? 0}
          courseTitle={course.title}
          onClose={() => setPayOpen(false)}
          onConfirm={handlePayConfirm}
        />
      ) : null}
    </div>
  );
}
