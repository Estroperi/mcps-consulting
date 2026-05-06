"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { courses } from "@/data/courses";
import {
  IconArrowRight,
  IconStar,
  IconPlay,
  IconClock,
  IconBookOpen,
} from "@/components/icons/Icon";
import { Reveal } from "@/components/ui/Reveal";
import { formatCompact } from "@/lib/utils";

/**
 * MasterClass-inspired feature spot for the lead premium course.
 * The dark, grainy, gradient frame mirrors that cinematic feel.
 */
export function FeaturedCourse() {
  const course = courses.find((c) => c.id === "people-first-leadership")!;

  return (
    <section className="container-x py-32 md:py-40">
      <Reveal>
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-maroon-900 via-maroon-800 to-maroon-700 p-10 text-cream-50 shadow-glow md:p-16">
          <div aria-hidden className="absolute inset-0 -z-10 bg-grain opacity-30" />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-gold-500/30 blur-3xl"
          />

          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="chip bg-cream-50/10 text-cream-50 backdrop-blur">
                <IconStar className="h-3 w-3 text-gold-400" />
                Featured masterclass
              </span>
              <h2 className="mt-5 font-display text-display-lg text-balance">
                {course.title}
              </h2>
              <p className="mt-5 max-w-xl text-pretty text-lg text-cream-100/85">
                {course.tagline}
              </p>

              <ul className="mt-8 grid gap-3 text-sm text-cream-100/85 sm:grid-cols-2">
                {course.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2">
                    <span
                      aria-hidden
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400"
                    />
                    {h}
                  </li>
                ))}
              </ul>

              <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3 text-sm text-cream-100/80">
                <span className="inline-flex items-center gap-2">
                  <IconClock className="h-4 w-4" />
                  {course.duration}
                </span>
                <span className="inline-flex items-center gap-2">
                  <IconBookOpen className="h-4 w-4" />
                  {course.lessons} lessons
                </span>
                <span className="inline-flex items-center gap-2">
                  <IconStar className="h-4 w-4 text-gold-400" />
                  {course.rating} ({formatCompact(course.ratingsCount)})
                </span>
                <span>{formatCompact(course.enrolled)} enrolled</span>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-3">
                <Link
                  href={`/learning-hub/${course.id}`}
                  className="inline-flex items-center gap-2 rounded-full bg-cream-50 px-6 py-3 text-sm font-medium text-maroon-900 transition hover:-translate-y-0.5"
                >
                  Start the masterclass
                  <IconArrowRight />
                </Link>
                <Link
                  href="/learning-hub"
                  className="inline-flex items-center gap-2 rounded-full border border-cream-50/30 px-6 py-3 text-sm font-medium text-cream-50 transition hover:bg-cream-50/10"
                >
                  Browse all courses
                </Link>
              </div>
            </div>

            {/* Cinematic preview tile */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="relative aspect-[4/5] overflow-hidden rounded-2xl ring-1 ring-cream-50/15 lg:aspect-square"
            >
              <div className="absolute inset-0 bg-gradient-to-tr from-ink-900 via-maroon-900 to-maroon-700" />
              <div aria-hidden className="absolute inset-0 bg-grain opacity-40" />

              {/* Stylized portrait silhouette */}
              <svg
                aria-hidden
                viewBox="0 0 200 200"
                className="absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient id="portraitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fbf3e6" stopOpacity="0.18" />
                    <stop offset="1" stopColor="#fbf3e6" stopOpacity="0.04" />
                  </linearGradient>
                </defs>
                <circle cx="100" cy="78" r="32" fill="url(#portraitGrad)" />
                <path
                  d="M40 200v-22c0-22 18-40 40-40h40c22 0 40 18 40 40v22z"
                  fill="url(#portraitGrad)"
                />
              </svg>

              <div className="absolute inset-x-6 bottom-6 flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.32em] text-cream-100/70">
                    Taught by
                  </p>
                  <p className="font-display text-2xl">{course.instructor}</p>
                </div>
                <button
                  type="button"
                  aria-label="Play preview"
                  className="group relative grid h-14 w-14 place-items-center rounded-full bg-cream-50 text-maroon-900"
                >
                  <span className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-cream-50/40" />
                  <IconPlay className="h-6 w-6" />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
