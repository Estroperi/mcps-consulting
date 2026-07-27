"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { LeadFilters as Filters } from "@/lib/finance";
import { IconSearch, IconClose } from "@/components/icons/Icon";

/**
 * Search + sort for the project leads list.
 *
 * Same URL-driven contract as the ledger filters: state lives in the
 * query string so a view is shareable and survives a refresh. Search is
 * debounced; the sort select applies immediately.
 */
export function LeadFilters({
  filters,
  resultCount,
  totalCount,
}: {
  filters: Filters;
  resultCount: number;
  totalCount: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = React.useTransition();

  const [q, setQ] = React.useState(filters.q);
  React.useEffect(() => setQ(filters.q), [filters.q]);

  const push = React.useCallback(
    (patch: Record<string, string>) => {
      const sp = new URLSearchParams(searchParams?.toString() ?? "");
      for (const [k, v] of Object.entries(patch)) {
        if (!v || v === "all") sp.delete(k);
        else sp.set(k, v);
      }
      const qs = sp.toString();
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    },
    [pathname, router, searchParams],
  );

  React.useEffect(() => {
    if (q === filters.q) return;
    const t = setTimeout(() => push({ q }), 300);
    return () => clearTimeout(t);
  }, [q, filters.q, push]);

  const active =
    (filters.q ? 1 : 0) +
    (filters.status !== "all" ? 1 : 0) +
    (filters.sort !== "newest" ? 1 : 0);

  return (
    <div className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-4 shadow-soft md:p-5">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_11rem_13rem]">
        <div className="relative">
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search title, customer, organisation, owner, or attached file…"
            aria-label="Search project leads"
            className="w-full rounded-full border border-cocoa-700/15 bg-bone-100/60 py-2.5 pl-10 pr-9 text-sm text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-maroon-700/50 focus:bg-bone-50 focus:ring-2 focus:ring-maroon-700/15"
          />
          {q ? (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-400 transition hover:text-cocoa-900"
            >
              <IconClose className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <Select
          label="Status"
          value={filters.status}
          onChange={(v) => push({ status: v })}
          options={[
            { value: "all", label: "All statuses" },
            { value: "active", label: "Active" },
            { value: "draft", label: "Draft" },
            { value: "archived", label: "Archived" },
          ]}
        />

        <Select
          label="Sort by"
          value={filters.sort}
          onChange={(v) => push({ sort: v })}
          options={[
            { value: "newest", label: "Newest first" },
            { value: "oldest", label: "Oldest first" },
            { value: "title", label: "Title (A–Z)" },
            { value: "customer", label: "Customer (A–Z)" },
            { value: "documents", label: "Most documents" },
          ]}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-cocoa-700/8 pt-3">
        <p className="text-xs text-ink-400 tabular-nums">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={resultCount}
              initial={{ opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 3 }}
              transition={{ duration: 0.15 }}
              className="inline-block font-semibold text-ink-900"
            >
              {resultCount.toLocaleString()}
            </motion.span>
          </AnimatePresence>{" "}
          of {totalCount.toLocaleString()} project leads
          {pending ? <span className="ml-2 text-cocoa-400">updating…</span> : null}
        </p>

        {active > 0 ? (
          <button
            type="button"
            onClick={() =>
              startTransition(() => router.replace(pathname, { scroll: false }))
            }
            className="ml-auto inline-flex items-center gap-1 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-maroon-800 transition hover:text-maroon-700"
          >
            <IconClose className="h-3 w-3" />
            Reset
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (v: string) => void;
}) {
  const id = React.useId();
  const isSet = value !== "all" && value !== "newest";
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className={cn(
          "w-full cursor-pointer rounded-full border bg-bone-100/60 px-4 py-2.5 text-sm text-ink-900 outline-none transition focus:ring-2 focus:ring-maroon-700/15",
          isSet
            ? "border-maroon-700/40 bg-maroon-50/50 font-medium"
            : "border-cocoa-700/15",
        )}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
