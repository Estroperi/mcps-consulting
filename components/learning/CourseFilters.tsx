"use client";

import { motion } from "framer-motion";
import { courseCategories, type CourseCategory, type CourseTier } from "@/data/courses";
import { cn } from "@/lib/utils";
import { IconSearch, IconSparkle } from "@/components/icons/Icon";

interface CourseFiltersProps {
  query: string;
  onQuery: (v: string) => void;
  category: CourseCategory | "All";
  onCategory: (v: CourseCategory | "All") => void;
  tier: CourseTier | "all";
  onTier: (v: CourseTier | "all") => void;
}

/** Category pills, AI-style search input, and tier toggle. */
export function CourseFilters({
  query,
  onQuery,
  category,
  onCategory,
  tier,
  onTier,
}: CourseFiltersProps) {
  return (
    <div className="space-y-6">
      {/* Search */}
      <div className="relative">
        <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-ink-400">
          <IconSearch className="h-5 w-5" />
        </span>
        <input
          type="text"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Try: 'how to give feedback' or 'leading remote teams'"
          aria-label="Search the Learning Hub"
          className="w-full rounded-full border border-ink-900/10 bg-white px-14 py-4 text-base shadow-soft outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
        />
        <span className="pointer-events-none absolute right-5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-wider text-maroon-800">
          <IconSparkle className="h-3 w-3" /> AI search
        </span>
      </div>

      {/* Categories + tier */}
      <div className="flex flex-wrap items-center gap-2">
        {(["All", ...courseCategories] as const).map((c) => {
          const active = category === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => onCategory(c)}
              className={cn(
                "relative isolate rounded-full px-4 py-2 text-sm font-medium transition-colors",
                active ? "text-cream-50" : "text-ink-900",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="cat-pill"
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                  className="absolute inset-0 -z-10 rounded-full bg-maroon-800"
                />
              ) : null}
              {c}
            </button>
          );
        })}

        <span aria-hidden className="mx-1 hidden h-6 w-px bg-ink-900/10 sm:inline-block" />

        <div className="ml-auto inline-flex items-center rounded-full border border-ink-900/10 bg-white p-1">
          {(["all", "free", "premium"] as const).map((t) => {
            const active = tier === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => onTier(t)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium uppercase tracking-wider transition-colors",
                  active ? "bg-ink-900 text-cream-50" : "text-ink-400 hover:text-ink-900",
                )}
              >
                {t === "all" ? "All" : t}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
