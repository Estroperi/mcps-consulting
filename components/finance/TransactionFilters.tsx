"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  TX_STATUSES,
  TX_METHODS,
  statusMeta,
  methodLabel,
  sourceMeta,
  type FinanceFilters,
} from "@/lib/finance";
import { IconSearch, IconClose } from "@/components/icons/Icon";

/**
 * URL-driven ledger filters.
 *
 * Every control writes to the query string rather than local state, so a
 * filtered view is shareable, survives a refresh, back/forward works,
 * and the CSV export can reuse the exact same params. Search is
 * debounced and wrapped in a transition so typing never blocks.
 */
export function TransactionFilters({
  filters,
  resultCount,
  totalCount,
  /** Where "clear" resets to. Defaults to the current route. */
  basePath,
  searchPlaceholder = "Search reference, payer, email, amount, or note…",
  noun = "transactions",
}: {
  filters: FinanceFilters;
  resultCount: number;
  totalCount: number;
  basePath?: string;
  searchPlaceholder?: string;
  noun?: string;
}) {
  const router = useRouter();
  // Hooks can't be conditional, so always read the route then override.
  const currentPath = usePathname();
  const pathname = basePath ?? currentPath;
  const searchParams = useSearchParams();
  const [pending, startTransition] = React.useTransition();

  const [q, setQ] = React.useState(filters.q);
  // Keep the box in sync when the URL changes from elsewhere (e.g. "Clear").
  React.useEffect(() => setQ(filters.q), [filters.q]);

  const push = React.useCallback(
    (patch: Record<string, string>) => {
      const sp = new URLSearchParams(searchParams?.toString() ?? "");
      for (const [k, v] of Object.entries(patch)) {
        if (!v || v === "all") sp.delete(k);
        else sp.set(k, v);
      }
      // Any filter change invalidates the current page cursor.
      sp.delete("page");
      const qs = sp.toString();
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    },
    [pathname, router, searchParams],
  );

  // Debounce the text field only — selects should feel instant.
  React.useEffect(() => {
    if (q === filters.q) return;
    const t = setTimeout(() => push({ q }), 300);
    return () => clearTimeout(t);
  }, [q, filters.q, push]);

  const active =
    (filters.q ? 1 : 0) +
    (filters.status !== "all" ? 1 : 0) +
    (filters.method !== "all" ? 1 : 0) +
    (filters.source !== "all" ? 1 : 0) +
    (filters.from || filters.to ? 1 : 0);

  // The export honours whatever is on screen — same params, same rows.
  const exportHref = `/api/finance/export${
    searchParams?.toString() ? `?${searchParams.toString()}` : ""
  }`;

  const statusOptions = [
    { value: "all", label: "All statuses" },
    ...TX_STATUSES.map((s) => ({ value: s, label: statusMeta[s].label })),
  ];

  return (
    <div className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-4 shadow-soft md:p-5">
      {/* Row 1 — search + export */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[15rem] flex-1">
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label="Search"
            className="w-full rounded-full border border-cocoa-700/15 bg-bone-100/60 py-2.5 pl-10 pr-4 text-sm text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-maroon-700/50 focus:bg-bone-50 focus:ring-2 focus:ring-maroon-700/15"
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

        <a
          href={exportHref}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-cocoa-700/20 px-4 py-2.5 text-xs font-medium text-cocoa-700 transition hover:border-cocoa-900 hover:text-cocoa-900"
        >
          Export CSV
          {active > 0 ? (
            <span className="rounded-full bg-cocoa-900/10 px-1.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.14em]">
              filtered
            </span>
          ) : null}
        </a>
      </div>

      {/* Row 2 — the dimensions */}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Select
          label="Status"
          value={filters.status}
          onChange={(v) => push({ status: v })}
          options={statusOptions}
        />
        <Select
          label="Method"
          value={filters.method}
          onChange={(v) => push({ method: v })}
          options={[
            { value: "all", label: "All methods" },
            ...TX_METHODS.map((m) => ({ value: m, label: methodLabel(m) })),
          ]}
        />
        <Select
          label="Source"
          value={filters.source}
          onChange={(v) => push({ source: v })}
          options={[
            { value: "all", label: "All sources" },
            { value: "course", label: sourceMeta.course.label },
            { value: "session", label: sourceMeta.session.label },
            { value: "other", label: sourceMeta.other.label },
          ]}
        />
        <div className="grid grid-cols-2 gap-2">
          <DateInput
            label="From"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(v) => push({ from: v })}
          />
          <DateInput
            label="To"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(v) => push({ to: v })}
          />
        </div>
        <Select
          label="Sort"
          value={filters.sort}
          onChange={(v) => push({ sort: v })}
          options={[
            { value: "newest", label: "Newest first" },
            { value: "oldest", label: "Oldest first" },
            { value: "highest", label: "Highest amount" },
            { value: "lowest", label: "Lowest amount" },
          ]}
        />
      </div>

      {/* Row 3 — result count + reset */}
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
          of {totalCount.toLocaleString()} {noun}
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
            Clear {active} filter{active === 1 ? "" : "s"}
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
      <label
        htmlFor={id}
        className="mb-1 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full cursor-pointer rounded-xl border bg-bone-100/60 px-3 py-2 text-sm text-ink-900 outline-none transition focus:ring-2 focus:ring-maroon-700/15",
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

function DateInput({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (v: string) => void;
}) {
  const id = React.useId();
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400"
      >
        {label}
      </label>
      <input
        id={id}
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full cursor-pointer rounded-xl border bg-bone-100/60 px-2.5 py-2 text-xs text-ink-900 outline-none transition focus:ring-2 focus:ring-maroon-700/15",
          value ? "border-maroon-700/40 bg-maroon-50/50 font-medium" : "border-cocoa-700/15",
        )}
      />
    </div>
  );
}
