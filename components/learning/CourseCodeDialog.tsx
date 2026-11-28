"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { IconClose, IconLock } from "@/components/icons/Icon";

/**
 * "Enter the session code" (client, 10 October 2026). A shared course
 * opens once its attendee types the code the admin showed at the session;
 * the same code records their attendance. Opened from a locked course on
 * the Learning Hub, or with no course from "Have a session code?".
 */
export function CourseCodeDialog({
  open,
  course,
  onClose,
  intro,
}: {
  open: boolean;
  /** The course they clicked; null when entering a code on its own. */
  course: { id: string; title: string } | null;
  onClose: () => void;
  /** Said instead of the usual line — the pop-up after a held session uses it. */
  intro?: React.ReactNode;
}) {
  const router = useRouter();
  const [mounted, setMounted] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const input = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => setMounted(true), []);
  React.useEffect(() => {
    if (!open) return;
    setCode("");
    setError(null);
    setBusy(false);
    const t = window.setTimeout(() => input.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/learning/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, ...(course ? { courseId: course.id } : {}) }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; courseId?: string | null };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "That didn't work. Try again.");
        setBusy(false);
        return;
      }
      const go = course?.id ?? j.courseId;
      if (go) router.push(`/learning-hub/${encodeURIComponent(go)}`);
      else {
        router.refresh();
        onClose();
      }
    } catch {
      setError("Network error — check your connection.");
      setBusy(false);
    }
  }

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="code"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] grid place-items-center bg-ink-900/45 p-4 backdrop-blur-sm"
          onMouseDown={() => (busy ? null : onClose())}
        >
          <motion.form
            onSubmit={submit}
            onMouseDown={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="code-title"
            className="w-full max-w-sm rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 shadow-warm-glow max-h-[calc(100dvh-2rem)] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-maroon-800 text-cream-50">
                <IconLock className="h-5 w-5" />
              </span>
              <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 rounded-full p-2 text-ink-400 hover:bg-bone-100">
                <IconClose className="h-4 w-4" />
              </button>
            </div>
            <h2 id="code-title" className="mt-3 font-display text-xl text-ink-900">
              Enter the session code
            </h2>
            <p className="mt-1 text-sm text-ink-400">
              {intro ? (
                intro
              ) : course ? (
                <>
                  <span className="font-medium text-ink-900">{course.title}</span> opens with the code
                  Coach Tina&rsquo;s team shows at your session. Typing it also records your attendance.
                </>
              ) : (
                "Type the code shown at your session. It opens that day's course and records your attendance."
              )}
            </p>
            <input
              ref={input}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={12}
              autoComplete="off"
              spellCheck={false}
              aria-label="Session code"
              placeholder="e.g. K7P2QX"
              className="mt-4 w-full rounded-2xl border border-cocoa-700/15 bg-white px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.08em] text-ink-900 outline-none placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-ink-400/70 focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
            />
            {error ? (
              <p role="alert" className="mt-2 text-xs font-medium text-maroon-800">
                {error}
              </p>
            ) : null}
            <button type="submit" disabled={busy || code.trim().length < 4} className="btn-primary mt-4 w-full justify-center disabled:opacity-50">
              {busy ? "Checking…" : course ? "Open the course" : "Check in"}
            </button>
            {intro ? (
              <button type="button" onClick={onClose} className="mt-2 w-full text-center text-xs text-ink-400 underline hover:text-maroon-800">
                Later
              </button>
            ) : null}
          </motion.form>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
