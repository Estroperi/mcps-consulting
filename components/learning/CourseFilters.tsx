"use client";

import { motion } from "framer-motion";
import { courseCategories, type CourseCategory } from "@/data/courses";
import { cn } from "@/lib/utils";
import { IconSearch, IconSparkle } from "@/components/icons/Icon";

interface CourseFiltersProps {
  query: string;
  onQuery: (v: string) => void;
  category: CourseCategory | "All";
  onCategory: (v: CourseCategory | "All") => void;
}

/**
 * Category pills and the AI-style search input. The free/premium toggle is
 * gone: courses have no tiers since the client's review of 3 October 2026.
 */
export function CourseFilters({
  query,
  onQuery,
  category,
  onCategory,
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
          placeholder="Search your courses…"
          aria-label="Search the Learning Hub"
          className="w-full rounded-full border border-ink-900/10 bg-white px-14 py-4 text-base shadow-soft outline-none transition focus:border-maroon-700 focus:ring-4 focus:ring-maroon-700/10"
        />
        <span className="pointer-events-none absolute right-5 top-1/2 inline-flex -translate-y-1/2 items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1 text-[0.72rem] font-semibold uppercase tracking-wider text-maroon-800">
          <IconSparkle className="h-3 w-3" /> AI search
        </span>
      </div>

      {/* Categories */}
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

      </div>
    </div>
  );
}
