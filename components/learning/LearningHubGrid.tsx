"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { CourseCodeDialog } from "@/components/learning/CourseCodeDialog";
import { IconLock, IconStar } from "@/components/icons/Icon";

export type HubCourse = {
  id: string;
  title: string;
  category: string;
  level: string;
  cover: string;
  progress: number;
  /** "Oct 9, 2026" when started; null before. */
  started: string | null;
  via: string[];
  /** Shared, but not opened with a session code yet. */
  locked: boolean;
  /** Self-paced (open any time) or used in sessions (opens with the code). */
  delivery: "async" | "sync";
};

/**
 * The Learning Hub's courses. A locked one asks for the session code when
 * clicked (client, 10 October 2026); an open one goes to the course; a
 * finished one says "View your e-cert" and opens its certificate straight
 * away, where it downloads as a PDF (11 October 2026).
 */
export function LearningHubGrid({
  courses,
  gateActive,
  unlock,
}: {
  courses: HubCourse[];
  gateActive: boolean;
  /** A course the course page sent back here to be opened with a code. */
  unlock: string | null;
}) {
  const [asking, setAsking] = React.useState<{ id: string; title: string } | null | "any">(() => {
    const c = unlock ? courses.find((x) => x.id === unlock && x.locked) : undefined;
    return c ? { id: c.id, title: c.title } : null;
  });
  const close = React.useCallback(() => setAsking(null), []);

  return (
    <>
      {gateActive ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cocoa-700/10 bg-bone-50 px-4 py-3">
          <p className="text-sm text-ink-700">
            <span className="font-medium text-ink-900">Synchronous courses open with your session&rsquo;s code.</span>{" "}
            Typing it also records your attendance. Self-paced courses are open any time.
          </p>
          <button
            type="button"
            onClick={() => setAsking("any")}
            className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-semibold text-cream-50 transition hover:bg-maroon-700"
          >
            <IconLock className="h-3.5 w-3.5" /> Enter a session code
          </button>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {courses.map((course) => {
          const done = course.progress >= 100;
          const body = (
            <article className={cn("card card-hover relative flex h-full flex-col p-5", course.locked && "opacity-90")}>
              <div className={cn("relative h-24 rounded-2xl bg-gradient-to-br ring-1 ring-cocoa-700/10", course.cover)}>
                {course.locked ? (
                  <span className="absolute inset-0 grid place-items-center rounded-2xl bg-ink-900/35">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-cream-50 px-3 py-1 text-xs font-semibold text-ink-900">
                      <IconLock className="h-3.5 w-3.5" /> Enter code to open
                    </span>
                  </span>
                ) : null}
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-maroon-800">
                {course.category} · {course.level}
              </p>
              <p className="mt-1 text-[0.65rem] font-medium text-ink-400">
                {course.delivery === "sync"
                  ? "Synchronous · opens with your session's code"
                  : "Asynchronous · self-paced, open any time"}
              </p>
              <h3 className="mt-1 font-display text-lg text-ink-900">{course.title}</h3>
              <p className="mt-1 text-xs text-ink-400">
                {course.started ? `Started ${course.started}` : "Not started yet"}
                {course.via.length ? ` · through ${course.via.join(" and ")}` : ""}
              </p>
              <div className="mt-auto pt-3">
                <div className="h-1.5 overflow-hidden rounded-full bg-bone-100">
                  <div style={{ width: `${course.progress}%` }} className="h-full bg-maroon-700" />
                </div>
                <p className="mt-1 text-[0.65rem] uppercase tracking-[0.2em] text-ink-400">
                  {course.progress}% complete
                </p>
                {done && !course.locked ? (
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-gold-500/50 bg-gold-500/10 px-3 py-1 text-[0.7rem] font-semibold text-cocoa-900">
                    <IconStar className="h-3.5 w-3.5" /> View your e-cert
                  </span>
                ) : null}
              </div>
            </article>
          );

          return (
            <div key={course.id} className="flex flex-col">
              {course.locked ? (
                <button
                  type="button"
                  onClick={() => setAsking({ id: course.id, title: course.title })}
                  className="group block h-full text-left"
                >
                  {body}
                </button>
              ) : (
                // Finished: the course opens on its e-cert.
                <Link
                  href={
                    done
                      ? `/dashboard/courses/${encodeURIComponent(course.id)}/certificate`
                      : `/learning-hub/${course.id}`
                  }
                  className="group block h-full"
                >
                  {body}
                </Link>
              )}
            </div>
          );
        })}
      </div>

      <CourseCodeDialog
        open={asking !== null}
        course={asking && asking !== "any" ? asking : null}
        onClose={close}
      />
    </>
  );
}
