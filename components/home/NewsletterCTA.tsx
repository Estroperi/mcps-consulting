"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Reveal } from "@/components/ui/Reveal";
import { IconSend, IconCheck, IconSparkle } from "@/components/icons/Icon";

/** Inline newsletter signup. Posts to /api/newsletter/subscribe (stub). */
export function NewsletterCTA() {
  const [email, setEmail] = React.useState("");
  const [state, setState] = React.useState<"idle" | "loading" | "ok" | "err">("idle");
  const [message, setMessage] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !/.+@.+\..+/.test(email)) {
      setState("err");
      setMessage("Please enter a valid email.");
      return;
    }
    setState("loading");
    setMessage(null);
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.ok) {
        setState("ok");
        setMessage(j.message ?? "You're in. Talk Friday.");
      } else {
        setState("err");
        setMessage(j?.error ?? "Could not save subscription.");
      }
    } catch {
      setState("err");
      setMessage("Network error. Please try again.");
    }
  }

  return (
    <section id="newsletter" className="container-x py-28 md:py-36 scroll-mt-32">
      <Reveal>
        <div className="relative overflow-hidden rounded-[2rem] border border-maroon-700/15 bg-bone-50 px-10 py-16 shadow-warm-glow md:px-20 md:py-20">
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
                Every other Friday, a short note from Coach Tina — what we're seeing
                in engagements, what's working, and the questions we keep returning to.
                No fluff. Unsubscribe with one click.
              </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-3">
              <label htmlFor="newsletter-email" className="sr-only">
                Email
              </label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <input
                  id="newsletter-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (state !== "idle") setState("idle");
                  }}
                  placeholder="you@yourcompany.com"
                  className="flex-1 rounded-full border border-ink-900/10 bg-white px-5 py-3 text-sm text-ink-900 outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
                />
                <button
                  type="submit"
                  disabled={state === "loading"}
                  className="btn-primary group justify-center"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {state === "ok" ? (
                      <motion.span
                        key="ok"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        className="inline-flex items-center gap-2"
                      >
                        <IconCheck /> Subscribed
                      </motion.span>
                    ) : (
                      <motion.span
                        key="cta"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        className="inline-flex items-center gap-2"
                      >
                        Subscribe
                        <IconSend className="transition-transform group-hover:translate-x-0.5" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              </div>
              <p
                className={`text-xs ${
                  state === "err"
                    ? "text-maroon-800"
                    : state === "ok"
                    ? "text-maroon-800"
                    : "text-ink-400"
                }`}
              >
                {message ?? "Free. ~5 minute read. We never share your address."}
              </p>
            </form>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
