"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { IconStar, IconCheck, IconArrowRight, IconSparkle } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

interface CourseFeedbackProps {
  courseId: string;
  courseTitle: string;
}

const STORAGE_PREFIX = "mcps:course:feedback:";

/**
 * Surfaces a "rate this course" sheet once the learner marks the course
 * complete. Stored in localStorage for the demo so the dashboard can
 * surface it back; production swaps this for a Supabase row in
 * `course_feedback`.
 */
export function CourseFeedback({ courseId, courseTitle }: CourseFeedbackProps) {
  const storageKey = STORAGE_PREFIX + courseId;
  const [completed, setCompleted] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [rating, setRating] = React.useState(0);
  const [hover, setHover] = React.useState(0);
  const [recommend, setRecommend] = React.useState<"yes" | "maybe" | "no" | null>(null);
  const [comment, setComment] = React.useState("");

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const data = JSON.parse(raw) as { rating?: number; submitted?: boolean; completed?: boolean };
        if (data.completed) setCompleted(true);
        if (data.submitted) {
          setSubmitted(true);
          setRating(data.rating ?? 0);
        }
      }
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  function persist(patch: Record<string, unknown>) {
    try {
      const raw = window.localStorage.getItem(storageKey);
      const prev = raw ? JSON.parse(raw) : {};
      window.localStorage.setItem(storageKey, JSON.stringify({ ...prev, ...patch }));
    } catch {
      /* ignore */
    }
  }

  function markComplete() {
    setCompleted(true);
    persist({ completed: true });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (rating === 0) return;
    persist({ rating, recommend, comment, submitted: true, submittedAt: new Date().toISOString() });
    setSubmitted(true);
  }

  return (
    <section className="container-x py-10">
      <article className="card overflow-hidden">
        <AnimatePresence mode="wait">
          {!completed ? (
            <motion.div
              key="prompt"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid items-center gap-6 p-8 md:grid-cols-[1fr_auto] md:p-10"
            >
              <div>
                <p className="inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
                  <IconSparkle className="h-3 w-3" />
                  Your progress
                </p>
                <h2 className="mt-2 font-display text-2xl text-ink-900">
                  Finished the course?
                </h2>
                <p className="mt-1 max-w-xl text-sm text-ink-400">
                  Mark it complete to unlock a quick rating + reflection. Your
                  feedback shapes future cohorts and the catalog.
                </p>
              </div>
              <button type="button" onClick={markComplete} className="btn-primary">
                <IconCheck className="h-4 w-4" />
                Mark complete
                <IconArrowRight />
              </button>
            </motion.div>
          ) : submitted ? (
            <motion.div
              key="thanks"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-10 text-center"
            >
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-maroon-800 text-cream-50">
                <IconCheck className="h-7 w-7" />
              </div>
              <h2 className="mt-5 font-display text-2xl text-ink-900">
                Thank you.
              </h2>
              <p className="mt-2 text-ink-400">
                You rated {courseTitle} {rating} of 5. We read every word — this
                is how the catalog gets sharper.
              </p>
            </motion.div>
          ) : (
            <motion.form
              key="form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onSubmit={submit}
              className="space-y-6 p-8 md:p-10"
            >
              <div>
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
                  Your reflection
                </p>
                <h2 className="mt-1 font-display text-2xl text-ink-900">
                  How was {courseTitle}?
                </h2>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                  Rating
                </p>
                <div
                  className="mt-2 inline-flex items-center gap-1"
                  onMouseLeave={() => setHover(0)}
                >
                  {[1, 2, 3, 4, 5].map((n) => {
                    const filled = (hover || rating) >= n;
                    return (
                      <button
                        key={n}
                        type="button"
                        aria-label={`${n} star${n === 1 ? "" : "s"}`}
                        onMouseEnter={() => setHover(n)}
                        onClick={() => setRating(n)}
                        className="grid h-10 w-10 place-items-center rounded-full transition hover:bg-bone-100"
                      >
                        <IconStar
                          className={cn(
                            "h-6 w-6 transition-colors",
                            filled ? "text-gold-500" : "text-ink-400/30",
                          )}
                          fill={filled ? "currentColor" : "none"}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                  Would you recommend it?
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["yes", "maybe", "no"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setRecommend(v)}
                      className={cn(
                        "rounded-full border px-4 py-1.5 text-sm capitalize transition",
                        recommend === v
                          ? "border-maroon-800 bg-maroon-800 text-cream-50"
                          : "border-ink-900/10 hover:border-maroon-700/40",
                      )}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                  One thing that landed (optional)
                </span>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  placeholder="What changed for you?"
                  className="mt-1.5 w-full rounded-2xl border border-ink-900/10 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
                />
              </label>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={rating === 0}
                  className="btn-primary"
                >
                  Submit feedback
                  <IconArrowRight />
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </article>
    </section>
  );
}
