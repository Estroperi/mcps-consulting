"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { courses, type CourseCategory, type CourseTier } from "@/data/courses";
import type { CatalogCourse } from "@/lib/courses";
import { CourseCard } from "./CourseCard";
import { CourseFilters } from "./CourseFilters";

/**
 * Lightweight semantic-ish search: ranks courses by overlap of query terms
 * with title, tagline, category, and highlights. The real Clairéa-search
 * upgrade would route through Supabase pgvector + an embedding model.
 */
function searchCourses(query: string, list: CatalogCourse[]): CatalogCourse[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;

  const terms = q.split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return list;

  const scored = list.map((c) => {
    const haystack = [
      c.title,
      c.tagline,
      c.category,
      c.level,
      ...c.highlights,
    ]
      .join(" ")
      .toLowerCase();

    const score = terms.reduce((acc, t) => acc + (haystack.includes(t) ? 1 : 0), 0);
    return { course: c, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.course);
}

/**
 * `catalog` is the full list from the server — console-published courses
 * first, then the seeded eight. Without it the grid falls back to the
 * seeded list alone.
 */
export function CourseGrid({ catalog = courses }: { catalog?: CatalogCourse[] }) {
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<CourseCategory | "All">("All");
  const [tier, setTier] = React.useState<CourseTier | "all">("all");

  const filtered = React.useMemo(() => {
    let list = catalog;
    if (category !== "All") list = list.filter((c) => c.category === category);
    if (tier !== "all") list = list.filter((c) => c.tier === tier);
    return searchCourses(query, list);
  }, [query, category, tier, catalog]);

  return (
    <div>
      <CourseFilters
        query={query}
        onQuery={setQuery}
        category={category}
        onCategory={setCategory}
        tier={tier}
        onTier={setTier}
      />

      <div className="mt-10 flex items-baseline justify-between">
        <p className="text-sm text-ink-400">
          {filtered.length} course{filtered.length === 1 ? "" : "s"}
          {query ? <> matching <span className="font-medium text-ink-900">“{query}”</span></> : null}
        </p>
      </div>

      <AnimatePresence mode="popLayout">
        {filtered.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-10 rounded-3xl border border-dashed border-ink-900/15 p-12 text-center"
          >
            <p className="font-display text-2xl text-ink-900">No matches yet.</p>
            <p className="mt-2 text-ink-400">
              Try a broader phrase, or ask Clairéa in the chat at the bottom right.
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="grid"
            layout
            className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {filtered.map((course) => (
              <motion.div
                key={course.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              >
                <CourseCard course={course} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
