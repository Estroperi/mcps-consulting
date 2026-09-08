"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { ManagedCourse, CourseMaterialKind } from "@/lib/db/store";
import { IconPlus, IconCheck, IconClose } from "@/components/icons/Icon";

const KINDS: Array<{ id: CourseMaterialKind; label: string; hint: string }> = [
  { id: "lesson", label: "Lesson", hint: "Written or mixed teaching material" },
  { id: "video", label: "Video", hint: "A recording learners watch" },
  { id: "worksheet", label: "Worksheet", hint: "Something they fill in" },
  { id: "reading", label: "Reading", hint: "Background material" },
  { id: "assessment", label: "Quiz", hint: "Checks what they took in" },
];

/**
 * Authoring the catalog.
 *
 * The whole screen turns on one distinction. A draft is the author's:
 * editable, deletable, invisible to learners. A published course belongs
 * to the people who enrolled in it, so it can no longer be edited or
 * deleted — only added to. The UI states that before publishing rather
 * than after, because there is no unpublish and an admin who learns the
 * rule from an error message has already lost the choice.
 */
export function CourseAuthoring({ courses }: { courses: ManagedCourse[] }) {
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(null);

  const drafts = courses.filter((c) => !c.published);
  const published = courses.filter((c) => c.published);

  return (
    <div className="space-y-6">
      <article className="card p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink-900">Your courses</h2>
            <p className="mt-1 max-w-xl text-xs text-ink-400">
              Drafts are yours to change. Publishing puts a course in the
              catalog for good — after that you can keep adding material, but
              the course itself can&rsquo;t be edited or deleted.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreating((s) => !s)}
            className="btn-primary"
          >
            <IconPlus className="h-4 w-4" />
            {creating ? "Cancel" : "New course"}
          </button>
        </div>

        <AnimatePresence>
          {creating ? (
            <NewCourse onDone={() => { setCreating(false); router.refresh(); }} />
          ) : null}
        </AnimatePresence>

        {courses.length === 0 && !creating ? (
          <p className="mt-6 text-sm text-ink-400">
            No courses authored here yet. The eight in the Learning Hub are the
            seeded catalog and are managed in code.
          </p>
        ) : null}

        {drafts.length > 0 ? (
          <section className="mt-6">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
              Drafts · {drafts.length}
            </p>
            <div className="mt-2.5 space-y-2">
              {drafts.map((c) => (
                <CourseRow
                  key={c.id}
                  course={c}
                  open={openId === c.id}
                  onToggle={() => setOpenId(openId === c.id ? null : c.id)}
                />
              ))}
            </div>
          </section>
        ) : null}

        {published.length > 0 ? (
          <section className="mt-6">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
              Published · {published.length}
            </p>
            <div className="mt-2.5 space-y-2">
              {published.map((c) => (
                <CourseRow
                  key={c.id}
                  course={c}
                  open={openId === c.id}
                  onToggle={() => setOpenId(openId === c.id ? null : c.id)}
                />
              ))}
            </div>
          </section>
        ) : null}
      </article>
    </div>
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
  const [confirmPublish, setConfirmPublish] = React.useState(false);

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
        return false;
      }
      setConfirmPublish(false);
      router.refresh();
      return true;
    } catch {
      setError("Network error.");
      return false;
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
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-ink-900">{course.title}</p>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.16em]",
                course.published
                  ? "bg-maroon-800 text-cream-50"
                  : "bg-bone-100 text-cocoa-700",
              )}
            >
              {course.published ? "Published" : "Draft"}
            </span>
            <span className="text-[0.6rem] uppercase tracking-[0.14em] text-ink-400">
              {course.tier}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-ink-400">
            {course.materials.length}{" "}
            {course.materials.length === 1 ? "item" : "items"}
            {course.tagline ? ` · ${course.tagline}` : ""}
          </p>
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
              <Materials course={course} />

              {error ? (
                <p className="mt-3 rounded-2xl border border-maroon-700/25 bg-maroon-50 p-3 text-xs text-maroon-800">
                  {error}
                </p>
              ) : null}

              {!course.published ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-cocoa-700/10 pt-4">
                  <p className="max-w-md text-xs text-ink-400">
                    {course.materials.length === 0
                      ? "Add at least one piece of material before publishing."
                      : "Publishing is permanent — the course can be added to afterwards, but not edited or deleted."}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("DELETE")}
                      className="rounded-full border border-cocoa-700/20 px-3.5 py-1.5 text-xs text-ink-900 transition hover:border-maroon-700 disabled:opacity-40"
                    >
                      Delete draft
                    </button>
                    {confirmPublish ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => act("PATCH", { action: "publish" })}
                          className="btn-primary"
                        >
                          {busy ? "Publishing…" : "Yes, publish for good"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmPublish(false)}
                          className="rounded-full px-3 py-1.5 text-xs text-ink-400"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busy || course.materials.length === 0}
                        onClick={() => setConfirmPublish(true)}
                        className="btn-primary disabled:opacity-40"
                      >
                        Publish
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-4 inline-flex items-center gap-1.5 border-t border-cocoa-700/10 pt-4 text-xs text-maroon-800">
                  <IconCheck className="h-3.5 w-3.5" />
                  Published — material can still be added.
                </p>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ─── Material ───────────────────────────────────────────────────────── */

function Materials({ course }: { course: ManagedCourse }) {
  const router = useRouter();
  const [adding, setAdding] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [kind, setKind] = React.useState<CourseMaterialKind>("lesson");
  const [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("title", title);
      form.set("description", description);
      form.set("kind", kind);
      if (file) form.set("file", file);

      const res = await fetch(`/api/admin/courses/${course.id}/materials`, {
        method: "POST",
        body: form,
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (!res.ok || !j.ok) {
        setError("Couldn't add that.");
        return;
      }
      setTitle("");
      setDescription("");
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      setAdding(false);
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(materialId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/courses/${course.id}/materials?materialId=${materialId}`,
        { method: "DELETE" },
      );
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !j.ok) {
        setError(j.message ?? "Couldn't remove that.");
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
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
          Material
        </p>
        <button
          type="button"
          onClick={() => setAdding((s) => !s)}
          className="rounded-full border border-cocoa-700/20 px-3 py-1 text-[0.65rem] uppercase tracking-[0.14em] text-ink-400 transition hover:border-maroon-700 hover:text-maroon-800"
        >
          {adding ? "Cancel" : "Add material"}
        </button>
      </div>

      {course.materials.length === 0 ? (
        <p className="mt-2 text-sm text-ink-400">Nothing added yet.</p>
      ) : (
        <ol className="mt-2 space-y-1.5">
          {course.materials.map((m, i) => (
            <li
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cream-50 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="font-mono text-[0.65rem] text-ink-400">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="rounded-full bg-bone-100 px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.14em] text-cocoa-700">
                  {KINDS.find((k) => k.id === m.kind)?.label ?? m.kind}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink-900">{m.title}</p>
                  {m.fileName ? (
                    <p className="truncate text-[0.65rem] text-ink-400">
                      {m.fileName}
                    </p>
                  ) : null}
                </div>
              </div>
              {!course.published ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(m.id)}
                  className="shrink-0 text-ink-400 transition hover:text-maroon-800 disabled:opacity-40"
                  aria-label={`Remove ${m.title}`}
                >
                  <IconClose className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </li>
          ))}
        </ol>
      )}

      <AnimatePresence>
        {adding ? (
          <motion.form
            onSubmit={add}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-3 rounded-2xl border border-dashed border-maroon-700/30 bg-cream-50 p-4">
              <div className="flex flex-wrap gap-1.5">
                {KINDS.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setKind(k.id)}
                    title={k.hint}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs transition",
                      kind === k.id
                        ? "border-maroon-800 bg-maroon-800 text-cream-50"
                        : "border-cocoa-700/20 hover:border-maroon-700/40",
                    )}
                  >
                    {k.label}
                  </button>
                ))}
              </div>

              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title"
                required
                className="w-full rounded-2xl border border-cocoa-700/20 bg-white px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
              />
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                placeholder="What learners get from this"
                className="w-full rounded-2xl border border-cocoa-700/20 bg-white px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
              />
              <input
                ref={inputRef}
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-ink-900 file:mr-3 file:rounded-full file:border-0 file:bg-maroon-800 file:px-3 file:py-1.5 file:text-xs file:text-cream-50"
              />
              <p className="text-[0.65rem] text-ink-400">
                A file is optional — a reading or a quiz can be all text. Max
                25 MB.
              </p>

              <button
                type="submit"
                disabled={busy || !title.trim()}
                className="btn-primary disabled:opacity-40"
              >
                {busy ? "Adding…" : "Add"}
              </button>
            </div>
          </motion.form>
        ) : null}
      </AnimatePresence>

      {error ? <p className="mt-2 text-xs text-maroon-800">{error}</p> : null}
    </div>
  );
}

/* ─── New course ─────────────────────────────────────────────────────── */

function NewCourse({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [tier, setTier] = React.useState<"free" | "premium">("free");
  const [level, setLevel] = React.useState("Beginner");
  const [duration, setDuration] = React.useState("");
  const [price, setPrice] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          tagline,
          category,
          tier,
          level,
          duration,
          price: tier === "premium" ? Number(price) || 0 : null,
          instructor: "Coach Tina Sioson",
          highlights: [],
        }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !j.ok) {
        setError(j.message ?? "Couldn't create the course.");
        return;
      }
      onDone();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.form
      onSubmit={submit}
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
        <input
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="One line on what it teaches"
          className="w-full rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category"
            className="rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
          />
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
          >
            <option>Beginner</option>
            <option>Intermediate</option>
            <option>Advanced</option>
          </select>
          <input
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="e.g. 3h 20m"
            className="rounded-2xl border border-cocoa-700/20 bg-cream-50 px-4 py-2.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["free", "premium"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTier(t)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-xs capitalize transition",
                tier === t
                  ? "border-maroon-800 bg-maroon-800 text-cream-50"
                  : "border-cocoa-700/20 hover:border-maroon-700/40",
              )}
            >
              {t}
            </button>
          ))}
          {tier === "premium" ? (
            <input
              type="number"
              min={0}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Price in ₱"
              className="w-36 rounded-full border border-cocoa-700/20 bg-cream-50 px-4 py-1.5 text-sm text-ink-900 outline-none focus:border-maroon-700"
            />
          ) : null}
        </div>

        {error ? <p className="text-xs text-maroon-800">{error}</p> : null}

        <p className="text-xs text-ink-400">
          Created as a draft. Nothing is visible to learners until you publish
          it.
        </p>

        <button
          type="submit"
          disabled={busy || title.trim().length < 3}
          className="btn-primary disabled:opacity-40"
        >
          {busy ? "Creating…" : "Create draft"}
        </button>
      </div>
    </motion.form>
  );
}
