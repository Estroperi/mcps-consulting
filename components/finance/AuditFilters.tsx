"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { AUDIT_ACTIONS, auditMeta, type AuditFilters as Filters } from "@/lib/finance";
import { IconSearch, IconClose } from "@/components/icons/Icon";

/** Search, action-type, and date filters for the audit log. */
export function AuditFilters({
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
      sp.delete("page");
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
    (filters.action !== "all" ? 1 : 0) +
    (filters.from || filters.to ? 1 : 0);

  return (
    <div className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-4 shadow-soft md:p-5">
      <div className="relative">
        <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search who, what, reference, or filename…"
          aria-label="Search the activity log"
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

      {/* Action-type chips read faster than a select for seven options. */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Chip
          active={filters.action === "all"}
          onClick={() => push({ action: "all" })}
        >
          All activity
        </Chip>
        {AUDIT_ACTIONS.map((a) => (
          <Chip
            key={a}
            active={filters.action === a}
            onClick={() => push({ action: a })}
          >
            {auditMeta[a].label}
          </Chip>
        ))}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:max-w-md">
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
          of {totalCount.toLocaleString()} events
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

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] transition",
        active
          ? "bg-cocoa-900 text-cream-50 shadow-soft"
          : "bg-bone-100 text-ink-400 hover:text-cocoa-900",
      )}
    >
      {children}
    </button>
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
          "w-full cursor-pointer rounded-xl border bg-bone-100/60 px-3 py-2 text-xs text-ink-900 outline-none transition focus:ring-2 focus:ring-maroon-700/15",
          value
            ? "border-maroon-700/40 bg-maroon-50/50 font-medium"
            : "border-cocoa-700/15",
        )}
      />
    </div>
  );
}
