"use client";

import * as React from "react";
import Link from "next/link";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  IconArrowRight,
  IconSparkle,
  IconStar,
  IconCalendar,
  IconChat,
  IconHeart,
  IconBookOpen,
} from "@/components/icons/Icon";
import { Aurora } from "@/components/ui/Aurora";
import { Ornament } from "@/components/ui/Ornament";

/**
 * Hero — cinematic, kinetic, warm.
 *
 * Layers:
 *   1. Ambient aurora (drifting blobs) for depth.
 *   2. Subtle parallax on title + decorative orbs.
 *   3. Word-by-word stagger on the headline (each word in its own
 *      overflow-hidden mask so it rises into view).
 *   4. Floating "credibility cards" on the right that drift independently.
 */
export function Hero() {
  const reduced = useReducedMotion();
  const ref = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });

  const yTitle = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : -60]);
  const yCards = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : -120]);
  const opacity = useTransform(scrollYProgress, [0, 0.85], [1, 0]);

  return (
    <section
      ref={ref}
      className="relative isolate min-h-[96vh] overflow-hidden grain-overlay"
    >
      <Aurora variant="honey" />
      <Ornament className="-right-24 top-32 opacity-70" size={420} />

      {/* Soft top vignette so the floating header has separation. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-sand-50/80 to-transparent"
      />

      <motion.div
        style={{ opacity }}
        className="container-x relative pt-12 md:pt-20"
      >
        <div className="grid items-end gap-10 lg:grid-cols-12">
          {/* ─── Left: copy ───────────────────────────────────────── */}
          <motion.div style={{ y: yTitle }} className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-3"
            >
              <span className="chip">
                <IconSparkle className="h-3 w-3" />
                HR · OD · Coaching
              </span>
              <span className="font-script text-2xl text-maroon-700/80 -rotate-3 hidden sm:inline-block">
                hi, we&rsquo;re glad you&rsquo;re here
              </span>
            </motion.div>

            <h1 className="mt-6 max-w-5xl font-display text-display-xl leading-[1.02] text-ink-900">
              <KineticLine words={["Build", "human"]} delay={0.15} accent="human" />
              <KineticLine words={["organizations."]} delay={0.35} />
              <KineticLine words={["Lead", "people"]} delay={0.5} accent="people" />
              <KineticLine words={["well."]} delay={0.7} />
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9, duration: 0.7 }}
              className="mt-8 max-w-2xl text-pretty text-lg leading-relaxed text-ink-400"
            >
              MCPS Consulting partners with leaders who refuse to choose between
              performance and humanity. Coaching, training, and organizational
              development — designed in Antipolo, delivered across the Philippines
              and beyond.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.05, duration: 0.6 }}
              className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <Link href="/schedule" className="btn-primary group">
                Book a discovery call
                <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link href="/learning-hub" className="btn-ghost">
                Explore the Learning Hub
              </Link>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.25, duration: 0.8 }}
              className="mt-14 flex flex-wrap items-center gap-x-10 gap-y-5 text-sm text-ink-400"
            >
              <Stat value="200+" label="leaders coached" />
              <Divider />
              <Stat value="48" label="organizations served" />
              <Divider />
              <RatingStat />
            </motion.div>
          </motion.div>

          {/* ─── Right: floating cards ────────────────────────────── */}
          <motion.div
            style={{ y: yCards }}
            className="relative hidden h-[26rem] lg:col-span-5 lg:block"
          >
            <FloatingCard
              delay={1.0}
              x="0%"
              y="0%"
              tilt={-3}
              className="bg-bone-50"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-maroon-50 text-maroon-800">
                  <IconCalendar className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                    Next Tuesday · 2 PM
                  </p>
                  <p className="text-sm font-medium text-ink-900">
                    Discovery call · 30 min
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs text-ink-400">
                Booked just now via the schedule.
              </p>
            </FloatingCard>

            <FloatingCard
              delay={1.2}
              x="35%"
              y="40%"
              tilt={2}
              className="bg-gradient-to-br from-maroon-900 via-maroon-800 to-maroon-700 text-cream-50"
              dark
            >
              <div className="flex items-center gap-2">
                <IconStar className="h-4 w-4 text-gold-400" />
                <IconStar className="h-4 w-4 text-gold-400" />
                <IconStar className="h-4 w-4 text-gold-400" />
                <IconStar className="h-4 w-4 text-gold-400" />
                <IconStar className="h-4 w-4 text-gold-400" />
              </div>
              <p className="mt-3 line-clamp-3 font-display text-lg leading-snug">
                &ldquo;Coach Tina has a rare gift — she sees the whole human in every leader.&rdquo;
              </p>
              <p className="mt-3 text-xs text-cream-100/70">
                Marcia Reyes · CPO, Aboitiz Group
              </p>
            </FloatingCard>

            <FloatingCard
              delay={1.4}
              x="-5%"
              y="68%"
              tilt={-2}
              className="bg-bone-50"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-cream-100 text-gold-600">
                  <IconBookOpen className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-400">
                    Learning Hub
                  </p>
                  <p className="text-sm font-medium text-ink-900">
                    8 courses · 80,000+ enrolled
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 text-xs text-maroon-800">
                <IconHeart className="h-3.5 w-3.5" />
                <span>People-first masterclasses</span>
              </div>
            </FloatingCard>

            <FloatingCard
              delay={1.6}
              x="55%"
              y="78%"
              tilt={3}
              className="bg-gradient-to-br from-gold-500 via-gold-400 to-cream-300 text-ink-900"
            >
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-ink-900 text-cream-50">
                <IconChat className="h-5 w-5" />
              </span>
              <p className="mt-3 font-display text-base leading-snug">
                Say hi to Clairéa
              </p>
              <p className="mt-1 text-xs text-ink-700">
                Your AI guide. Bottom-right of every page.
              </p>
            </FloatingCard>
          </motion.div>
        </div>
      </motion.div>

      {/* Scroll cue */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6, duration: 0.6 }}
        className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 text-xs uppercase tracking-[0.32em] text-ink-400"
      >
        <span className="inline-block animate-pulse">scroll</span>
      </motion.div>
    </section>
  );
}

/* ─── Subcomponents ──────────────────────────────────────────────────── */

function KineticLine({
  words,
  delay,
  accent,
}: {
  words: string[];
  delay: number;
  accent?: string;
}) {
  return (
    <span className="block">
      {words.map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          initial={{ y: "120%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{
            delay: delay + i * 0.06,
            duration: 0.7,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="inline-block overflow-hidden align-baseline pr-3"
        >
          <span
            className={
              w === accent ? "accent-ital gradient-text" : ""
            }
          >
            {w}
          </span>
        </motion.span>
      ))}
    </span>
  );
}

function FloatingCard({
  children,
  x,
  y,
  tilt,
  delay,
  className = "",
  dark,
}: {
  children: React.ReactNode;
  x: string;
  y: string;
  tilt: number;
  delay: number;
  className?: string;
  dark?: boolean;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, rotate: tilt }}
      animate={{
        opacity: 1,
        y: 0,
        rotate: tilt,
      }}
      transition={{ delay, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      style={{ left: x, top: y }}
      className="absolute"
    >
      <motion.div
        animate={
          reduced
            ? {}
            : {
                y: [0, -8, 0],
                rotate: [tilt, tilt + 0.6, tilt],
              }
        }
        transition={{
          duration: 6 + delay * 2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className={`w-60 rounded-3xl p-5 ring-1 ring-ink-900/5 backdrop-blur ${
          dark ? "shadow-glow" : "shadow-warm-glow"
        } ${className}`}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="font-display text-2xl text-ink-900">{value}</div>
      <div className="mt-0.5 uppercase tracking-[0.18em]">{label}</div>
    </div>
  );
}

function RatingStat() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex">
        {Array.from({ length: 5 }).map((_, i) => (
          <IconStar key={i} className="h-4 w-4 text-gold-500" />
        ))}
      </div>
      <div>
        <div className="font-display text-2xl text-ink-900">4.9 / 5</div>
        <div className="mt-0.5 uppercase tracking-[0.18em]">avg client rating</div>
      </div>
    </div>
  );
}

function Divider() {
  return (
    <span aria-hidden className="hidden h-8 w-px bg-ink-900/10 sm:inline-block" />
  );
}
