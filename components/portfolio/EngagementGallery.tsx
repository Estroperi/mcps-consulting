"use client";

import * as React from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import type { Engagement } from "@/data/engagements";
import { cn } from "@/lib/utils";
import { IconClose, IconCalendar } from "@/components/icons/Icon";

interface EngagementGalleryProps {
  engagements: Engagement[];
}

/**
 * Documentary-style photo gallery. Each engagement renders a banner +
 * thumbnail mosaic; clicking a thumbnail opens a lightbox. Pure client
 * component — no remote calls. Missing photos degrade to a soft tile.
 */
export function EngagementGallery({ engagements }: EngagementGalleryProps) {
  const [lightbox, setLightbox] = React.useState<{
    engagementIdx: number;
    photoIdx: number;
  } | null>(null);

  // Close lightbox on Escape, navigate with arrows.
  React.useEffect(() => {
    if (!lightbox) return;
    function onKey(e: KeyboardEvent) {
      if (!lightbox) return;
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowRight") {
        const total = engagements[lightbox.engagementIdx].photos.length;
        setLightbox({
          ...lightbox,
          photoIdx: (lightbox.photoIdx + 1) % total,
        });
      }
      if (e.key === "ArrowLeft") {
        const total = engagements[lightbox.engagementIdx].photos.length;
        setLightbox({
          ...lightbox,
          photoIdx: (lightbox.photoIdx - 1 + total) % total,
        });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, engagements]);

  return (
    <>
      <div className="space-y-16">
        {engagements.map((e, ei) => (
          <article key={e.slug} className="group">
            {/* Header band */}
            <div
              className={cn(
                "rounded-3xl bg-gradient-to-br p-7 text-cream-50 shadow-soft md:p-9",
                e.cover_gradient,
              )}
            >
              <p className="inline-flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-cream-100/90">
                <IconCalendar className="h-3 w-3" />
                {e.date}
              </p>
              <h3 className="mt-3 font-display text-2xl md:text-3xl">
                {e.title}
              </h3>
              <p className="mt-1 text-sm text-cream-100/80">{e.host}</p>
              <p className="mt-4 max-w-2xl text-pretty text-base text-cream-100/90">
                {e.blurb}
              </p>
            </div>

            {/* Photo mosaic */}
            {e.photos.length === 0 ? (
              <div className="mt-5 rounded-2xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-8 text-center">
                <p className="font-script text-2xl text-maroon-700/80 -rotate-2">
                  photos coming soon
                </p>
                <p className="mt-2 text-sm text-ink-400">
                  Documentary photos from this session will appear here once
                  they're cleared for sharing.
                </p>
              </div>
            ) : null}
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
              {e.photos.map((photo, pi) => (
                <button
                  key={photo}
                  type="button"
                  onClick={() => setLightbox({ engagementIdx: ei, photoIdx: pi })}
                  className="group/photo relative aspect-[4/5] overflow-hidden rounded-2xl bg-bone-100 shadow-soft ring-1 ring-cocoa-700/10 transition-all hover:-translate-y-0.5 hover:shadow-warm-glow"
                  aria-label={`Open photo ${pi + 1} from ${e.title}`}
                >
                  <Image
                    src={`/engagements/${e.slug}/${photo}`}
                    alt={`${e.host} — photo ${pi + 1}`}
                    fill
                    sizes="(min-width: 1024px) 22vw, (min-width: 768px) 30vw, 45vw"
                    className="object-cover transition-transform duration-500 group-hover/photo:scale-105"
                  />
                  <div
                    aria-hidden
                    className="absolute inset-0 bg-gradient-to-t from-cocoa-900/45 via-transparent to-transparent opacity-0 transition-opacity group-hover/photo:opacity-100"
                  />
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {lightbox ? (
          <motion.div
            key="lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 grid place-items-center bg-cocoa-900/90 p-4 backdrop-blur-sm"
            onClick={() => setLightbox(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-5xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-cocoa-900 sm:aspect-video">
                <Image
                  src={`/engagements/${engagements[lightbox.engagementIdx].slug}/${
                    engagements[lightbox.engagementIdx].photos[lightbox.photoIdx]
                  }`}
                  alt={engagements[lightbox.engagementIdx].title}
                  fill
                  sizes="100vw"
                  className="object-contain"
                  priority
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-cream-100/90">
                <p className="font-display text-lg">
                  {engagements[lightbox.engagementIdx].title}
                </p>
                <span className="text-xs uppercase tracking-[0.22em] text-cream-100/70">
                  Photo {lightbox.photoIdx + 1} of{" "}
                  {engagements[lightbox.engagementIdx].photos.length} · use ←/→
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-cream-50/95 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-ink-900 transition hover:bg-cream-50"
              >
                <IconClose className="h-3 w-3" />
                Close
              </button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
