"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { IconArrowRight, IconCheck, IconLightning } from "@/components/icons/Icon";
import { type Course } from "@/data/courses";

interface EnrollButtonProps {
  course: Course;
}

/** Client-side enroll/checkout flow. Redirects to /login if needed. */
export function EnrollButton({ course }: EnrollButtonProps) {
  const router = useRouter();
  const [enrolled, setEnrolled] = React.useState(false);
  const [status, setStatus] = React.useState<"idle" | "loading" | "ok" | "err">("idle");
  const [error, setError] = React.useState<string | null>(null);

  // Check if the current user is already enrolled.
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

  async function handleEnroll() {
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
        return;
      }

      if (res.ok && j.ok) {
        setEnrolled(true);
        setStatus("ok");
        return;
      }

      setStatus("err");
      setError(j?.error ?? "Could not enroll. Please try again.");
    } catch {
      setStatus("err");
      setError("Network error.");
    }
  }

  if (enrolled) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="inline-flex items-center gap-2 rounded-full bg-maroon-50 px-5 py-3 text-sm font-medium text-maroon-800"
      >
        <IconCheck className="h-4 w-4" />
        You're enrolled. Pick up below ↓
      </motion.div>
    );
  }

  const isPremium = course.tier === "premium";

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleEnroll}
        disabled={status === "loading"}
        className="btn-primary w-full justify-center sm:w-auto"
      >
        {status === "loading"
          ? "Working…"
          : isPremium
          ? `Enroll for ₱${course.price?.toLocaleString()}`
          : (
            <>
              <IconLightning className="h-4 w-4" />
              Start free
            </>
          )}
        <IconArrowRight />
      </button>

      <AnimatePresence>
        {error ? (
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
          Pay via GCash or PayMaya. Lifetime access — no subscription.
        </p>
      ) : null}
    </div>
  );
}
