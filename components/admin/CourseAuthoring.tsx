"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type {
  ManagedCourse,
  CourseLesson,
  CourseSection,
  SectionType,
} from "@/lib/db/store";
import { courseCategories } from "@/data/courses";
import { isNewlyPublished, newBadgeRemaining } from "@/lib/courses";
import { IconPlus, IconCheck, IconClose } from "@/components/icons/Icon";

const SECTION_TYPES: Array<{ id: SectionType; label: string }> = [
  { id: "description", label: "description" },
  { id: "file", label: "file" },
  { id: "multiplechoice", label: "multiple choice" },
];

const LEVELS = ["Beginner", "Intermediate", "Advanced"];

/** The lessons endpoint's own limit, checked here so the form can say so first. */
const MAX_FILE_BYTES = 25 * 1024 * 1024;

/**
 * A section that exists only in a form so far — the new-course form holds
 * a whole course of them until save draft or publish is pressed.
 */
type DraftSection = {
  key: string;
  title: string;
  type: SectionType;
  body: string;
  file: File | null;
  options: Array<{ text: string; isCorrect: boolean }>;
};

type DraftPage = { key: string; title: string; sections: DraftSection[] };

let draftKeys = 0;
const nextKey = () => `draft-${++draftKeys}`;

/** A section as the lessons endpoint takes it: multipart, because it may carry a file. */
function sectionForm(s: DraftSection): FormData {
  const form = new FormData();
  form.set("title", s.title);
  form.set("type", s.type);
  if (s.type !== "file") form.set("body", s.body);
  if (s.type === "multiplechoice") form.set("options", JSON.stringify(s.options));
  if (s.type === "file" && s.file) form.set("file", s.file);
  return form;
}

/**
 * One call to the course endpoints. Never throws: a dropped connection
 * comes back as not-ok with no message, and the caller says what failed.
 */
async function send<T extends object = object>(
  url: string,
  init: RequestInit,
): Promise<Partial<T> & { ok: boolean; message?: string }> {
  try {
    const res = await fetch(url, init);
    const j = (await res.json().catch(() => ({}))) as Partial<T> & {
      ok?: boolean;
      message?: string;
    };
    return { ...j, ok: res.ok && Boolean(j.ok) };
  } catch {
    return { ok: false } as Partial<T> & { ok: boolean };
  }
}

/**
 * Authoring the catalog.
 *
 * The screen turns on one distinction. A draft is the author's: editable,
 * deletable, invisible to learners. A published course belongs to the
 * people who enrolled in it, so it can no longer be edited or deleted.
 * That is said before publishing rather than after, because there is no
 * unpublish and an admin who learns the rule from an error message has
 * already lost the choice — hence the confirm step on the button.
 *
 * A course holds lessons and a lesson holds sections in order. Three
 * levels because a lesson genuinely has an arrangement: a video in the
 * middle with commentary above it and a question below is a sequence,
 * and a flat list of attachments cannot express it.
 */
export function CourseAuthoring({ courses }: { courses: ManagedCourse[] }) {
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(null);
  /** What the last save from the new-course form did, said once above the list. */
  const [notice, setNotice] = React.useState<string | null>(null);

  // Only drafts live here. The moment a course is published it leaves
  // this panel and goes straight into the catalog list below it, marked
  // new — the client asked for published courses not to sit under the
  // drafts as well, where they read as unfinished.
  const drafts = courses.filter((c) => !c.published);

  return (
    <article className="card p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-ink-900">Your courses</h2>
          <p className="mt-1 max-w-xl text-xs text-ink-400">
            Drafts are yours to change. Publishing puts a course in the catalog
            for good — after that it can&rsquo;t be edited or deleted.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreating((s) => !s);
            setNotice(null);
          }}
          className="btn-primary"
        >
          <IconPlus className="h-4 w-4" />
          {creating ? "Cancel" : "New course"}
        </button>
      </div>

      <AnimatePresence>
        {creating ? (
          <NewCourse
            onCancel={() => setCreating(false)}
            onSaved={({ id, published, notice }) => {
              setCreating(false);
              // A saved draft opens where it landed, its delete draft and
              // publish buttons in view — the two things left to do with
              // it. A published course has left this panel for the
              // catalog below.
              if (!published) setOpenId(id);
              setNotice(notice);
              router.refresh();
            }}
          />
        ) : null}
      </AnimatePresence>

      {notice ? (
        <p
          role="status"
          className="mt-5 rounded-2xl border border-maroon-700/20 bg-maroon-50/60 p-3 text-xs text-maroon-800"
        >
          {notice}
        </p>
      ) : null}

      {drafts.length === 0 && !creating ? (
        <p className="mt-6 text-sm text-ink-400">
          No drafts. Anything you publish goes straight into the catalog below.
        </p>
      ) : null}

      {drafts.length > 0 ? (
        <CourseGroup
          label={`Drafts · ${drafts.length}`}
          courses={drafts}
          openId={openId}
          setOpenId={setOpenId}
        />
      ) : null}
    </article>
  );
}

function CourseGroup({
  label,
  courses,
  openId,
  setOpenId,
}: {
  label: string;
  courses: ManagedCourse[];
  openId: string | null;
  setOpenId: (id: string | null) => void;
}) {
  return (
    <section className="mt-6">
      <p className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
        {label}
      </p>
      <div className="mt-2.5 space-y-2">
        {courses.map((c) => (
          <CourseRow
            key={c.id}
            course={c}
            open={openId === c.id}
            onToggle={() => setOpenId(openId === c.id ? null : c.id)}
          />
        ))}
      </div>
    </section>
  );
}

/* ─── One course ─────────────────────────────────────────────────────── */

function CourseRow({
  course,
  open,
  onToggle,
}: {
  course: ManagedCourse;
  open: boolean;
  onToggle: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirming, setConfirming] = React.useState(false);

  const sectionCount = course.lessons.reduce((n, l) => n + l.sections.length, 0);
  const publishable = course.lessons.length > 0 && sectionCount > 0;

  async function act(method: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/courses/${course.id}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !j.ok) {
        setError(j.message ?? "That didn't work.");
        return;
      }
      setConfirming(false);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function addLesson() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/courses/${course.id}/lessons`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Lesson ${course.lessons.length + 1}`,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !j.ok) {
        setError(j.message ?? "Couldn't add the page.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={cn(
        "rounded-2xl border transition",
        course.published
          ? "border-maroon-700/25 bg-maroon-50/40"
          : "border-cocoa-700/15 bg-bone-50/50",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left"
      >
        <div className="flex min-w-0 items-center gap-3">
          {course.coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={course.coverImage}
              alt=""
              className="h-11 w-16 shrink-0 rounded-lg object-cover ring-1 ring-cocoa-700/10"
            />
          ) : (
            <span className="grid h-11 w-16 shrink-0 place-items-center rounded-lg bg-bone-100 text-[0.7rem] uppercase tracking-[0.12em] text-ink-400">
              no cover
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-ink-900">{course.title}</p>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em]",
                  course.published
                    ? "bg-maroon-800 text-cream-50"
                    : "bg-bone-100 text-cocoa-700",
                )}
              >
                {course.published ? "Published" : "Draft"}
              </span>
              {isNewlyPublished(course.publishedAt) ? (
                // The author sees how long the mark has left; a learner
                // just sees "New". A countdown is a fact about the badge,
                // not about the course.
                <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-cocoa-900">
                  New · {newBadgeRemaining(course.publishedAt)}
                </span>
              ) : null}
              <span className="text-[0.7rem] uppercase tracking-[0.08em] text-ink-400">
                {course.category || "Uncategorised"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-ink-400">
              {course.lessons.length}{" "}
              {course.lessons.length === 1 ? "lesson" : "lessons"} ·{" "}
              {sectionCount} {sectionCount === 1 ? "section" : "sections"}
            </p>
          </div>
        </div>
        <span className="text-xs text-ink-400">{open ? "Close" : "Open"}</span>
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="border-t border-cocoa-700/10 p-4">
              {course.lessons.length === 0 ? (
                <p className="text-sm text-ink-400">
                  No lessons yet. A course needs at least one page with
                  something on it before it can be published.
                </p>
              ) : (
                <div className="space-y-4">
                  {course.lessons.map((lesson) => (
                    <LessonEditor
                      key={lesson.id}
                      courseId={course.id}
                      lesson={lesson}
                      locked={course.published}
                    />
                  ))}
                </div>
              )}

              {!course.published ? (
                <button
                  type="button"
                  onClick={addLesson}
                  disabled={busy}
                  className="mt-4 inline-flex items-center gap-2 rounded-full border border-dashed border-cocoa-700/30 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700 hover:text-maroon-800 disabled:opacity-40"
                >
                  <IconPlus className="h-4 w-4" />
                  add page
                </button>
              ) : null}

              {error ? (
                <p className="mt-3 rounded-2xl border border-maroon-700/25 bg-maroon-50 p-3 text-xs text-maroon-800">
                  {error}
                </p>
              ) : null}

              {/* ── delete draft / publish ─────────────────────────── */}
              {!course.published ? (
                <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-cocoa-700/10 pt-4">
                  {!publishable ? (
                    <p className="mr-auto max-w-md text-xs text-ink-400">
                      Add a page with at least one section before publishing.
                    </p>
                  ) : null}
                  <a
                    href={`/admin/courses/${encodeURIComponent(course.id)}`}
                    className="rounded-full border border-cocoa-700/20 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700"
                  >
                    preview
                  </a>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => act("DELETE")}
                    className="rounded-full border border-cocoa-700/20 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700 disabled:opacity-40"
                  >
                    delete draft
                  </button>
                  <button
                    type="button"
                    disabled={busy || !publishable}
                    onClick={() => setConfirming(true)}
                    className="btn-primary disabled:opacity-40"
                  >
                    publish
                  </button>
                </div>
              ) : (
                <p className="mt-5 inline-flex items-center gap-1.5 border-t border-cocoa-700/10 pt-4 text-xs text-maroon-800">
                  <IconCheck className="h-3.5 w-3.5" />
                  Published{" "}
                  {course.publishedAt
                    ? `on ${new Date(course.publishedAt).toLocaleDateString("en-PH", { dateStyle: "long" })}`
                    : ""}{" "}
                  — this course can no longer be edited or deleted.
                </p>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* The confirm the brief asked for. A modal rather than a second
          inline button: publishing cannot be undone, and the one control
          in the app with no undo should interrupt rather than sit next to
          the thing it is confirming. */}
      <AnimatePresence>
        {confirming ? (
          <PublishConfirm
            summary={{
              title: course.title,
              lessons: course.lessons.length,
              sections: sectionCount,
              tier: course.tier,
              price: course.price,
            }}
            busy={busy}
            onCancel={() => setConfirming(false)}
            onConfirm={() => act("PATCH", { action: "publish" })}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ─── Publish confirmation ───────────────────────────────────────────── */

/** What is about to go live — a saved draft's, or the new-course form's. */
type PublishSummary = {
  title: string;
  lessons: number;
  sections: number;
  tier: "free" | "premium";
  price?: number | null;
};

function PublishConfirm({
  summary,
  busy,
  busyLabel,
  onCancel,
  onConfirm,
}: {
  summary: PublishSummary;
  busy: boolean;
  /** Where a multi-step save has got to, shown on the button meanwhile. */
  busyLabel?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  // Escape closes it. A dialog you can only leave by clicking the right
  // button is a trap, and this one has a permanent action in it.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  // Portalled to the body: the panel sits inside a Reveal, and a
  // transformed ancestor would pin a fixed overlay to itself rather than
  // to the screen.
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-cocoa-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-title"
      onClick={onCancel}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-cream-50 p-6 shadow-glow md:p-8"
      >
        {/* Just the question and the two buttons (client, 17 November
            2026: no lesson counts or explanation). */}
        <h3 id="publish-title" className="font-display text-2xl text-ink-900">
          Are you sure you want to publish &ldquo;{summary.title}&rdquo;?
        </h3>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-cocoa-700/20 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700"
          >
            Not yet
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="btn-primary disabled:opacity-40"
          >
            {busy ? (busyLabel ?? "Publishing…") : "Yes, publish for good"}
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

/* ─── One lesson ─────────────────────────────────────────────────────── */

function LessonEditor({
  courseId,
  lesson,
  locked,
}: {
  courseId: string;
  lesson: CourseLesson;
  locked: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState(lesson.title);
  const [adding, setAdding] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function rename() {
    if (title === lesson.title) return;
    await fetch(`/api/admin/courses/${courseId}/lessons/${lesson.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    }).catch(() => null);
    router.refresh();
  }

  async function removeLesson() {
    setBusy(true);
    await fetch(`/api/admin/courses/${courseId}/lessons/${lesson.id}`, {
      method: "DELETE",
    }).catch(() => null);
    setBusy(false);
    router.refresh();
  }

  async function removeSection(sectionId: string) {
    setBusy(true);
    setError(null);
    const res = await fetch(
      `/api/admin/courses/${courseId}/sections/${sectionId}`,
      { method: "DELETE" },
    ).catch(() => null);
    if (!res || !res.ok) setError("Couldn't remove that section.");
    setBusy(false);
    router.refresh();
  }

  async function addSection(section: DraftSection): Promise<string | null> {
    const j = await send(`/api/admin/courses/${courseId}/lessons/${lesson.id}`, {
      method: "POST",
      body: sectionForm(section),
    });
    if (!j.ok) return j.message ?? "Couldn't add the section.";
    setAdding(false);
    router.refresh();
    return null;
  }

  return (
    <div className="rounded-2xl border border-cocoa-700/12 bg-cream-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-bone-100 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-cocoa-700">
          Page {lesson.sequence}
        </span>
        {!locked ? (
          <button
            type="button"
            onClick={removeLesson}
            disabled={busy}
            className="text-[0.72rem] uppercase tracking-[0.08em] text-ink-400 transition hover:text-maroon-800 disabled:opacity-40"
          >
            remove page
          </button>
        ) : null}
      </div>

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={rename}
        readOnly={locked}
        placeholder="Lesson title"
        className={cn(
          "mt-2 w-full rounded-2xl border border-cocoa-700/20 bg-white px-4 py-2.5 text-sm text-ink-900 outline-none transition",
          locked ? "cursor-default opacity-80" : "focus:border-maroon-700",
        )}
      />

      {lesson.sections.length > 0 ? (
        <ol className="mt-3 space-y-2">
          {lesson.sections.map((s) => (
            <SectionCard
              key={s.id}
              courseId={courseId}
              section={s}
              locked={locked}
              onRemove={() => removeSection(s.id)}
              busy={busy}
            />
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-xs text-ink-400">Nothing on this page yet.</p>
      )}

      {error ? <p className="mt-2 text-xs text-maroon-800">{error}</p> : null}

      {!locked ? (
        <>
          <AnimatePresence>
            {adding ? <NewSection onAdd={addSection} /> : null}
          </AnimatePresence>

          <button
            type="button"
            onClick={() => setAdding((s) => !s)}
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-dashed border-cocoa-700/30 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700 hover:text-maroon-800"
          >
            {adding ? (
              <>
                <IconClose className="h-3.5 w-3.5" />
                cancel
              </>
            ) : (
              <>
                <IconPlus className="h-4 w-4" />
                add new section
              </>
            )}
          </button>
        </>
      ) : null}
    </div>
  );
}

/* ─── One section, as stored ─────────────────────────────────────────── */

function SectionCard({
  courseId,
  section,
  locked,
  onRemove,
  busy,
}: {
  /** Absent while the section is still only in the new-course form. */
  courseId?: string;
  section: CourseSection;
  locked: boolean;
  onRemove: () => void;
  busy: boolean;
}) {
  return (
    <li className="rounded-xl border border-cocoa-700/10 bg-bone-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-mono text-[0.72rem] text-ink-400">
            {String(section.sequence).padStart(2, "0")}
          </span>
          <span className="rounded-full bg-maroon-50 px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-maroon-800">
            {SECTION_TYPES.find((t) => t.id === section.type)?.label ??
              section.type}
          </span>
          <p className="truncate text-sm text-ink-900">
            {section.title || <span className="text-ink-400">Untitled</span>}
          </p>
        </div>
        {!locked ? (
          <button
            type="button"
            onClick={onRemove}
            disabled={busy}
            aria-label={`Remove ${section.title || "section"}`}
            className="text-ink-400 transition hover:text-maroon-800 disabled:opacity-40"
          >
            <IconClose className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {section.type === "description" && section.body ? (
        <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap pl-7 text-xs text-ink-700">
          {section.body}
        </p>
      ) : null}

      {section.type === "file" && section.fileName ? (
        courseId ? (
          <a
            href={`/api/admin/courses/${courseId}/sections/${section.id}`}
            target="_blank"
            rel="noreferrer"
            className="mt-1.5 block truncate pl-7 text-xs text-maroon-800 underline"
          >
            {section.fileName}
          </a>
        ) : (
          // Not uploaded yet, so nothing to open until the course is saved.
          <p className="mt-1.5 truncate pl-7 text-xs text-ink-700">
            {section.fileName}
          </p>
        )
      ) : null}

      {section.type === "multiplechoice" ? (
        <div className="mt-1.5 pl-7">
          {section.body ? (
            <p className="text-xs text-ink-700">{section.body}</p>
          ) : null}
          <ul className="mt-1 space-y-0.5">
            {section.options.map((o) => (
              <li key={o.id} className="flex items-center gap-1.5 text-xs">
                <span
                  className={cn(
                    "inline-block h-2.5 w-2.5 rounded-full border",
                    o.isCorrect
                      ? "border-maroon-800 bg-maroon-800"
                      : "border-cocoa-700/30",
                  )}
                />
                <span className={o.isCorrect ? "font-medium text-ink-900" : "text-ink-400"}>
                  {o.text}
                </span>
                {o.isCorrect ? (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-emerald-900">
                    Correct answer
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </li>
  );
}

/* ─── Adding a section ───────────────────────────────────────────────── */

/**
 * The section editor. It hands the finished section to `onAdd`, which
 * either saves it to a draft's page straight away or, in the new-course
 * form, keeps it on the page until the course itself is saved. `onAdd`
 * answers with a reason when the section didn't go in.
 */
function NewSection({
  onAdd,
}: {
  onAdd: (section: DraftSection) => Promise<string | null>;
}) {
  const [title, setTitle] = React.useState("");
  const [type, setType] = React.useState<SectionType>("description");
  const [body, setBody] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [options, setOptions] = React.useState([
    { text: "", isCorrect: false },
    { text: "", isCorrect: false },
  ]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  async function save() {
    const section: DraftSection = {
      key: nextKey(),
      title: title.trim(),
      type,
      body: type === "file" ? "" : body,
      file: type === "file" ? file : null,
      options:
        type === "multiplechoice" ? options.filter((o) => o.text.trim()) : [],
    };

    // The server's own refusals, made here as well: a section held in the
    // new-course form would otherwise only fail once the course is saving.
    const refused =
      type === "multiplechoice" && !body.trim()
        ? "Type the question."
        : type === "multiplechoice" && section.options.length < 2
        ? "A question needs at least two options."
        : type === "multiplechoice" &&
            section.options.filter((o) => o.isCorrect).length !== 1
          ? "Mark the correct answer: click \"Correct answer\" beside the right option."
        : type === "file" && !file
          ? "Choose a file for this section."
          : type === "file" && file && file.size > MAX_FILE_BYTES
            ? "That file is over 25 MB."
            : null;
    if (refused) {
      setError(refused);
      return;
    }

    setBusy(true);
    setError(null);
    const problem = await onAdd(section);
    setBusy(false);
    if (problem) setError(problem);
  }

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="mt-3 space-y-3 rounded-2xl border border-dashed border-maroon-700/30 bg-white p-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="title"
          className="w-full rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
        />

        <div className="flex flex-wrap gap-2">
          {SECTION_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setType(t.id)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm transition",
                type === t.id
                  ? "border-maroon-800 bg-maroon-800 text-cream-50"
                  : "border-cocoa-700/25 text-ink-900 hover:border-maroon-700/50",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {type === "description" ? (
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            placeholder="(this is where to put description)"
            className="w-full rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-3 text-sm leading-relaxed text-ink-900 outline-none focus:border-maroon-700"
          />
        ) : null}

        {type === "file" ? (
          <div>
            <input
              ref={fileRef}
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-ink-900 file:mr-3 file:rounded-full file:border-0 file:bg-maroon-800 file:px-4 file:py-2 file:text-xs file:font-medium file:text-cream-50"
            />
            {file ? (
              <p className="mt-2 flex items-center gap-2 text-xs text-ink-900">
                <span className="truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                  aria-label="Remove file"
                  className="text-ink-400 transition hover:text-maroon-800"
                >
                  <IconClose className="h-3 w-3" />
                </button>
              </p>
            ) : null}
            <p className="mt-1.5 text-[0.72rem] text-ink-400">
              Video, image, slides or a document. Max 25 MB.
            </p>
          </div>
        ) : null}

        {type === "multiplechoice" ? (
          <div className="space-y-2">
            <input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="The question"
              className="w-full rounded-2xl border-0 border-b border-cocoa-700/40 bg-transparent px-1 py-2 text-sm text-ink-900 outline-none focus:border-maroon-700"
            />
            <p className="text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
              Options · mark the correct answer
            </p>
            <div role="radiogroup" aria-label="Correct answer" className="space-y-2">
              {options.map((o, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex flex-wrap items-center gap-2 rounded-xl border p-1.5 transition",
                    o.isCorrect
                      ? "border-emerald-600/40 bg-emerald-50/70"
                      : "border-transparent",
                  )}
                >
                  <input
                    value={o.text}
                    onChange={(e) =>
                      setOptions((prev) =>
                        prev.map((p, j) =>
                          i === j ? { ...p, text: e.target.value } : p,
                        ),
                      )
                    }
                    placeholder={`Option ${i + 1}`}
                    aria-label={`Option ${i + 1}`}
                    className="min-w-0 flex-1 rounded-xl border border-cocoa-700/15 bg-cream-50 px-3 py-1.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
                  />
                  <button
                    type="button"
                    role="radio"
                    aria-checked={o.isCorrect}
                    aria-label={`Option ${i + 1} is the correct answer`}
                    onClick={() =>
                      setOptions((prev) =>
                        prev.map((p, j) => ({ ...p, isCorrect: i === j })),
                      )
                    }
                    className={cn(
                      "inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition",
                      o.isCorrect
                        ? "border-emerald-700 bg-emerald-700 text-white"
                        : "border-cocoa-700/25 bg-white text-ink-700 hover:border-emerald-700 hover:text-emerald-800",
                    )}
                  >
                    {o.isCorrect ? <IconCheck className="h-3.5 w-3.5" /> : null}
                    {o.isCorrect ? "Correct answer" : "Mark as correct"}
                  </button>
                  {options.length > 2 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setOptions((prev) => prev.filter((_, j) => j !== i))
                      }
                      aria-label={`Remove option ${i + 1}`}
                      className="grid h-8 w-8 place-items-center rounded-full text-ink-400 transition hover:bg-bone-100 hover:text-maroon-800"
                    >
                      <IconClose className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                setOptions((prev) => [...prev, { text: "", isCorrect: false }])
              }
              className="flex items-center gap-2 text-sm text-ink-400 transition hover:text-maroon-800"
            >
              <span className="grid h-4 w-4 place-items-center rounded-full border-2 border-cocoa-700/25" />
              add option
            </button>
            <p className="text-[0.72rem] text-ink-400">
              Learners pick an option and press Check answer; the one marked
              correct is shown as the right answer.
            </p>
          </div>
        ) : null}

        {error ? <p className="text-xs text-maroon-800">{error}</p> : null}

        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="btn-primary disabled:opacity-40"
        >
          {busy ? "Adding…" : "Add section"}
        </button>
      </div>
    </motion.div>
  );
}

/* ─── New course ─────────────────────────────────────────────────────── */

/**
 * The whole course in one form: its details, its pages and what is on
 * them, then save draft or publish. Pages and sections are held in the
 * form until one of those is pressed, so a course abandoned half-way
 * through leaves nothing behind.
 *
 * Saving is several calls — the course, then each page, then each
 * section in order — through the same endpoints a draft is edited with.
 * The course goes first, so if a later step fails there is a draft to
 * finish rather than a lost form; and nothing is published until every
 * page and section has gone in.
 */
function NewCourse({
  onCancel,
  onSaved,
}: {
  onCancel: () => void;
  onSaved: (result: { id: string; published: boolean; notice: string }) => void;
}) {
  const [title, setTitle] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [category, setCategory] = React.useState<string>(courseCategories[0]);
  // Courses are no longer sold (the client's review of 3 October 2026):
  // access comes from a company's project, so every course is saved
  // without a tier or price.
  const tier = "free" as const;
  // Self-paced, or used in sessions and opened with the session code
  // (the team's paper, 13 October 2026).
  const [delivery, setDelivery] = React.useState<"async" | "sync">("async");
  const [level, setLevel] = React.useState(LEVELS[0]);
  const [duration, setDuration] = React.useState("");
  const [cover, setCover] = React.useState<string | null>(null);
  const [pages, setPages] = React.useState<DraftPage[]>([]);
  const [busy, setBusy] = React.useState(false);
  /** Which step a save has reached — it can be a dozen calls long. */
  const [progress, setProgress] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [confirming, setConfirming] = React.useState(false);

  const sectionCount = pages.reduce((n, p) => n + p.sections.length, 0);
  const titled = title.trim().length >= 3;
  // The store's rule for publishing, applied before anything is saved.
  const publishable = titled && pages.length > 0 && sectionCount > 0;

  function pickCover(f: File | null) {
    if (!f) return setCover(null);
    if (f.size > 3 * 1024 * 1024) {
      setError("Cover images should be under 3 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCover(String(reader.result));
    reader.readAsDataURL(f);
  }

  function addPage() {
    setPages((prev) => [
      ...prev,
      { key: nextKey(), title: `Lesson ${prev.length + 1}`, sections: [] },
    ]);
  }

  function editPage(key: string, change: (page: DraftPage) => DraftPage) {
    setPages((prev) => prev.map((p) => (p.key === key ? change(p) : p)));
  }

  async function save(publish: boolean) {
    setBusy(true);
    setError(null);
    const name = title.trim();
    const why = (m?: string) => (m ? `: ${m.replace(/\.$/, "")}` : "");
    let id: string | null = null;
    try {
      setProgress("Saving the course…");
      const created = await send<{ course: { id: string } }>("/api/admin/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: name,
          tagline,
          category,
          tier,
          delivery,
          level,
          duration,
          price: null,
          instructor: "Coach Tina Sioson",
          coverImage: cover,
        }),
      });
      if (!created.ok || !created.course) {
        setConfirming(false);
        setError(created.message ?? "Couldn't create the course.");
        return;
      }
      const courseId = created.course.id;
      id = courseId;

      for (const [i, page] of pages.entries()) {
        setProgress(`Saving page ${i + 1} of ${pages.length}…`);
        const added = await send<{ lesson: { id: string } }>(
          `/api/admin/courses/${courseId}/lessons`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: page.title.trim() || `Lesson ${i + 1}` }),
          },
        );
        if (!added.ok || !added.lesson) {
          throw new Error(`it stopped at page ${i + 1}${why(added.message)}`);
        }
        for (const [j, section] of page.sections.entries()) {
          const put = await send(
            `/api/admin/courses/${courseId}/lessons/${added.lesson.id}`,
            { method: "POST", body: sectionForm(section) },
          );
          if (!put.ok) {
            throw new Error(
              `it stopped at section ${j + 1} of page ${i + 1}${why(put.message)}`,
            );
          }
        }
      }

      if (publish) {
        setProgress("Publishing…");
        const done = await send(`/api/admin/courses/${courseId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "publish" }),
        });
        if (!done.ok) {
          onSaved({
            id: courseId,
            published: false,
            notice: `“${name}” is saved as a draft, but it couldn’t be published${why(done.message)}. Publish it from the draft below.`,
          });
          return;
        }
      }

      onSaved({
        id: courseId,
        published: publish,
        notice: publish
          ? `“${name}” is published — it’s in the catalog below.`
          : `“${name}” is saved as a draft. Publish it when it’s ready, or delete the draft.`,
      });
    } catch (e) {
      // Only reachable once the course exists: what got through stays as
      // a draft, opened below, and none of it is published.
      if (id) {
        onSaved({
          id,
          published: false,
          notice: `“${name}” is saved as a draft, but ${
            e instanceof Error ? e.message : "not all of it went in"
          }. Add the rest below, then publish.`,
        });
      } else {
        setError("Network error.");
      }
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="mt-5 space-y-3 rounded-2xl border border-dashed border-maroon-700/30 bg-bone-50/60 p-5">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Course title"
          required
          minLength={3}
          className="w-full rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
        />
        <textarea
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          rows={2}
          placeholder="Description — what it teaches, in a line or two"
          className="w-full rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
        />

        <fieldset>
          <legend className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-ink-400">
            Delivery
          </legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {(
              [
                ["async", "Asynchronous", "Self-paced — open any time once it is shared with a company's team."],
                ["sync", "Synchronous", "Used in a session — opens with the code the consultant gives out that day."],
              ] as const
            ).map(([value, label, note]) => (
              <label
                key={value}
                className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border px-4 py-2.5 text-sm transition ${
                  delivery === value ? "border-maroon-700 bg-maroon-50" : "border-cocoa-700/20 bg-cream-50"
                }`}
              >
                <input
                  type="radio"
                  name="delivery"
                  value={value}
                  checked={delivery === value}
                  onChange={() => setDelivery(value)}
                  className="mt-1 accent-maroon-800"
                />
                <span>
                  <span className="block font-medium text-ink-900">{label}</span>
                  <span className="block text-xs text-ink-400">{note}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-ink-400">
              Category
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
            >
              {courseCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-ink-400">
              Level
            </span>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
            >
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-ink-400">
              Time
            </span>
            <input
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="e.g. 3h 20m"
              className="mt-1 w-full rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
            />
          </label>
        </div>

        {/* The cover is what the Learning Hub card shows. Held as a data
            URL and previewed here, because picking a cover you can't see
            is guesswork. */}
        <div className="flex flex-wrap items-center gap-3">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cover}
              alt="Course cover preview"
              className="h-16 w-24 rounded-xl object-cover ring-1 ring-cocoa-700/15"
            />
          ) : (
            <span className="grid h-16 w-24 place-items-center rounded-xl bg-bone-100 text-[0.7rem] uppercase tracking-[0.12em] text-ink-400">
              cover
            </span>
          )}
          <div>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => pickCover(e.target.files?.[0] ?? null)}
              className="block text-xs text-ink-900 file:mr-3 file:rounded-full file:border-0 file:bg-maroon-800 file:px-3 file:py-1.5 file:text-xs file:text-cream-50"
            />
            <p className="mt-1 text-[0.72rem] text-ink-400">
              Shown on the course card in the Learning Hub. Under 3 MB.
            </p>
          </div>
        </div>

        {/* The pages, in the same form, so a course can be written and
            published in one sitting — the page and section editor a saved
            draft has, held here until the course is saved. */}
        <div className="border-t border-cocoa-700/10 pt-4">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-ink-400">
            Pages · {pages.length}
          </p>
          {pages.length === 0 ? (
            <p className="mt-2 text-sm text-ink-400">
              No pages yet. A course needs at least one page with something on
              it before it can be published.
            </p>
          ) : (
            <div className="mt-2.5 space-y-4">
              {pages.map((page, i) => (
                <DraftPageEditor
                  key={page.key}
                  page={page}
                  number={i + 1}
                  disabled={busy}
                  onTitle={(t) => editPage(page.key, (p) => ({ ...p, title: t }))}
                  onRemove={() =>
                    setPages((prev) => prev.filter((p) => p.key !== page.key))
                  }
                  onAddSection={(s) =>
                    editPage(page.key, (p) => ({ ...p, sections: [...p.sections, s] }))
                  }
                  onRemoveSection={(key) =>
                    editPage(page.key, (p) => ({
                      ...p,
                      sections: p.sections.filter((s) => s.key !== key),
                    }))
                  }
                />
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={addPage}
            disabled={busy}
            className="mt-4 inline-flex items-center gap-2 rounded-full border border-dashed border-cocoa-700/30 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700 hover:text-maroon-800 disabled:opacity-40"
          >
            <IconPlus className="h-4 w-4" />
            add page
          </button>
        </div>

        {error ? <p className="text-xs text-maroon-800">{error}</p> : null}

        {/* ── cancel / save draft / publish ─────────────────────────── */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-cocoa-700/10 pt-4">
          <p className="mr-auto max-w-md text-xs text-ink-400">
            {progress ??
              (!titled
                ? "Give the course a title to save it."
                : publishable
                  ? "Save it as a draft to finish later, or publish it now."
                  : "Add a page with at least one section before publishing. A draft can be saved any time.")}
          </p>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-full px-4 py-2 text-sm text-ink-400 transition hover:text-maroon-800 disabled:opacity-40"
          >
            cancel
          </button>
          <button
            type="button"
            onClick={() => save(false)}
            disabled={busy || !titled}
            className="rounded-full border border-cocoa-700/20 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700 disabled:opacity-40"
          >
            {busy && !confirming ? "Saving…" : "save draft"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={busy || !publishable}
            className="btn-primary disabled:opacity-40"
          >
            publish
          </button>
        </div>
      </div>

      <AnimatePresence>
        {confirming ? (
          <PublishConfirm
            summary={{
              title: title.trim(),
              lessons: pages.length,
              sections: sectionCount,
              tier,
              price: null,
            }}
            busy={busy}
            busyLabel={progress}
            onCancel={() => {
              if (!busy) setConfirming(false);
            }}
            onConfirm={() => save(true)}
          />
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

/** A page of the new-course form: LessonEditor, for a page not saved yet. */
function DraftPageEditor({
  page,
  number,
  disabled,
  onTitle,
  onRemove,
  onAddSection,
  onRemoveSection,
}: {
  page: DraftPage;
  number: number;
  disabled: boolean;
  onTitle: (title: string) => void;
  onRemove: () => void;
  onAddSection: (section: DraftSection) => void;
  onRemoveSection: (key: string) => void;
}) {
  const [adding, setAdding] = React.useState(false);

  return (
    <div className="rounded-2xl border border-cocoa-700/12 bg-cream-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-bone-100 px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] text-cocoa-700">
          Page {number}
        </span>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className="text-[0.72rem] uppercase tracking-[0.08em] text-ink-400 transition hover:text-maroon-800 disabled:opacity-40"
        >
          remove page
        </button>
      </div>

      <input
        value={page.title}
        onChange={(e) => onTitle(e.target.value)}
        placeholder="Lesson title"
        className="mt-2 w-full rounded-2xl border border-cocoa-700/20 bg-white px-4 py-2.5 text-sm text-ink-900 outline-none transition focus:border-maroon-700"
      />

      {page.sections.length > 0 ? (
        <ol className="mt-3 space-y-2">
          {page.sections.map((s, i) => (
            <SectionCard
              key={s.key}
              section={asPreview(s, i)}
              locked={false}
              onRemove={() => onRemoveSection(s.key)}
              busy={disabled}
            />
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-xs text-ink-400">Nothing on this page yet.</p>
      )}

      <AnimatePresence>
        {adding ? (
          <NewSection
            onAdd={async (s) => {
              onAddSection(s);
              setAdding(false);
              return null;
            }}
          />
        ) : null}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setAdding((s) => !s)}
        disabled={disabled}
        className="mt-3 inline-flex items-center gap-2 rounded-full border border-dashed border-cocoa-700/30 px-4 py-2 text-sm text-ink-900 transition hover:border-maroon-700 hover:text-maroon-800 disabled:opacity-40"
      >
        {adding ? (
          <>
            <IconClose className="h-3.5 w-3.5" />
            cancel
          </>
        ) : (
          <>
            <IconPlus className="h-4 w-4" />
            add new section
          </>
        )}
      </button>
    </div>
  );
}

/** A held section in the shape SectionCard draws, so both lists look alike. */
function asPreview(s: DraftSection, index: number): CourseSection {
  return {
    id: s.key,
    lessonId: "",
    title: s.title,
    type: s.type,
    body: s.body || null,
    fileName: s.file?.name ?? null,
    fileType: s.file?.type ?? null,
    fileSize: s.file?.size ?? null,
    hasFile: Boolean(s.file),
    sequence: index + 1,
    options: s.options.map((o, j) => ({
      id: `${s.key}-${j}`,
      text: o.text,
      isCorrect: o.isCorrect,
      sequence: j + 1,
    })),
  };
}
