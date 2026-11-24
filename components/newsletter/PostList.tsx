"use client";

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { posts, newsletterTopics, type PostCategory, type Post } from "@/data/newsletter";
import { cn, formatDate } from "@/lib/utils";
import { IconArrowUpRight, IconClock, IconSparkle } from "@/components/icons/Icon";

/** A post is "fresh" if it landed in the last 30 days. */
function isFresh(p: Post): boolean {
  const t = new Date(p.publishedAt).getTime();
  return Date.now() - t < 30 * 24 * 60 * 60 * 1000;
}

function FreshBadge({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em]",
        tone === "dark"
          ? "bg-gold-400 text-cocoa-900"
          : "bg-gold-500 text-sand-50",
      )}
    >
      <IconSparkle className="h-2.5 w-2.5" />
      Just posted
    </span>
  );
}

/**
 * Filterable, animated list of newsletter posts. The featured post is
 * promoted to a hero card; the rest render as a 2-column grid.
 */
/**
 * `list` is the full feed from the server — console posts first, then the
 * seeded field notes. Without it, the seeded list alone.
 */
export function PostList({ list = posts }: { list?: Post[] }) {
  const [topic, setTopic] = React.useState<PostCategory | "All">("All");

  const filtered = React.useMemo(() => {
    if (topic === "All") return list;
    return list.filter((p) => p.category === topic);
  }, [topic, list]);

  // Something just posted takes the hero spot; otherwise the post marked
  // featured does.
  const featured =
    filtered.find((p) => isFresh(p)) ?? filtered.find((p) => p.featured) ?? filtered[0];
  const rest = filtered.filter((p) => p.slug !== featured?.slug);

  return (
    <div>
      {/* Topic pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(["All", ...newsletterTopics] as const).map((t) => {
          const active = topic === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(t)}
              className={cn(
                "relative isolate rounded-full px-4 py-2 text-sm font-medium transition-colors",
                active ? "text-cream-50" : "text-ink-900",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="topic-pill"
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                  className="absolute inset-0 -z-10 rounded-full bg-maroon-800"
                />
              ) : null}
              {t}
            </button>
          );
        })}
      </div>

      {/* Featured */}
      {featured ? (
        <Link
          href={`/newsletter/${featured.slug}`}
          className="group mt-10 block"
        >
          <article className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-maroon-900 via-maroon-800 to-maroon-700 p-10 text-cream-50 shadow-glow md:p-14">
            <div aria-hidden className="absolute inset-0 bg-grain opacity-30" />
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold-400/30 blur-3xl"
            />
            <div className="relative grid gap-8 md:grid-cols-12">
              <div className="md:col-span-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip bg-cream-50/15 text-cream-50 backdrop-blur">
                    {featured.category}
                  </span>
                  {isFresh(featured) ? <FreshBadge tone="dark" /> : null}
                </div>
                <h3 className="mt-5 font-display text-display-md text-balance">
                  {featured.title}
                </h3>
                <p className="mt-4 max-w-2xl text-justify hyphens-auto text-lg text-cream-100/85">
                  {featured.excerpt}
                </p>
                <div className="mt-7 flex items-center gap-4 text-sm text-cream-100/70">
                  <span>{formatDate(featured.publishedAt)}</span>
                  <span aria-hidden>·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <IconClock className="h-4 w-4" />
                    {featured.readMinutes} min read
                  </span>
                  <span aria-hidden>·</span>
                  <span>{featured.author}</span>
                </div>
              </div>
              <div className="flex md:col-span-4 md:items-end md:justify-end">
                <span className="inline-flex items-center gap-2 rounded-full bg-cream-50 px-5 py-2.5 text-sm font-medium text-maroon-900 transition group-hover:-translate-y-0.5">
                  Read article
                  <IconArrowUpRight className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>
            </div>
          </article>
        </Link>
      ) : null}

      {/* Grid */}
      <AnimatePresence mode="popLayout">
        <motion.div
          key={topic}
          layout
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="mt-12 grid gap-5 md:grid-cols-2"
        >
          {rest.map((p) => {
            const fresh = isFresh(p);
            return (
              <Link
                key={p.slug}
                href={`/newsletter/${p.slug}`}
                className="group block h-full"
              >
                <article
                  className={cn(
                    "card card-hover flex h-full flex-col p-7",
                    fresh && "ring-2 ring-gold-500/60",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                      {p.category}
                    </p>
                    {fresh ? <FreshBadge /> : null}
                  </div>
                  {/* Every card the same shape (client, 25 November 2026:
                      "be consistent on the aligning"): two lines kept for
                      the title, three for the excerpt, date row at the
                      bottom. */}
                  <h3
                    className={cn(
                      "mt-3 line-clamp-2 min-h-[2lh] font-display text-2xl leading-snug",
                      fresh ? "text-cocoa-900" : "text-ink-900",
                    )}
                  >
                    {p.title}
                  </h3>
                  <p className="mb-6 mt-3 line-clamp-3 min-h-[3lh] text-justify hyphens-auto text-ink-400">
                    {p.excerpt}
                  </p>
                  <div className="mt-auto flex items-center justify-between border-t border-ink-900/5 pt-4 text-xs text-ink-400">
                    <span>{formatDate(p.publishedAt)}</span>
                    <span className="inline-flex items-center gap-1">
                      <IconClock className="h-3.5 w-3.5" />
                      {p.readMinutes} min
                    </span>
                  </div>
                </article>
              </Link>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
