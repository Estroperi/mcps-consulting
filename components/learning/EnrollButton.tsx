"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { IconArrowRight, IconCheck } from "@/components/icons/Icon";
import { type Course } from "@/data/courses";

interface EnrollButtonProps {
  course: Course;
}

/**
 * Start a course. The page only shows it to someone the course is shared
 * with through their company's project, so starting is one click: no price,
 * no payment sheet (the client's review of 3 October 2026 took courses off
 * sale). Starting records the enrolment, which is what progress hangs off.
 */
export function EnrollButton({ course }: EnrollButtonProps) {
  const router = useRouter();
  const [enrolled, setEnrolled] = React.useState(false);
  const [status, setStatus] = React.useState<"idle" | "loading">("idle");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/learning/enroll?course_id=${encodeURIComponent(course.id)}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled && j?.ok) setEnrolled(Boolean(j.enrolled));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [course.id]);

  async function start() {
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
        router.refresh();
        return;
      }
      setError(j?.error ?? "Could not start the course. Please try again.");
    } catch {
      setError("Network error.");
    } finally {
      setStatus("idle");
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
        You&rsquo;re enrolled. Pick up below ↓
      </motion.div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={start}
        disabled={status === "loading"}
        className="btn-primary w-full justify-center sm:w-auto"
      >
        {status === "loading" ? "Starting…" : "Start the course"}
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
    </div>
  );
}
