"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconArrowRight, IconCheck, IconChevronLeft, IconStar } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export type ReaderSection = {
  id: string;
  type: "description" | "file" | "multiplechoice";
  title: string;
  /** Text for a description; the question for a multiple choice. */
  body: string;
  fileName: string | null;
  fileType: string | null;
  fileSize: number | null;
  options: { id: string; text: string; isCorrect: boolean }[];
  /** A multiple choice with a right option set. The learner's copy hides
   *  which one (isCorrect is false throughout); the server checks. */
  answerable?: boolean;
};

export type ReaderLesson = { id: string; title: string; sections: ReaderSection[] };

/**
 * The inside of a course: one lesson at a time, with its teaching text,
 * files and check-in questions in the order the Consultant built them.
 *
 * Before this, a learner who opened a course saw only its lesson titles to
 * tick — none of what was written inside (client, 13 November 2026: "course
 * can not be accessed or viewed").
 *
 *   learner  "Mark lesson done" records progress (the figure the
 *            Consultant sees on the project's roster) and moves on; the
 *            last one done shows the e-certificate.
 *   preview  The Consultant's console: the same pages, nothing recorded.
 */
/** How long a lesson must be open before it can be marked done. */
const READ_SECONDS = 30;

export function LessonReader({
  courseId,
  lessons,
  completed: initial = [],
  mode,
  fileBase,
}: {
  courseId: string;
  lessons: ReaderLesson[];
  completed?: string[];
  mode: "learner" | "preview";
  /** Where a file section is fetched from: the learner or the console route. */
  fileBase: string;
}) {
  const router = useRouter();
  const [done, setDone] = React.useState<string[]>(initial);
  // Open on the first lesson not done yet.
  const [index, setIndex] = React.useState(() => {
    const i = lessons.findIndex((l) => !initial.includes(l.title));
    return i === -1 ? 0 : i;
  });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  // Questions answered correctly: section id → the option picked.
  const [solved, setSolved] = React.useState<Record<string, string>>({});
  const topRef = React.useRef<HTMLDivElement>(null);

  const total = lessons.length;
  const count = lessons.filter((l) => done.includes(l.title)).length;
  const percent = total === 0 ? 0 : Math.round((count / total) * 100);
  const lesson = lessons[index];
  const isDone = lesson ? done.includes(lesson.title) : false;
  const learner = mode === "learner";
  // A lesson's questions must all be answered correctly before it can be
  // marked done (client, 9 December 2026: learners were finishing courses
  // without answering anything).
  const questions = lesson ? lesson.sections.filter((s) => s.type === "multiplechoice" && s.answerable) : [];
  const answeredRight = questions.filter((q) => solved[q.id]).length;
  const allAnswered = answeredRight === questions.length;

  // A lesson also has to be read: open for READ_SECONDS (counted only
  // while the tab is in view) and scrolled to its end before it can be
  // marked done (client, 9 December 2026). Previous and Next still move
  // freely; only progress waits.
  const [readSec, setReadSec] = React.useState(0);
  const [reachedEnd, setReachedEnd] = React.useState(false);
  const endRef = React.useRef<HTMLDivElement>(null);
  const gated = learner && !isDone;
  React.useEffect(() => {
    setReadSec(0);
    setReachedEnd(false);
  }, [index]);
  React.useEffect(() => {
    if (!gated) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") setReadSec((n) => Math.min(READ_SECONDS, n + 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [gated, index]);
  React.useEffect(() => {
    if (!gated || !endRef.current) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setReachedEnd(true);
    });
    io.observe(endRef.current);
    return () => io.disconnect();
  }, [gated, index]);
  const readEnough = readSec >= READ_SECONDS;
  const canFinish = allAnswered && readEnough && reachedEnd;
  const waiting: string[] = [];
  if (!reachedEnd) waiting.push("scroll to the end of the lesson");
  if (!readEnough) waiting.push(`spend ${READ_SECONDS - readSec} more second${READ_SECONDS - readSec === 1 ? "" : "s"} on it`);
  if (!allAnswered)
    waiting.push(
      `answer ${questions.length === 1 ? "the question" : `all ${questions.length} questions`} correctly (${answeredRight} of ${questions.length} done)`,
    );

  function go(i: number) {
    setIndex(Math.max(0, Math.min(total - 1, i)));
    setError(null);
    // Back to the top of the lesson, not left halfway down the last one.
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  async function mark(next: boolean) {
    if (!lesson) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/learning/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course_id: courseId,
          lesson: lesson.title,
          done: next,
          answers: Object.fromEntries(questions.filter((q) => solved[q.id]).map((q) => [q.id, solved[q.id]])),
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; completed?: string[] };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "Couldn't save that. Try again.");
        return;
      }
      setDone(j.completed ?? (next ? [...done, lesson.title] : done.filter((t) => t !== lesson.title)));
      router.refresh();
      if (next && index < total - 1) go(index + 1);
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (total === 0) {
    return <p className="rounded-2xl border border-cocoa-700/10 bg-bone-50 p-6 text-sm text-ink-400">This course has no lessons yet.</p>;
  }

  return (
    <div ref={topRef} className="scroll-mt-24">
      {learner ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-700">
            <span className="font-display text-2xl text-ink-900">{percent}%</span>{" "}
            <span className="text-ink-400">· {count} of {total} lessons done</span>
          </p>
          <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-bone-100" aria-hidden>
            <div style={{ width: `${percent}%` }} className="h-full bg-maroon-700 transition-all" />
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Lesson list */}
        <nav aria-label="Lessons" className="lg:col-span-4">
          <ol className="grid gap-1.5 lg:sticky lg:top-24">
            {lessons.map((l, i) => {
              const d = done.includes(l.title);
              const current = i === index;
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => go(i)}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left text-sm transition",
                      current
                        ? "border-maroon-700/40 bg-maroon-50 text-ink-900"
                        : "border-cocoa-700/10 bg-bone-50 text-ink-700 hover:border-maroon-700/30",
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-6 w-6 shrink-0 place-items-center rounded-full text-[0.7rem] font-semibold tabular-nums",
                        d ? "bg-maroon-800 text-cream-50" : current ? "bg-cream-50 text-maroon-800 ring-1 ring-maroon-700/40" : "bg-bone-100 text-ink-400",
                      )}
                    >
                      {d ? <IconCheck className="h-3.5 w-3.5" /> : i + 1}
                    </span>
                    <span className={cn("min-w-0 flex-1", d && !current && "text-ink-400")}>{l.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* The lesson */}
        <article className="card min-w-0 p-5 sm:p-7 lg:col-span-8">
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-maroon-800">
            Lesson {index + 1} of {total}
            {isDone ? <span className="ml-2 text-ink-400">· done</span> : null}
          </p>
          <h2 className="mt-1 font-display text-2xl text-ink-900">{lesson.title}</h2>

          <div className="mt-5 grid gap-5">
            {lesson.sections.length === 0 ? (
              <p className="text-sm text-ink-400">Nothing in this lesson yet.</p>
            ) : (
              lesson.sections.map((s) => (
                <Section
                  key={s.id}
                  section={s}
                  fileBase={fileBase}
                  courseId={courseId}
                  learner={learner}
                  solvedWith={solved[s.id] ?? null}
                  onSolved={(optionId) => setSolved((m) => ({ ...m, [s.id]: optionId }))}
                />
              ))
            )}
          </div>
          {/* Seen once the learner has scrolled to the end of the lesson. */}
          <div ref={endRef} aria-hidden className="h-px" />

          {gated ? (
            <>
              <p
                className={cn(
                  "mt-5 rounded-xl px-3 py-2 text-sm",
                  canFinish ? "bg-emerald-50 text-emerald-900" : "bg-gold-500/10 text-cocoa-900",
                )}
              >
                {canFinish
                  ? "You can finish this lesson."
                  : `To finish this lesson, ${waiting.length > 1 ? `${waiting.slice(0, -1).join(", ")} and ${waiting[waiting.length - 1]}` : waiting[0]}.`}
              </p>
              {/* Said once when it unlocks, not every second of the count. */}
              <p aria-live="polite" className="sr-only">
                {canFinish ? "You can finish this lesson now." : ""}
              </p>
            </>
          ) : null}

          {error ? (
            <p role="alert" className="mt-4 text-sm font-medium text-maroon-800">
              {error}
            </p>
          ) : null}

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-cocoa-700/10 pt-4">
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/15 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700/40 disabled:opacity-40"
            >
              <IconChevronLeft className="h-4 w-4" /> Previous
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {learner ? (
                isDone ? (
                  <button
                    type="button"
                    onClick={() => mark(false)}
                    disabled={busy}
                    className="rounded-full px-3 py-2 text-xs text-ink-400 underline-offset-2 hover:text-maroon-800 hover:underline disabled:opacity-50"
                  >
                    Mark as not done
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => mark(true)}
                    disabled={busy || !canFinish}
                    title={canFinish ? undefined : "Read the whole lesson and answer every question first"}
                    className="btn-primary px-5 py-2 text-sm disabled:pointer-events-none disabled:opacity-50"
                  >
                    <IconCheck className="h-4 w-4" />
                    {busy ? "Saving…" : index < total - 1 ? "Mark lesson done" : "Finish the course"}
                  </button>
                )
              ) : null}
              {index < total - 1 ? (
                <button
                  type="button"
                  onClick={() => go(index + 1)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/15 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700/40"
                >
                  Next <IconArrowRight className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          </div>

          {learner && count === total ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-500/40 bg-gold-500/10 px-4 py-3">
              <p className="text-sm text-cocoa-900">
                <span className="font-semibold">Course complete.</span> Your e-certificate is ready.
              </p>
              <Link
                href={`/dashboard/courses/${encodeURIComponent(courseId)}/certificate`}
                className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-semibold text-cream-50 hover:bg-maroon-700"
              >
                <IconStar className="h-3.5 w-3.5" /> View your e-cert
              </Link>
            </div>
          ) : null}
        </article>
      </div>
    </div>
  );
}

/* ─── One block of a lesson ─────────────────────────────────────────── */

type QuestionProps = {
  courseId: string;
  learner: boolean;
  solvedWith: string | null;
  onSolved: (optionId: string) => void;
};

function Section({ section: s, fileBase, ...q }: { section: ReaderSection; fileBase: string } & QuestionProps) {
  if (s.type === "multiplechoice") return <Question section={s} {...q} />;
  if (s.type === "file") return <FileBlock section={s} fileBase={fileBase} />;
  // Paragraphs split on blank lines; single line breaks kept (lists such
  // as "Situation: … / Behavior: …" are written one per line).
  const paras = s.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <section>
      {s.title ? <h3 className="font-display text-lg text-ink-900">{s.title}</h3> : null}
      <div className="mt-1.5 grid gap-3">
        {paras.map((p, i) => (
          <p key={i} className="whitespace-pre-line text-[0.95rem] leading-relaxed text-ink-700">
            {p}
          </p>
        ))}
      </div>
    </section>
  );
}

function FileBlock({ section: s, fileBase }: { section: ReaderSection; fileBase: string }) {
  const url = `${fileBase}/${encodeURIComponent(s.id)}`;
  const type = s.fileType ?? "";
  const name = s.fileName ?? "File";
  return (
    <section>
      {s.title ? <h3 className="font-display text-lg text-ink-900">{s.title}</h3> : null}
      {s.body ? <p className="mt-1 whitespace-pre-line text-sm text-ink-700">{s.body}</p> : null}
      <div className="mt-2 overflow-hidden rounded-2xl border border-cocoa-700/10 bg-bone-50">
        {type.startsWith("image/") ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={s.title || name} className="block h-auto w-full" />
        ) : type.startsWith("video/") ? (
          <video src={url} controls preload="metadata" className="block w-full bg-ink-900" />
        ) : type.startsWith("audio/") ? (
          <audio src={url} controls className="block w-full p-3" />
        ) : type === "application/pdf" ? (
          <iframe src={url} title={name} className="block h-[28rem] w-full bg-white" />
        ) : null}
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-ink-900 hover:bg-bone-100"
        >
          <span className="min-w-0 truncate font-medium">{name}</span>
          <span className="shrink-0 text-xs text-maroon-800">
            {s.fileSize ? `${formatSize(s.fileSize)} · ` : ""}Open
          </span>
        </a>
      </div>
    </section>
  );
}

function Question({ section: s, courseId, learner, solvedWith, onSolved }: { section: ReaderSection } & QuestionProps) {
  const [picked, setPicked] = React.useState<string | null>(solvedWith);
  // null: not checked yet; true/false: the answer to the last check.
  const [result, setResult] = React.useState<boolean | null>(solvedWith ? true : null);
  const [checking, setChecking] = React.useState(false);
  const [problem, setProblem] = React.useState<string | null>(null);
  const checked = result !== null;
  const correct = result === true;
  const name = `q-${s.id}`;

  // Wrong answers never reveal the right one, so each question has to be
  // worked out. A learner's answer is checked on the server, which is the
  // only place that knows it; the Consultant's preview checks locally.
  async function check() {
    if (picked === null) return;
    setProblem(null);
    if (!learner) {
      setResult(!!s.options.find((o) => o.id === picked)?.isCorrect);
      return;
    }
    setChecking(true);
    try {
      const res = await fetch("/api/learning/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course_id: courseId, section_id: s.id, option_id: picked }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; correct?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setProblem(j.error ?? "Couldn't check that. Try again.");
        return;
      }
      setResult(!!j.correct);
      if (j.correct) onSolved(picked);
    } catch {
      setProblem("Network error. Check your connection and try again.");
    } finally {
      setChecking(false);
    }
  }
  return (
    <section className="rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4 sm:p-5">
      <p className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-maroon-800">{s.title || "Question"}</p>
      <p className="mt-1 font-medium text-ink-900">{s.body}</p>
      <fieldset className="mt-3 grid gap-2">
        <legend className="sr-only">{s.body}</legend>
        {s.options.map((o) => {
          const isPicked = picked === o.id;
          const show = checked && isPicked;
          return (
            <label
              key={o.id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-sm transition",
                show && correct
                  ? "border-emerald-600/50 bg-emerald-50 text-ink-900"
                  : show
                  ? "border-maroon-700/50 bg-maroon-50 text-ink-900"
                  : isPicked
                  ? "border-maroon-700/40 bg-cream-50 text-ink-900"
                  : "border-cocoa-700/10 bg-cream-50 text-ink-700 hover:border-maroon-700/30",
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.id}
                checked={isPicked}
                disabled={correct}
                onChange={() => {
                  setPicked(o.id);
                  setResult(null);
                }}
                className="mt-0.5 accent-maroon-800"
              />
              <span>{o.text}</span>
            </label>
          );
        })}
      </fieldset>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={check}
          disabled={picked === null || checking || correct}
          className="rounded-full bg-maroon-800 px-4 py-2 text-xs font-semibold text-cream-50 transition hover:bg-maroon-700 disabled:opacity-40"
        >
          {checking ? "Checking…" : correct ? "Answered" : "Check answer"}
        </button>
        {checked ? (
          <p role="status" className={cn("text-sm font-medium", correct ? "text-emerald-700" : "text-maroon-800")}>
            {correct ? "Correct." : "Not quite. Read the lesson again and try another answer."}
          </p>
        ) : null}
        {problem ? (
          <p role="alert" className="text-sm font-medium text-maroon-800">
            {problem}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
