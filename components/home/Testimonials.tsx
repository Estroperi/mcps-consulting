"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { testimonials } from "@/data/testimonials";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { IconChevronLeft, IconChevronRight } from "@/components/icons/Icon";

/** Auto-rotating testimonial carousel with manual nav. */
export function Testimonials() {
  const [i, setI] = React.useState(0);
  const max = testimonials.length;

  React.useEffect(() => {
    const id = window.setInterval(() => setI((v) => (v + 1) % max), 7000);
    return () => window.clearInterval(id);
  }, [max]);

  const t = testimonials[i];

  return (
    <section className="relative isolate overflow-hidden surface-honey py-32 md:py-40">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 top-1/2 -z-10 h-80 w-80 -translate-y-1/2 rounded-full bg-gold-400/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 top-1/3 -z-10 h-72 w-72 rounded-full bg-maroon-700/15 blur-3xl"
      />
      <div className="container-x">
        <SectionHeading
          eyebrow="What clients say"
          title="The work we're proudest of, in their words."
          align="center"
        />

        <div className="mx-auto mt-14 max-w-4xl">
          <AnimatePresence mode="wait">
            <motion.figure
              key={i}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="relative overflow-hidden rounded-3xl bg-blush-50 p-10 shadow-warm-glow ring-1 ring-ink-900/5 md:p-14"
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="absolute -top-6 left-8 h-14 w-14 text-maroon-700"
                fill="currentColor"
              >
                <path d="M9.5 4C5.6 4 3 7 3 11.5V20h7v-7H6.5c0-2.8 1.4-5 3-5zm11 0c-3.9 0-6.5 3-6.5 7.5V20h7v-7h-3.5c0-2.8 1.4-5 3-5z" />
              </svg>

              <blockquote className="font-display text-2xl leading-snug text-ink-900 md:text-3xl">
                &ldquo;{t.quote}&rdquo;
              </blockquote>

              <figcaption className="mt-8 flex items-center justify-between">
                <div>
                  <p className="font-medium text-ink-900">{t.author}</p>
                  <p className="text-sm text-ink-400">
                    {t.role} · {t.org}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label="Previous testimonial"
                    onClick={() => setI((v) => (v - 1 + max) % max)}
                    className="grid h-10 w-10 place-items-center rounded-full border border-ink-900/10 transition hover:border-maroon-700 hover:text-maroon-800"
                  >
                    <IconChevronLeft />
                  </button>
                  <button
                    type="button"
                    aria-label="Next testimonial"
                    onClick={() => setI((v) => (v + 1) % max)}
                    className="grid h-10 w-10 place-items-center rounded-full border border-ink-900/10 transition hover:border-maroon-700 hover:text-maroon-800"
                  >
                    <IconChevronRight />
                  </button>
                </div>
              </figcaption>
            </motion.figure>
          </AnimatePresence>

          <div className="mt-6 flex justify-center gap-1.5">
            {testimonials.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setI(idx)}
                aria-label={`Go to testimonial ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === i ? "w-8 bg-maroon-800" : "w-1.5 bg-ink-900/20"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
