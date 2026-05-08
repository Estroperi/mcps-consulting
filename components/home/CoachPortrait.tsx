"use client";

import * as React from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { IconStar, IconSparkle } from "@/components/icons/Icon";

/**
 * Cinematic Coach Tina portrait card for the Hero.
 *
 * Drop a photo at `public/coach-tina.jpg` (or .png/.webp) and it
 * shows automatically. Until then, a stylized placeholder displays so
 * the layout never breaks.
 */
export function CoachPortrait() {
  const reduced = useReducedMotion();
  const [imageOk, setImageOk] = React.useState(true);

  return (
    <motion.div
      initial={{ opacity: 0, y: 32, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.6, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto h-[34rem] w-full max-w-[26rem]"
    >
      {/* Glowing back-plate */}
      <motion.div
        aria-hidden
        animate={
          reduced
            ? {}
            : { rotate: [-1.5, 1.5, -1.5] }
        }
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        className="absolute inset-0 -z-10 rounded-[2.5rem] bg-gradient-to-br from-maroon-800 via-maroon-700 to-gold-500 blur-[2px] opacity-90"
      />

      {/* Portrait frame */}
      <div className="relative h-full w-full overflow-hidden rounded-[2.5rem] bg-cocoa-900 ring-1 ring-cocoa-700/30 shadow-warm-glow">
        {imageOk ? (
          <Image
            src="/coach-tina.jpg"
            alt="Coach Tina Sioson, founder of MCPS Consulting"
            fill
            sizes="(min-width: 1024px) 26rem, 90vw"
            className="object-cover object-top"
            onError={() => setImageOk(false)}
            priority
          />
        ) : (
          <PortraitPlaceholder />
        )}

        {/* Bottom gradient overlay for legibility of caption */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-cocoa-900/95 via-cocoa-900/50 to-transparent"
        />

        {/* Caption */}
        <div className="absolute inset-x-6 bottom-6 text-sand-50">
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.32em] text-gold-400">
            Founder · ICF Credentialed Coach
          </p>
          <p className="mt-2 font-display text-3xl leading-tight">
            Coach Tina Sioson
          </p>
          <p className="font-script text-2xl text-gold-400/90 -rotate-1 mt-1">
            president, ICF Philippines
          </p>
        </div>

        {/* Decorative top badge */}
        <motion.div
          aria-hidden
          animate={reduced ? {} : { y: [0, -6, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="absolute right-5 top-5 inline-flex items-center gap-1.5 rounded-full bg-sand-50/95 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-maroon-800 shadow-soft backdrop-blur"
        >
          <IconSparkle className="h-3 w-3 text-gold-500" />
          Top 15 Motivational Creators · PH
        </motion.div>

        {/* Bottom-left rating chip floating off-frame */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.4, duration: 0.7 }}
          className="absolute -left-6 bottom-12 hidden md:block"
        >
          <div className="flex items-center gap-2 rounded-2xl bg-sand-50 px-4 py-2.5 shadow-warm-glow ring-1 ring-cocoa-700/10">
            <div className="flex">
              {Array.from({ length: 5 }).map((_, i) => (
                <IconStar key={i} className="h-3.5 w-3.5 text-gold-500" />
              ))}
            </div>
            <span className="text-xs font-medium text-ink-900">4.9 / 5</span>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

/* ─── Placeholder shown until /public/coach-tina.jpg is dropped in ───── */
function PortraitPlaceholder() {
  return (
    <div className="relative h-full w-full bg-gradient-to-br from-cocoa-900 via-maroon-900 to-maroon-700">
      <div aria-hidden className="absolute inset-0 bg-grain opacity-30" />
      <svg
        aria-hidden
        viewBox="0 0 200 280"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="portraitGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fbf3e6" stopOpacity="0.22" />
            <stop offset="1" stopColor="#fbf3e6" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {/* head */}
        <circle cx="100" cy="92" r="38" fill="url(#portraitGrad)" />
        {/* shoulders/torso */}
        <path
          d="M30 280 V230 c0 -28 22 -50 50 -50 h40 c28 0 50 22 50 50 v50 z"
          fill="url(#portraitGrad)"
        />
      </svg>
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 px-8 text-center">
        <p className="font-script text-3xl text-gold-400/80 -rotate-2">
          drop a photo at
        </p>
        <code className="mt-2 inline-block rounded-md bg-sand-50/15 px-2 py-1 text-xs text-sand-50/80">
          /public/coach-tina.jpg
        </code>
      </div>
    </div>
  );
}
