"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Reveal } from "@/components/ui/Reveal";
import { IconSend, IconCheck, IconSparkle } from "@/components/icons/Icon";

type State = "checking" | "idle" | "loading" | "ok" | "err";

/**
 * Newsletter signup, one click.
 *
 * No address to type: the client asked for the email field to go from
 * every subscribe box, so pressing Subscribe is the whole thing.
 * Signed in, it subscribes the account's own address. Signed out, it
 * sends the customer to log in and brings them back here with
 * ?subscribe=1, and this box finishes the job on arrival — so it is
 * still one press from their side.
 *
 * Everything else in the box is as it was. It is the same component on
 * the home page, the newsletter page and under every field note.
 */
export function NewsletterCTA() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [state, setState] = React.useState<State>("checking");
  const [signedIn, setSignedIn] = React.useState(false);
  const [email, setEmail] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  // Already on the list when the page opened: the box isn't shown at all
  // (client, 25 November 2026). Unsubscribing is in My Profile, Manage
  // Profile. Someone who subscribes right here still sees it confirmed.
  const [alreadySubscribed, setAlreadySubscribed] = React.useState(false);

  const subscribe = React.useCallback(async () => {
    setState("loading");
    setMessage(null);
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: pathname === "/" ? "home" : pathname }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.ok) {
        setState("ok");
        setEmail(j.email ?? null);
        setMessage(j.message ?? "You're subscribed.");
      } else {
        setState("err");
        setMessage(j?.error ?? "Could not save subscription.");
      }
    } catch {
      setState("err");
      setMessage("Network error. Please try again.");
    }
  }, [pathname]);

  // Who's here, and are they already on the list? Then, if they've just
  // come back from logging in to subscribe, finish it for them.
  React.useEffect(() => {
    let cancelled = false;
    fetch("/api/newsletter/subscribe", { cache: "no-store" })
      .then((r) => r.json())
      .then(async (j) => {
        if (cancelled) return;
        setSignedIn(Boolean(j?.signedIn));
        setEmail(j?.email ?? null);
        if (j?.subscribed) {
          setState("ok");
          setMessage(`You're subscribed as ${j.email}.`);
          setAlreadySubscribed(true);
          return;
        }
        setState("idle");
        const params = new URLSearchParams(window.location.search);
        if (j?.signedIn && params.get("subscribe") === "1") {
          params.delete("subscribe");
          const qs = params.toString();
          window.history.replaceState(null, "", `${pathname}${qs ? `?${qs}` : ""}#newsletter`);
          await subscribe();
        }
      })
      .catch(() => !cancelled && setState("idle"));
    return () => {
      cancelled = true;
    };
  }, [pathname, subscribe]);

  // Subscribed, the same button is the way out.
  const unsubscribe = React.useCallback(async () => {
    setState("loading");
    setMessage(null);
    try {
      const res = await fetch("/api/newsletter/subscribe", { method: "DELETE" });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.ok) {
        setState("idle");
        setMessage(j.message ?? "You've unsubscribed.");
      } else {
        setState("err");
        setMessage(j?.error ?? "Could not unsubscribe.");
      }
    } catch {
      setState("err");
      setMessage("Network error. Please try again.");
    }
  }, []);

  function onClick() {
    if (state === "loading" || state === "checking") return;
    if (state === "ok") {
      void unsubscribe();
      return;
    }
    if (!signedIn) {
      const back = `${pathname}?subscribe=1#newsletter`;
      router.push(`/login?next=${encodeURIComponent(back)}`);
      return;
    }
    void subscribe();
  }

  const done = state === "ok";

  if (alreadySubscribed) return null;

  return (
    <section id="newsletter" className="container-x py-12 md:py-16 scroll-mt-24">
      <Reveal>
        <div className="relative overflow-hidden rounded-[2rem] border border-maroon-700/15 bg-bone-50 px-8 py-10 shadow-warm-glow md:px-14 md:py-12">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-32 -top-20 h-72 w-72 rounded-full bg-maroon-700/10 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -left-24 bottom-0 h-64 w-64 rounded-full bg-gold-400/15 blur-3xl"
          />

          <div className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <span className="chip">
                <IconSparkle className="h-3 w-3" /> Field Notes
              </span>
              <h2 className="mt-4 text-display-md text-balance text-ink-900">
                Quiet ideas on leading <span className="italic font-light gradient-text">people</span>, well.
              </h2>
              <p className="mt-4 text-pretty text-ink-400">
                Short notes from Coach Tina on what we're seeing in engagements,
                what's working, and the questions we keep returning to. Subscribe
                with one click, and unsubscribe the same way.
              </p>
            </div>

            <div className="space-y-3 md:justify-self-end">
              <button
                type="button"
                onClick={onClick}
                disabled={state === "loading" || state === "checking"}
                aria-label={done ? `Unsubscribe${email ? ` ${email}` : ""} from Field Notes` : undefined}
                aria-live="polite"
                className={
                  done
                    ? "inline-flex items-center justify-center gap-2 rounded-full border border-maroon-700/25 bg-maroon-50 px-8 py-4 text-base font-medium text-maroon-800"
                    : "btn-primary group justify-center px-8 py-4 text-base"
                }
              >
                <AnimatePresence mode="wait" initial={false}>
                  {done ? (
                    <motion.span
                      key="ok"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      className="inline-flex items-center gap-2"
                    >
                      <IconCheck /> Unsubscribe
                    </motion.span>
                  ) : (
                    <motion.span
                      key="cta"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      className="inline-flex items-center gap-2"
                    >
                      {state === "loading" ? "One moment…" : "Subscribe"}
                      <IconSend className="transition-transform group-hover:translate-x-0.5" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
              {message && (
                <p
                  className={`text-xs ${
                    state === "err" || done ? "text-maroon-800" : "text-ink-400"
                  }`}
                >
                  {message}
                </p>
              )}
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
