"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-maroon-700/30 focus-visible:ring-offset-2 focus-visible:ring-offset-cream-50";

/**
 * "Are you sure?" before something is sent (client, 25 November 2026:
 * a confirmation before a booking goes through).
 *
 * A proper dialog: focus goes to the confirm button and back to whatever
 * opened it, Tab stays inside, Escape or a click outside cancels.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = "Go back",
  busy,
  busyLabel = "Sending…",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  busyLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const boxRef = React.useRef<HTMLDivElement>(null);
  const confirmRef = React.useRef<HTMLButtonElement>(null);
  const ids = React.useId();

  React.useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => confirmRef.current?.focus(), 40);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      back?.focus?.();
    };
  }, [open]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape" && !busy) {
      e.stopPropagation();
      onCancel();
      return;
    }
    if (e.key !== "Tab" || !boxRef.current) return;
    const f = Array.from(boxRef.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[130] flex items-end justify-center bg-ink-900/50 p-3 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => !busy && onCancel()}
        >
          <motion.div
            ref={boxRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`${ids}-t`}
            aria-describedby={children ? `${ids}-d` : undefined}
            onKeyDown={onKeyDown}
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            className="w-full max-w-md rounded-3xl bg-cream-50 p-6 shadow-glow sm:p-7 max-h-[calc(100dvh-2rem)] overflow-y-auto"
          >
            <h2 id={`${ids}-t`} className="font-display text-2xl text-ink-900">
              {title}
            </h2>
            {children ? (
              <div id={`${ids}-d`} className="mt-3 text-sm leading-relaxed text-ink-700">
                {children}
              </div>
            ) : null}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onCancel}
                disabled={busy}
                className={cn("btn-ghost justify-center disabled:opacity-50", FOCUS)}
              >
                {cancelLabel}
              </button>
              <button
                ref={confirmRef}
                type="button"
                onClick={onConfirm}
                disabled={busy}
                aria-busy={busy || undefined}
                className={cn("btn-primary justify-center disabled:opacity-60", FOCUS)}
              >
                {busy ? busyLabel : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
