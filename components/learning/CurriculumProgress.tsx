"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Reveal } from "@/components/ui/Reveal";
import { IconCheck, IconPlay } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

type Module = { title: string; lessons: { title: string; duration: string; preview?: boolean }[] };

/**
 * The course's lessons, each with a box the learner ticks when they finish
 * it. The ticks are their progress — the percentage the admin reads in the
 * project's Team Roster (the client's review of 4 October 2026) and the one
 * on their own Courses tab. Ticking the first lesson starts the course.
 */
export function CurriculumProgress({
  courseId,
  modules,
  completed: initial,
}: {
  courseId: string;
  modules: Module[];
  completed: string[];
}) {
  const router = useRouter();
  const all = React.useMemo(
    () => [...new Set(modules.flatMap((m) => m.lessons.map((l) => l.title)))],
    [modules],
  );
  const [done, setDone] = React.useState<string[]>(initial);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const count = all.filter((t) => done.includes(t)).length;
  const percent = all.length === 0 ? 0 : Math.round((count / all.length) * 100);

  async function toggle(title: string) {
    const next = !done.includes(title);
    setBusy(title);
    setError(null);
    // Shown at once; put back if the save fails.
    setDone((prev) => (next ? [...prev, title] : prev.filter((t) => t !== title)));
    try {
      const res = await fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course_id: courseId, lesson: title, done: next }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; completed?: string[] };
      if (!res.ok || !j.ok) {
        setDone((prev) => (next ? prev.filter((t) => t !== title) : [...prev, title]));
        setError(j.error ?? "Couldn't save that. Try again.");
        return;
      }
      if (j.completed) setDone(j.completed);
      router.refresh();
    } catch {
      setDone((prev) => (next ? prev.filter((t) => t !== title) : [...prev, title]));
      setError("Network error — check your connection.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-display-md text-balance text-ink-900">The curriculum.</h2>
            <p className="mt-3 max-w-2xl text-ink-400">
              {modules.length} {modules.length === 1 ? "module" : "modules"} · {all.length} lessons total. Tick
              each lesson when you finish it.
            </p>
          </div>
          <div className="min-w-[12rem]">
            <p className="text-sm text-ink-900">
              <span className="font-display text-2xl">{percent}%</span>{" "}
              <span className="text-ink-400">
                · {count} of {all.length} done
              </span>
            </p>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-bone-100">
              <div style={{ width: `${percent}%` }} className="h-full bg-maroon-700 transition-all" />
            </div>
          </div>
        </div>
        {error ? (
          <p role="alert" className="mt-3 text-sm font-medium text-maroon-800">
            {error}
          </p>
        ) : null}
      </Reveal>

      <div className="mt-10 space-y-3">
        {modules.map((mod, i) => {
          const modDone = mod.lessons.filter((l) => done.includes(l.title)).length;
          return (
            <Reveal key={mod.title} delay={i * 0.04}>
              <details className="group rounded-2xl border border-ink-900/10 bg-blush-50 p-5 transition open:shadow-warm-glow" open={i === 0}>
                <summary className="flex cursor-pointer items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                      Module {i + 1}
                    </p>
                    <h3 className="mt-1 font-display text-xl text-ink-900">{mod.title}</h3>
                  </div>
                  <span className="shrink-0 text-sm text-ink-400">
                    {modDone} / {mod.lessons.length} done
                  </span>
                </summary>

                <ul className="mt-4 space-y-1 border-t border-ink-900/5 pt-3">
                  {mod.lessons.map((l) => {
                    const isDone = done.includes(l.title);
                    return (
                      <li key={l.title}>
                        <button
                          type="button"
                          onClick={() => toggle(l.title)}
                          disabled={busy === l.title}
                          aria-pressed={isDone}
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-left text-sm transition hover:bg-cream-100/40 disabled:opacity-60"
                        >
                          <span className="flex items-center gap-3 text-ink-900">
                            <span
                              aria-hidden
                              className={cn(
                                "grid h-5 w-5 shrink-0 place-items-center rounded-full border transition",
                                isDone
                                  ? "border-maroon-800 bg-maroon-800 text-cream-50"
                                  : "border-ink-900/25 bg-white text-transparent",
                              )}
                            >
                              <IconCheck className="h-3 w-3" />
                            </span>
                            <IconPlay className="h-4 w-4 shrink-0 text-maroon-800" />
                            <span className={cn(isDone && "text-ink-400 line-through decoration-ink-400/40")}>
                              {l.title}
                            </span>
                          </span>
                          <span className="shrink-0 text-xs text-ink-400">{isDone ? "Done" : l.duration}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </details>
            </Reveal>
          );
        })}
      </div>
    </>
  );
}
