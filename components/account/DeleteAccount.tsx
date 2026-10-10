"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Delete account, at the bottom of a customer's Manage profile. Nothing
 * happens on the first click: a pop-up asks whether they are sure (the
 * client's list of 7 October 2026), and only "Yes, delete my account"
 * goes ahead. They are signed out and land on the home page.
 */
export function DeleteAccount({ email }: { email: string }) {
  const [open, setOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const cancelRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => setMounted(true), []);

  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, busy]);

  async function confirmDelete() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        setError(j.error ?? "The account couldn't be deleted. Try again.");
        setBusy(false);
        return;
      }
      // A full load, so every part of the page forgets the account.
      window.location.assign("/?account=deleted");
    } catch {
      setError("Network error — check your connection.");
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-xs text-ink-400">
          Deleting your account signs you out and removes your access to your appointments, courses
          and billing here. It can&rsquo;t be undone.
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="shrink-0 rounded-full border border-maroon-800/40 px-4 py-1.5 text-xs font-semibold text-maroon-800 transition hover:bg-maroon-800 hover:text-cream-50"
        >
          Delete account
        </button>
      </div>

      {mounted
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <motion.div
                  key="backdrop"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[80] grid place-items-center bg-ink-900/45 p-4 backdrop-blur-sm"
                  onClick={() => (busy ? null : setOpen(false))}
                >
                  <motion.div
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="delete-title"
                    aria-describedby="delete-text"
                    initial={{ opacity: 0, y: 16, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 shadow-warm-glow sm:p-7"
                  >
                    <h2 id="delete-title" className="font-display text-2xl text-ink-900">
                      Delete your account?
                    </h2>
                    <p id="delete-text" className="mt-3 text-sm leading-relaxed text-ink-400">
                      Are you sure you want to delete the account for{" "}
                      <span className="font-medium text-ink-900">{email}</span>? You&rsquo;ll be signed
                      out and won&rsquo;t be able to sign in with it again. This can&rsquo;t be undone.
                    </p>
                    {error ? (
                      <p role="alert" className="mt-4 rounded-2xl bg-maroon-50 px-4 py-3 text-xs text-maroon-800">
                        {error}
                      </p>
                    ) : null}
                    <div className="mt-6 flex flex-wrap justify-end gap-2">
                      <button
                        ref={cancelRef}
                        type="button"
                        disabled={busy}
                        onClick={() => setOpen(false)}
                        className="rounded-full border border-cocoa-700/15 bg-white px-5 py-2.5 text-sm font-medium text-ink-900 transition hover:border-maroon-700/40 disabled:opacity-60"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={confirmDelete}
                        className="rounded-full bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-cream-50 transition hover:bg-maroon-700 disabled:opacity-60"
                      >
                        {busy ? "Deleting…" : "Yes, delete my account"}
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}
