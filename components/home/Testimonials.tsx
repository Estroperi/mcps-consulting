"use client";

import * as React from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { testimonials } from "@/data/testimonials";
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
    <section className="relative isolate overflow-hidden surface-night py-14 text-cream-50 md:py-20">
      <div aria-hidden className="absolute inset-0 -z-10 bg-grain opacity-30" />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 top-1/2 -z-10 h-96 w-96 -translate-y-1/2 rounded-full bg-gold-500/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 top-1/3 -z-10 h-80 w-80 rounded-full bg-ember-500/25 blur-3xl"
      />
      <div className="container-x">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3.5 py-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.08em] text-gold-400">
            <span className="glyph-diamond" />
            What clients say
          </span>
          <h2 className="mt-5 font-display text-display-md text-balance text-cream-50">
            The work we&rsquo;re proudest of, in <span className="accent-ital text-gold-400">their</span> words.
          </h2>
        </div>

        <div className="mx-auto mt-8 max-w-4xl">
          <AnimatePresence mode="wait">
            <motion.figure
              key={i}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="relative overflow-hidden rounded-3xl border border-gold-400/15 bg-night-700/60 p-10 shadow-deep backdrop-blur md:p-14"
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="absolute -top-6 left-8 h-14 w-14 text-gold-400/60"
                fill="currentColor"
              >
                <path d="M9.5 4C5.6 4 3 7 3 11.5V20h7v-7H6.5c0-2.8 1.4-5 3-5zm11 0c-3.9 0-6.5 3-6.5 7.5V20h7v-7h-3.5c0-2.8 1.4-5 3-5z" />
              </svg>

              <blockquote className="font-display text-2xl leading-snug text-cream-50 md:text-3xl">
                &ldquo;{t.quote}&rdquo;
              </blockquote>

              <figcaption className="mt-8 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {t.photo ? (
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-gold-400/40">
                      <Image
                        src={t.photo}
                        alt={t.author}
                        fill
                        sizes="48px"
                        className="object-cover object-top"
                      />
                    </div>
                  ) : null}
                  <div>
                    <p className="font-medium text-cream-50">{t.author}</p>
                    <p className="text-sm text-cream-100/65">
                      {t.role} · {t.org}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label="Previous testimonial"
                    onClick={() => setI((v) => (v - 1 + max) % max)}
                    className="grid h-10 w-10 place-items-center rounded-full border border-cream-50/20 text-cream-50/85 transition hover:border-gold-400 hover:text-gold-400"
                  >
                    <IconChevronLeft />
                  </button>
                  <button
                    type="button"
                    aria-label="Next testimonial"
                    onClick={() => setI((v) => (v + 1) % max)}
                    className="grid h-10 w-10 place-items-center rounded-full border border-cream-50/20 text-cream-50/85 transition hover:border-gold-400 hover:text-gold-400"
                  >
                    <IconChevronRight />
                  </button>
                </div>
              </figcaption>
            </motion.figure>
          </AnimatePresence>

          <div className="mt-6 flex justify-center">
            {testimonials.map((_, idx) => (
              // The dot stays small; the button around it is a 24px tap area.
              <button
                key={idx}
                type="button"
                onClick={() => setI(idx)}
                aria-label={`Go to testimonial ${idx + 1}`}
                aria-current={idx === i ? "true" : undefined}
                className="grid h-6 place-items-center px-[9px]"
              >
                <span
                  aria-hidden
                  className={`block h-1.5 rounded-full transition-all ${
                    idx === i ? "w-8 bg-gold-400" : "w-1.5 bg-cream-50/40"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
