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
} from "@/components/icons/Icon";
import { Aurora } from "@/components/ui/Aurora";
import { Ornament } from "@/components/ui/Ornament";
import { EdgeGutter } from "@/components/ui/EdgeGutter";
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
      <Ornament className="-right-24 top-32 opacity-70 2xl:opacity-90" size={420} />
      <Ornament className="-left-28 bottom-24 hidden opacity-40 xl:block" size={360} />

      {/* Soft top vignette so the floating header has separation. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-sand-50/80 to-transparent"
      />

      {/* Edge taglines — fill the wide-viewport gutters with intent. */}
      <EdgeGutter side="left" top="28%" label="EST · MANILA · PHILIPPINES" />
      <EdgeGutter
        side="right"
        top="22%"
        label="MADE FOR COURAGEOUS & PURPOSEFUL SOLUTIONS"
      />

      <div className="container-x relative pt-12 md:pt-20">
        <div className="grid items-end gap-10 lg:grid-cols-12 lg:gap-16 xl:gap-20">
          {/* ─── Left: copy ───────────────────────────────────────── */}
          <motion.div style={{ y: yTitle }} className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-3"
            >
              <span className="inline-flex max-w-[14rem] items-start gap-1.5 rounded-2xl bg-maroon-50 px-3.5 py-2 text-[0.65rem] font-semibold uppercase leading-[1.35] tracking-[0.18em] text-maroon-800">
                <IconSparkle className="mt-0.5 h-3 w-3 shrink-0" />
                <span>
                  Made for Courageous &amp;
                  <br />
                  Purposeful Solutions
                </span>
              </span>
              <span className="font-script text-2xl text-maroon-700/80 -rotate-3 hidden sm:inline-block">
                hi, we&rsquo;re glad you&rsquo;re here
              </span>
            </motion.div>

            <h1 className="mt-6 max-w-[44rem] font-display text-[clamp(2.25rem,5.5vw,4.5rem)] leading-[1.02] text-ink-900">
              <KineticLine words={["Better", "leaders."]} delay={0.15} accent="leaders." />
              <KineticLine words={["Better", "workplaces."]} delay={0.4} accent="workplaces." />
              <KineticLine
                words={["More", "empowered", "world."]}
                delay={0.65}
                accent="empowered"
              />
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
              className="mt-14 rounded-3xl border border-cocoa-700/10 bg-bone-50/60 p-5 shadow-soft backdrop-blur sm:max-w-xl"
            >
              <p className="mb-3 inline-flex items-center gap-2 text-[0.6rem] font-semibold uppercase tracking-[0.32em] text-maroon-800/90">
                <span className="glyph-diamond" />
                Trust signals
              </p>
              <div className="grid grid-cols-3 gap-6 text-sm text-ink-400 sm:gap-10">
                <Stat value="ICF PCC" label="Credentialed coach" />
                <Stat value="30+" label="Enterprise clients" />
                <Stat value="4.9 / 5" label="Avg client rating" />
              </div>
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
    <span className="block sm:whitespace-nowrap">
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
    <div className="border-l border-cocoa-700/15 pl-4">
      <div className="font-display text-xl text-ink-900 sm:text-2xl">
        {value}
      </div>
      <div className="mt-1 text-[0.65rem] uppercase tracking-[0.22em]">
        {label}
      </div>
    </div>
  );
}
