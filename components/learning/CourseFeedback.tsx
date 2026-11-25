"use client";

import * as React from "react";
import { IconStar, IconCheck } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

type Recommend = "yes" | "maybe" | "no";
export type MyCourseRating = { rating: number; recommend: Recommend | null; comment: string };

const FOCUS_RING =
  "peer-focus-visible:ring-4 peer-focus-visible:ring-maroon-700/30 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-cream-50";

/**
 * Rate a finished course. Shown only once every lesson is done (the page
 * decides); the rating is saved on the server, where the Consultant reads
 * it on the course's page in the console. Rating again replaces it.
 */
export function CourseFeedback({
  courseId,
  courseTitle,
  initial,
}: {
  courseId: string;
  courseTitle: string;
  initial: MyCourseRating | null;
}) {
  const [saved, setSaved] = React.useState<MyCourseRating | null>(initial);
  const [editing, setEditing] = React.useState(!initial);
  const [rating, setRating] = React.useState(initial?.rating ?? 0);
  const [recommend, setRecommend] = React.useState<Recommend | null>(initial?.recommend ?? null);
  const [comment, setComment] = React.useState(initial?.comment ?? "");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const ids = React.useId();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (rating === 0) {
      setError("Pick 1 to 5 stars.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/learning/courses/${encodeURIComponent(courseId)}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, recommend, comment }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) throw new Error(j?.error ?? "Couldn't save your rating. Please try again.");
      setSaved({ rating, recommend, comment });
      setEditing(false);
      window.setTimeout(() => headingRef.current?.focus(), 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save your rating.");
    } finally {
      setBusy(false);
    }
  }

  if (saved && !editing) {
    return (
      <section className="container-x pb-10">
        <article className="card flex flex-wrap items-center justify-between gap-4 p-6 md:p-8">
          <div className="flex items-center gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-maroon-800 text-cream-50">
              <IconCheck className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 ref={headingRef} tabIndex={-1} className="font-display text-xl text-ink-900 outline-none">
                Thank you for rating this course.
              </h2>
              <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-700">
                <span className="sr-only">You gave it {saved.rating} of 5 stars.</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <IconStar
                    key={n}
                    aria-hidden
                    className={cn("h-4 w-4", n <= saved.rating ? "text-gold-500" : "text-ink-400/30")}
                    fill={n <= saved.rating ? "currentColor" : "none"}
                  />
                ))}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => setEditing(true)} className="btn-ghost">
            Change rating
          </button>
        </article>
      </section>
    );
  }

  return (
    <section className="container-x pb-10">
      <form onSubmit={submit} className="card space-y-6 p-6 md:p-8" aria-labelledby={`${ids}-h`} noValidate>
        <h2 id={`${ids}-h`} className="font-display text-2xl text-ink-900">
          How was {courseTitle}?
        </h2>

        <fieldset>
          <legend className="text-sm font-semibold text-ink-900">Your rating</legend>
          <div className="mt-2 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => {
              const filled = rating >= n;
              return (
                <label key={n} className="relative cursor-pointer">
                  <input
                    type="radio"
                    name={`${ids}-stars`}
                    value={n}
                    checked={rating === n}
                    onChange={() => {
                      setRating(n);
                      setError(null);
                    }}
                    className="peer sr-only"
                  />
                  <span className="sr-only">
                    {n} star{n === 1 ? "" : "s"}
                  </span>
                  <span
                    aria-hidden
                    className={cn("grid h-11 w-11 place-items-center rounded-full transition hover:bg-bone-100", FOCUS_RING)}
                  >
                    <IconStar
                      className={cn("h-7 w-7 transition-colors", filled ? "text-gold-500" : "text-ink-400/40")}
                      fill={filled ? "currentColor" : "none"}
                    />
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold text-ink-900">Would you recommend it?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["yes", "maybe", "no"] as const).map((v) => (
              <label key={v} className="cursor-pointer">
                <input
                  type="radio"
                  name={`${ids}-rec`}
                  value={v}
                  checked={recommend === v}
                  onChange={() => setRecommend(v)}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "inline-flex min-h-[2.75rem] items-center rounded-full border px-5 text-sm capitalize transition",
                    FOCUS_RING,
                    recommend === v
                      ? "border-maroon-800 bg-maroon-800 text-cream-50"
                      : "border-cocoa-700/20 text-ink-900 hover:border-maroon-700/50",
                  )}
                >
                  {v}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block">
          <span className="text-sm font-semibold text-ink-900">Comment (optional)</span>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="What did you find most useful?"
            className="mt-1.5 w-full rounded-2xl border border-cocoa-700/20 bg-white px-4 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
          />
        </label>

        {error ? (
          <p role="alert" className="rounded-2xl bg-maroon-50 px-4 py-3 text-sm text-maroon-900">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2">
          {saved ? (
            <button type="button" onClick={() => setEditing(false)} className="btn-ghost">
              Cancel
            </button>
          ) : null}
          <button type="submit" disabled={busy} aria-busy={busy || undefined} className="btn-primary disabled:opacity-60">
            {busy ? "Saving…" : "Submit rating"}
          </button>
        </div>
      </form>
    </section>
  );
}
