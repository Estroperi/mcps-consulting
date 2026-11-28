import Link from "next/link";
import { cn } from "@/lib/utils";
import { IconArrowRight, IconArrowUpRight } from "@/components/icons/Icon";
import { peso, statusMeta, methodMeta, type Slice } from "@/lib/finance";
import type { PaymentStatus } from "@/lib/db/store";

/* ─── Page furniture ─────────────────────────────────────────────────── */

export function FinanceHeader({
  script,
  title,
  blurb,
  actions,
}: {
  script: string;
  title: string;
  blurb: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="font-script text-3xl text-cocoa-700/80 -rotate-2">{script}</p>
        <h1 className="mt-1 font-display text-display-md text-ink-900">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-400">{blurb}</p>
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}

export function Panel({
  title,
  eyebrow,
  href,
  hrefLabel = "Open",
  className,
  children,
}: {
  title: string;
  eyebrow?: string;
  href?: string;
  hrefLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <article className={cn("card p-6 md:p-7", className)}>
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-cocoa-600">
              {eyebrow}
            </p>
          ) : null}
          <h2 className="font-display text-xl text-ink-900">{title}</h2>
        </div>
        {href ? (
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium uppercase tracking-[0.1em] text-maroon-800 transition hover:gap-2"
          >
            {hrefLabel}
            <IconArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </header>
      {children}
    </article>
  );
}

export function EmptyState({ text, sub }: { text: string; sub?: string }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-cocoa-700/15 bg-bone-50/60 p-10 text-center">
      <p className="font-script text-2xl text-cocoa-700/80 -rotate-2">{text}</p>
      {sub ? <p className="mt-2 text-sm text-ink-400">{sub}</p> : null}
    </div>
  );
}

/* ─── Numbers ────────────────────────────────────────────────────────── */

export function StatCard({
  label,
  value,
  sub,
  delta,
  tone = "plain",
  Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  /** Percent change vs the comparison window; null hides the pill. */
  delta?: number | null;
  tone?: "plain" | "good" | "warn" | "dark";
  Icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}) {
  const tones = {
    plain: "border-cocoa-700/10 bg-bone-50",
    good: "border-maroon-700/20 bg-maroon-50/60",
    warn: "border-gold-500/30 bg-gold-500/10",
    dark: "border-cocoa-900 bg-cocoa-900 text-cream-50",
  } as const;

  const isDark = tone === "dark";

  return (
    <article
      className={cn(
        "rounded-3xl border p-6 transition-shadow hover:shadow-soft",
        !isDark && "stat-tile",
        tones[tone],
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            "text-[0.7rem] font-semibold uppercase tracking-[0.1em]",
            isDark ? "text-cream-50/70" : "text-ink-400",
          )}
        >
          {label}
        </p>
        {Icon ? (
          <Icon
            className={cn(
              "h-4 w-4 shrink-0",
              isDark ? "text-cream-50/60" : "stat-icon",
            )}
          />
        ) : null}
      </div>

      <p
        className={cn(
          "mt-2 font-display text-3xl tabular-nums",
          isDark ? "text-cream-50" : "text-ink-900",
        )}
      >
        {value}
      </p>

      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        {delta !== undefined && delta !== null ? <DeltaPill pct={delta} /> : null}
        {sub ? (
          <p className={cn("text-xs", isDark ? "text-cream-50/70" : "text-ink-400")}>
            {sub}
          </p>
        ) : null}
      </div>
    </article>
  );
}

export function DeltaPill({ pct }: { pct: number }) {
  const up = pct >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[0.7rem] font-bold tabular-nums",
        up ? "bg-maroon-50 text-maroon-800" : "bg-cocoa-900/8 text-cocoa-700",
      )}
      title="vs the previous period of equal length"
    >
      <IconArrowUpRight className={cn("h-3 w-3", !up && "rotate-90")} />
      {up ? "+" : ""}
      {pct.toFixed(0)}%
    </span>
  );
}

/* ─── Chips ──────────────────────────────────────────────────────────── */

export function StatusChip({
  status,
  size = "sm",
}: {
  status: PaymentStatus;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-bold uppercase tracking-[0.08em] ring-1",
        size === "md"
          ? "px-3 py-1 text-[0.72rem]"
          : "px-2.5 py-0.5 text-[0.7rem]",
        statusMeta[status].chip,
      )}
    >
      {statusMeta[status].label}
    </span>
  );
}

export function MethodChip({ method }: { method: string }) {
  const meta = methodMeta[method] ?? methodMeta.other!;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.7rem] font-bold uppercase tracking-[0.08em] ring-1",
        meta.chip,
      )}
    >
      {meta.label}
    </span>
  );
}

/* ─── Breakdown list ─────────────────────────────────────────────────── */

/** Horizontal share bars — used for method mix, source mix, top items. */
export function ShareBars({
  slices,
  barFor,
  emptyText = "Nothing verified in this window yet.",
}: {
  slices: Slice[];
  /** Optional per-slice bar colour; defaults to the brand gradient. */
  barFor?: (s: Slice) => string;
  emptyText?: string;
}) {
  if (slices.length === 0) {
    return <p className="text-sm text-ink-400">{emptyText}</p>;
  }
  const max = Math.max(...slices.map((s) => s.revenue), 1);

  return (
    <ul className="space-y-3.5">
      {slices.map((s) => (
        <li key={s.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium text-ink-900">
              {s.label}
            </span>
            <span className="shrink-0 tabular-nums text-ink-900">
              {peso(s.revenue)}
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-bone-100">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                barFor?.(s) ?? "bg-gradient-to-r from-maroon-800 to-gold-500",
              )}
              style={{ width: `${Math.max(2, (s.revenue / max) * 100)}%` }}
            />
          </div>
          <p className="mt-1 text-[0.7rem] uppercase tracking-[0.1em] text-ink-400 tabular-nums">
            {s.count} transaction{s.count === 1 ? "" : "s"} ·{" "}
            {(s.share * 100).toFixed(0)}% of revenue
          </p>
        </li>
      ))}
    </ul>
  );
}
