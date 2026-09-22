"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { type CatalogCourse, isNewlyPublished } from "@/lib/courses";
import {
  IconStar,
  IconClock,
  IconBookOpen,
  IconPlay,
  IconLightning,
} from "@/components/icons/Icon";
import { formatCompact, cn } from "@/lib/utils";

interface CourseCardProps {
  course: CatalogCourse;
}

/**
 * Udemy-shape card with MasterClass cover treatment. Hover lifts the cover
 * slightly and reveals the play affordance.
 */
export function CourseCard({ course }: CourseCardProps) {
  const isPremium = course.tier === "premium";
  // For the first week after it's published; the seeded courses have no
  // publish date and so are never new.
  const isNew = isNewlyPublished(course.publishedAt);
  const unrated = course.ratingsCount === 0;

  return (
    <Link
      href={`/learning-hub/${course.id}`}
      className="group relative block h-full"
    >
      <motion.article
        whileHover={{ y: -6 }}
        transition={{ type: "spring", stiffness: 280, damping: 22 }}
        className="flex h-full flex-col overflow-hidden rounded-2xl bg-blush-50 shadow-card ring-1 ring-ink-900/5 transition-all hover:shadow-warm-glow hover:ring-maroon-700/20"
      >
        {/* Cover */}
        <div
          className={cn(
            "relative aspect-[16/10] overflow-hidden bg-gradient-to-br",
            course.cover,
          )}
        >
          {course.coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={course.coverImage}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-60"
            />
          ) : null}
          <div aria-hidden className="absolute inset-0 bg-grain opacity-30" />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-cream-50/15 blur-2xl"
          />
          <div className="absolute inset-0 flex items-end p-5">
            <h3 className="font-display text-2xl leading-tight text-cream-50">
              {course.title}
              {isNew ? (
                <span className="ml-2 inline-block -translate-y-2 rounded-full bg-gold-500 px-2 py-0.5 align-top font-sans text-[0.6rem] font-bold uppercase tracking-[0.18em] text-cocoa-900 shadow-soft">
                  New
                </span>
              ) : null}
            </h3>
          </div>
          <div className="absolute right-4 top-4 flex gap-1.5">
            {isPremium ? (
              <span className="rounded-full bg-gold-500 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-wider text-ink-900">
                Premium
              </span>
            ) : (
              <span className="rounded-full bg-cream-50/90 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-wider text-maroon-900">
                Free
              </span>
            )}
          </div>
          <span
            aria-hidden
            className="absolute bottom-4 right-4 grid h-11 w-11 translate-y-2 place-items-center rounded-full bg-cream-50 text-maroon-900 opacity-0 shadow-soft transition-all group-hover:translate-y-0 group-hover:opacity-100"
          >
            <IconPlay className="h-5 w-5" />
          </span>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col p-5">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-maroon-800">
            {course.category} · {course.level}
          </p>
          <p className="mt-2 line-clamp-2 text-pretty text-sm text-ink-900">
            {course.tagline}
          </p>

          <div className="mt-4 flex items-center gap-3 text-xs text-ink-400">
            <span className="inline-flex items-center gap-1">
              <IconStar className="h-3.5 w-3.5 text-gold-500" />
              {unrated ? "No ratings yet" : <>{course.rating} ({formatCompact(course.ratingsCount)})</>}
            </span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <IconClock className="h-3.5 w-3.5" />
              {course.duration}
            </span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <IconBookOpen className="h-3.5 w-3.5" />
              {course.lessons}
            </span>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-ink-900/5 pt-4">
            <span className="text-xs text-ink-400">
              {formatCompact(course.enrolled)} enrolled
            </span>
            <span className="font-display text-lg text-ink-900">
              {isPremium ? `₱${course.price?.toLocaleString()}` : (
                <span className="inline-flex items-center gap-1 text-maroon-800">
                  <IconLightning className="h-4 w-4" /> Free
                </span>
              )}
            </span>
          </div>
        </div>
      </motion.article>
    </Link>
  );
}
