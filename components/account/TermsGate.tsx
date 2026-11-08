"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { useSiteUser } from "@/components/layout/AuthMenu";
import {
  TERMS_SECTIONS,
  TERMS_UPDATED,
  acceptTerms,
  hasAcceptedTerms,
} from "@/lib/terms";
import { IconCheck } from "@/components/icons/Icon";

/** Screens where a pop-up would get in the way of logging in or out. */
const SKIP = ["/login", "/register", "/forgot-password", "/reset-password"];

/**
 * Terms and Conditions at every customer log-in (client, 9 November 2026).
 *
 * Until this log-in has accepted them (lib/terms.ts), a signed-in
 * customer sees the terms over the page and can't use the site behind
 * them: "I accept" carries on, "Log out" leaves. Staff are not asked —
 * they only ever see their console, which doesn't render this.
 */
export function TermsGate() {
  const pathname = usePathname();
  const { user, loaded } = useSiteUser();
  const [accepted, setAccepted] = React.useState(true);
  const [scrolledToEnd, setScrolledToEnd] = React.useState(false);
  const bodyRef = React.useRef<HTMLDivElement>(null);

  // Read on the client only, after each identity check.
  React.useEffect(() => {
    if (loaded) setAccepted(hasAcceptedTerms());
  }, [loaded, user, pathname]);

  const open =
    loaded &&
    user?.role === "client" &&
    !accepted &&
    !SKIP.includes(pathname ?? "");

  // The page behind doesn't scroll while the terms are up.
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // A short screen may show the whole text at once — then there is
  // nothing to scroll and "I accept" is ready straight away.
  React.useEffect(() => {
    if (!open) return;
    const el = bodyRef.current;
    if (el && el.scrollHeight <= el.clientHeight + 8) setScrolledToEnd(true);
  }, [open]);

  if (!open) return null;

  function onScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setScrolledToEnd(true);
  }

  function accept() {
    acceptTerms();
    setAccepted(true);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] grid place-items-center bg-ink-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="card flex max-h-[min(40rem,calc(100vh-2rem))] w-full max-w-2xl flex-col overflow-hidden"
      >
        <header className="border-b border-cocoa-700/10 px-6 pb-4 pt-6 sm:px-8">
          <h2 id="terms-title" className="font-display text-2xl text-ink-900">
            Terms and Conditions
          </h2>
          <p className="mt-1 text-sm text-ink-400">
            Please read and accept these before you continue. Last updated {TERMS_UPDATED}.
          </p>
        </header>

        <div
          ref={bodyRef}
          onScroll={onScroll}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5 text-justify text-sm leading-relaxed text-ink-700 sm:px-8"
        >
          {TERMS_SECTIONS.map((s) => (
            <section key={s.heading}>
              <h3 className="font-display text-lg text-ink-900">{s.heading}</h3>
              {s.body.map((p, i) => (
                <p key={i} className="mt-1.5 text-sm">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-cocoa-700/10 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <form action="/api/auth/signout" method="post">
            <button type="submit" className="text-sm font-medium text-maroon-800 underline-grow">
              Log out
            </button>
          </form>
          <div className="flex flex-col items-stretch gap-1 sm:items-end">
            <button
              type="button"
              onClick={accept}
              disabled={!scrolledToEnd}
              className="btn-primary justify-center px-6 py-2.5 text-sm"
            >
              <IconCheck className="h-4 w-4" />
              I accept the Terms and Conditions
            </button>
            {!scrolledToEnd ? (
              <span className="text-center text-[0.7rem] text-ink-400 sm:text-right">
                Scroll to the end to accept.
              </span>
            ) : null}
          </div>
        </footer>
      </motion.div>
    </div>,
    document.body,
  );
}
