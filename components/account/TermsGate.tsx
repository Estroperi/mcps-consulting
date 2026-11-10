"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { useSiteUser } from "@/components/layout/AuthMenu";
import { isAuthPath, site } from "@/lib/site";
import {
  TERMS_SECTIONS,
  TERMS_UPDATED,
  acceptTerms,
  hasAcceptedTerms,
} from "@/lib/terms";
import { IconCheck, IconLogomark } from "@/components/icons/Icon";


/**
 * Terms and Conditions at every customer log-in (client, 9 November 2026).
 *
 * Until this log-in has accepted them (lib/terms.ts), a signed-in
 * customer sees the terms on a screen of their own and can't use the site
 * until they press "I accept" (no other button, client 10 November 2026).
 * Staff are not asked —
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
    !isAuthPath(pathname);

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
    // A page of its own over everything — the navigation bar, the page
    // and the chat bubble stay hidden until the terms are accepted
    // (client, 10 November 2026). The only way on is "I accept".
    <div
      className="fixed inset-0 z-[100] flex flex-col overflow-hidden"
      style={{
        backgroundColor: "#f7ebce",
        backgroundImage:
          "radial-gradient(1200px circle at 0% -10%, rgba(198,147,55,0.16), transparent 48%)," +
          "radial-gradient(900px circle at 100% 0%, rgba(168,39,66,0.09), transparent 52%)",
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-title"
    >
      <div className="container-x flex h-16 shrink-0 items-center md:h-20">
        <span className="flex items-center gap-2.5" aria-label={site.name}>
          <IconLogomark className="h-9 w-9" />
          <span className="leading-none">
            <span className="block font-display text-lg font-semibold tracking-tight text-ink-900">MCPS</span>
            <span className="block text-[0.625rem] uppercase tracking-[0.22em] text-maroon-800">Consulting</span>
          </span>
        </span>
      </div>

      <div className="flex min-h-0 flex-1 items-start justify-center px-4 pb-6 sm:items-center">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="card flex max-h-full w-full max-w-2xl flex-col overflow-hidden sm:max-h-[min(42rem,100%)]"
        >
          <header className="border-b border-cocoa-700/10 px-6 pb-4 pt-6 sm:px-8">
            <h2 id="terms-title" className="font-display text-2xl text-ink-900">
              Terms and Conditions
            </h2>
            <p className="mt-1 text-sm text-ink-400">
              Please read these before you continue. Last updated {TERMS_UPDATED}.
            </p>
          </header>

          <div
            ref={bodyRef}
            onScroll={onScroll}
            className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5 text-left text-sm leading-relaxed text-ink-700 sm:px-8 sm:text-justify"
          >
            {TERMS_SECTIONS.map((sec, n) => (
              <section key={sec.heading}>
                <h3 className="flex items-baseline gap-2 font-display text-lg text-ink-900">
                  <span className="text-sm tabular-nums text-maroon-800">{n + 1}.</span>
                  {sec.heading}
                </h3>
                {sec.body.map((para, i) => (
                  <p key={i} className="mt-1.5 text-sm">
                    {para}
                  </p>
                ))}
              </section>
            ))}
          </div>

          <footer className="flex flex-col items-stretch gap-1.5 border-t border-cocoa-700/10 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <span className="text-center text-xs text-ink-400 sm:text-left" aria-live="polite">
              {scrolledToEnd ? "Thank you for reading." : "Scroll to the end to accept."}
            </span>
            <button
              type="button"
              onClick={accept}
              disabled={!scrolledToEnd}
              className="btn-primary justify-center px-6 py-2.5 text-sm"
            >
              <IconCheck className="h-4 w-4" />
              I accept the Terms and Conditions
            </button>
          </footer>
        </motion.div>
      </div>
    </div>,
    document.body,
  );
}
