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
} from "@/components/icons/Icon";
import { Aurora } from "@/components/ui/Aurora";
import { Ornament } from "@/components/ui/Ornament";
import { CoachPortrait } from "./CoachPortrait";

/**
 * Hero — cinematic, kinetic, warm.
 *
 * Layers:
 *   1. Ambient aurora (drifting blobs) for depth.
 *   2. Gentle parallax (no scroll-linked fade — text stays readable).
 *   3. Word-by-word stagger on the headline.
 *   4. Coach Tina portrait on the right.
 */
export function Hero() {
  const reduced = useReducedMotion();
  const ref = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });

  // Softer parallax — was -60/-120, now -30/-50 so motion is felt, not seen.
  const yTitle = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : -30]);
  const yCards = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : -50]);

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

      <div className="container-x relative pt-12 md:pt-20">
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
                Made for Courageous & Purposeful Solutions
              </span>
              <span className="font-script text-2xl text-maroon-700/80 -rotate-3 hidden sm:inline-block">
                hi, we&rsquo;re glad you&rsquo;re here
              </span>
            </motion.div>

            <h1 className="mt-6 max-w-5xl font-display text-display-xl leading-[1.02] text-ink-900">
              <KineticLine words={["Better", "leaders."]} delay={0.15} accent="leaders." />
              <KineticLine words={["Better"]} delay={0.4} />
              <KineticLine words={["workplaces."]} delay={0.55} />
              <KineticLine words={["A", "more"]} delay={0.7} accent="more" />
              <KineticLine words={["empowered", "world."]} delay={0.85} accent="world." />
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.05, duration: 0.7 }}
              className="mt-8 max-w-2xl text-pretty text-lg leading-relaxed text-ink-400"
            >
              MCPS Consulting is a trusted partner in Human Capital Transformation.
              Through coaching, leadership development, change readiness, and
              culture work, we help organizations and leaders thrive amid change —
              with clarity, connection, and confidence.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.2, duration: 0.6 }}
              className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <Link href="/schedule" className="btn-primary group">
                Book a discovery call
                <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link href="/services" className="btn-ghost">
                Explore our services
              </Link>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.4, duration: 0.8 }}
              className="mt-14 flex flex-wrap items-center gap-x-10 gap-y-5 text-sm text-ink-400"
            >
              <Stat value="ICF PCC" label="credentialed coach" />
              <Divider />
              <Stat value="30+" label="enterprise clients" />
              <Divider />
              <RatingStat />
            </motion.div>
          </motion.div>

          {/* ─── Right: Coach Tina portrait ───────────────────────── */}
          <motion.div
            style={{ y: yCards }}
            className="hidden lg:col-span-5 lg:block"
          >
            <CoachPortrait />
          </motion.div>
        </div>
      </div>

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
