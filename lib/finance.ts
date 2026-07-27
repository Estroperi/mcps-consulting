/**
 * Finance domain helpers.
 *
 * Deliberately free of `server-only` and of any I/O: the finance pages
 * (server), the filter/table components (client), and the CSV export
 * route all derive their numbers from these same functions, so a figure
 * on the dashboard can never disagree with the same figure in a report
 * or an export.
 *
 * Money is whole PHP pesos throughout, matching lib/db/store.ts.
 */

import type { Payment, PaymentMethod, PaymentStatus } from "@/lib/db/store";

/* ─── Vocabulary ─────────────────────────────────────────────────────── */

/** Which side of the business the money came from. */
export type TxSource = "course" | "session" | "other";

export const TX_STATUSES: PaymentStatus[] = [
  "pending",
  "verified",
  "rejected",
  "refunded",
];

export const TX_METHODS: PaymentMethod[] = [
  "gcash",
  "maya",
  "bank_transfer",
  "other",
];

export const statusMeta: Record<
  PaymentStatus,
  { label: string; blurb: string; chip: string; dot: string }
> = {
  pending: {
    label: "Pending",
    blurb: "Waiting on a finance decision",
    chip: "bg-gold-500/15 text-cocoa-900 ring-gold-500/30",
    dot: "bg-gold-500",
  },
  verified: {
    label: "Verified",
    blurb: "Matched to the statement and credited",
    chip: "bg-maroon-50 text-maroon-800 ring-maroon-700/20",
    dot: "bg-maroon-700",
  },
  rejected: {
    label: "Rejected",
    blurb: "Reference could not be matched",
    chip: "bg-cocoa-900 text-cream-50 ring-cocoa-900",
    dot: "bg-cocoa-900",
  },
  refunded: {
    label: "Refunded",
    blurb: "Money returned to the payer",
    chip: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
    dot: "bg-cocoa-400",
  },
};

export const methodMeta: Record<string, { label: string; chip: string; bar: string }> = {
  gcash: {
    label: "GCash",
    chip: "bg-[#0070ff]/10 text-[#0046aa] ring-[#0070ff]/20",
    bar: "bg-[#0070ff]",
  },
  maya: {
    label: "Maya",
    chip: "bg-[#00c2a8]/15 text-[#00695b] ring-[#00c2a8]/25",
    bar: "bg-[#00a58f]",
  },
  bank_transfer: {
    label: "Bank transfer",
    chip: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
    bar: "bg-cocoa-600",
  },
  other: {
    label: "Other",
    chip: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
    bar: "bg-cocoa-400",
  },
};

export const sourceMeta: Record<TxSource, { label: string; bar: string }> = {
  course: { label: "Learning Hub", bar: "bg-gradient-to-r from-maroon-800 to-gold-500" },
  session: { label: "Sessions", bar: "bg-gradient-to-r from-maroon-700 to-maroon-400" },
  other: { label: "Other", bar: "bg-gradient-to-r from-cocoa-600 to-cocoa-400" },
};

export function txSource(p: Payment): TxSource {
  if (p.course_id) return "course";
  if (p.booking_id) return "session";
  // Booking payments made by guests aren't always linked by id — the
  // description is the fallback signal.
  if (/coaching|consult|discovery|session/i.test(p.description ?? "")) {
    return "session";
  }
  return "other";
}

export function methodLabel(m: string): string {
  return methodMeta[m]?.label ?? m;
}

/* ─── Formatting ─────────────────────────────────────────────────────── */

/** ₱1,234 — no decimals, because the store holds whole pesos. */
export function peso(n: number): string {
  const rounded = Math.round(n);
  return `₱${rounded.toLocaleString("en-PH")}`;
}

/** Compact form for tight KPI tiles: ₱1.2k / ₱1.4M. */
export function pesoCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `₱${(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `₱${Math.round(n / 1000)}k`;
  return peso(n);
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** "3h 20m" / "2d 4h" — how long a decision took. */
export function formatDuration(ms: number): string {
  const mins = Math.max(0, Math.round(ms / 60_000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

/* ─── Filtering ──────────────────────────────────────────────────────── */

export type FinanceFilters = {
  q: string;
  status: PaymentStatus | "all";
  method: PaymentMethod | "all";
  source: TxSource | "all";
  /** Inclusive ISO dates (yyyy-mm-dd), empty string = unbounded. */
  from: string;
  to: string;
  sort: "newest" | "oldest" | "highest" | "lowest";
};

export const defaultFilters: FinanceFilters = {
  q: "",
  status: "all",
  method: "all",
  source: "all",
  from: "",
  to: "",
  sort: "newest",
};

type RawParams = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

/** Read filters off a Next.js searchParams object, falling back to defaults. */
export function parseFilters(params: RawParams): FinanceFilters {
  const status = one(params.status);
  const method = one(params.method);
  const source = one(params.source);
  const sort = one(params.sort);
  const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

  return {
    q: one(params.q).slice(0, 120),
    status: (TX_STATUSES as string[]).includes(status)
      ? (status as PaymentStatus)
      : "all",
    method: (TX_METHODS as string[]).includes(method)
      ? (method as PaymentMethod)
      : "all",
    source: ["course", "session", "other"].includes(source)
      ? (source as TxSource)
      : "all",
    from: isDate(one(params.from)) ? one(params.from) : "",
    to: isDate(one(params.to)) ? one(params.to) : "",
    sort: (["newest", "oldest", "highest", "lowest"] as const).includes(
      sort as FinanceFilters["sort"],
    )
      ? (sort as FinanceFilters["sort"])
      : "newest",
  };
}

/** Serialize filters back to a query string, omitting defaults. */
export function filtersToQuery(f: FinanceFilters): string {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.status !== "all") sp.set("status", f.status);
  if (f.method !== "all") sp.set("method", f.method);
  if (f.source !== "all") sp.set("source", f.source);
  if (f.from) sp.set("from", f.from);
  if (f.to) sp.set("to", f.to);
  if (f.sort !== "newest") sp.set("sort", f.sort);
  return sp.toString();
}

export function activeFilterCount(f: FinanceFilters): number {
  let n = 0;
  if (f.q) n++;
  if (f.status !== "all") n++;
  if (f.method !== "all") n++;
  if (f.source !== "all") n++;
  if (f.from || f.to) n++;
  return n;
}

export function filterPayments(
  payments: Payment[],
  f: FinanceFilters,
): Payment[] {
  const q = f.q.toLowerCase();
  // `to` is inclusive of the whole day.
  const fromMs = f.from ? new Date(`${f.from}T00:00:00`).getTime() : -Infinity;
  const toMs = f.to ? new Date(`${f.to}T23:59:59.999`).getTime() : Infinity;

  const rows = payments.filter((p) => {
    if (f.status !== "all" && p.status !== f.status) return false;
    if (f.method !== "all" && p.method !== f.method) return false;
    if (f.source !== "all" && txSource(p) !== f.source) return false;

    const ms = new Date(p.created_at).getTime();
    if (ms < fromMs || ms > toMs) return false;

    if (q) {
      const haystack = [
        p.reference,
        p.description,
        p.payer_name,
        p.payer_email,
        p.reviewed_by,
        p.notes,
        String(p.amount),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const byDate = (a: Payment, b: Payment) =>
    new Date(b.created_at).getTime() - new Date(a.created_at).getTime();

  switch (f.sort) {
    case "oldest":
      return rows.sort((a, b) => -byDate(a, b));
    case "highest":
      return rows.sort((a, b) => b.amount - a.amount || byDate(a, b));
    case "lowest":
      return rows.sort((a, b) => a.amount - b.amount || byDate(a, b));
    default:
      return rows.sort(byDate);
  }
}

/* ─── Aggregation ────────────────────────────────────────────────────── */

export type FinanceSummary = {
  count: number;
  /** Money actually earned: verified minus refunded. */
  netRevenue: number;
  verifiedRevenue: number;
  refundedTotal: number;
  pendingTotal: number;
  rejectedTotal: number;
  /** Everything submitted, regardless of outcome. */
  grossSubmitted: number;
  counts: Record<PaymentStatus, number>;
  averageTicket: number;
  /** Share of decided transactions that were verified, 0–1. */
  verificationRate: number;
  /** Mean time from submission to decision, in ms. null when nothing decided. */
  averageDecisionMs: number | null;
  /** Oldest still-pending submission, for the "aging" warning. */
  oldestPending: Payment | null;
};

export function summarize(payments: Payment[]): FinanceSummary {
  const counts: Record<PaymentStatus, number> = {
    pending: 0,
    verified: 0,
    rejected: 0,
    refunded: 0,
  };

  let verifiedRevenue = 0;
  let refundedTotal = 0;
  let pendingTotal = 0;
  let rejectedTotal = 0;
  let grossSubmitted = 0;
  let decisionMsTotal = 0;
  let decisionCount = 0;
  let oldestPending: Payment | null = null;

  for (const p of payments) {
    counts[p.status] = (counts[p.status] ?? 0) + 1;
    grossSubmitted += p.amount;

    if (p.status === "verified") verifiedRevenue += p.amount;
    else if (p.status === "refunded") refundedTotal += p.amount;
    else if (p.status === "rejected") rejectedTotal += p.amount;
    else if (p.status === "pending") {
      pendingTotal += p.amount;
      if (
        !oldestPending ||
        new Date(p.created_at) < new Date(oldestPending.created_at)
      ) {
        oldestPending = p;
      }
    }

    if (p.reviewed_at && p.status !== "pending") {
      const lag =
        new Date(p.reviewed_at).getTime() - new Date(p.created_at).getTime();
      if (lag >= 0) {
        decisionMsTotal += lag;
        decisionCount++;
      }
    }
  }

  const decided = counts.verified + counts.rejected + counts.refunded;

  return {
    count: payments.length,
    // A refund reverses a payment we already counted as verified, so net
    // revenue subtracts it rather than ignoring it.
    netRevenue: verifiedRevenue - refundedTotal,
    verifiedRevenue,
    refundedTotal,
    pendingTotal,
    rejectedTotal,
    grossSubmitted,
    counts,
    averageTicket:
      counts.verified > 0 ? Math.round(verifiedRevenue / counts.verified) : 0,
    verificationRate: decided > 0 ? counts.verified / decided : 0,
    averageDecisionMs: decisionCount > 0 ? decisionMsTotal / decisionCount : null,
    oldestPending,
  };
}

/** Percent change from `previous` to `current`; null when there's no base. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export type Bucket = {
  key: string;
  label: string;
  /** Net revenue landing in this bucket. */
  revenue: number;
  count: number;
};

/** Local-time yyyy-mm-dd — avoids the UTC off-by-one that toISOString gives. */
function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Daily revenue buckets ending today. Only verified money counts, less
 * refunds booked against the day they were submitted.
 */
export function dailyBuckets(payments: Payment[], days: number): Bucket[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const buckets: Bucket[] = [];
  const index = new Map<string, Bucket>();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const b: Bucket = {
      key: dayKey(d),
      label: d.toLocaleDateString("en-PH", { month: "short", day: "numeric" }),
      revenue: 0,
      count: 0,
    };
    buckets.push(b);
    index.set(b.key, b);
  }

  for (const p of payments) {
    const b = index.get(dayKey(new Date(p.created_at)));
    if (!b) continue;
    b.count++;
    if (p.status === "verified") b.revenue += p.amount;
    else if (p.status === "refunded") b.revenue -= p.amount;
  }

  return buckets;
}

/** Monthly revenue buckets ending with the current month. */
export function monthlyBuckets(payments: Payment[], months: number): Bucket[] {
  const now = new Date();
  const buckets: Bucket[] = [];
  const index = new Map<string, Bucket>();

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const b: Bucket = {
      key,
      label: d.toLocaleDateString("en-PH", { month: "short", year: "2-digit" }),
      revenue: 0,
      count: 0,
    };
    buckets.push(b);
    index.set(key, b);
  }

  for (const p of payments) {
    const d = new Date(p.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const b = index.get(key);
    if (!b) continue;
    b.count++;
    if (p.status === "verified") b.revenue += p.amount;
    else if (p.status === "refunded") b.revenue -= p.amount;
  }

  return buckets;
}

export type Slice = {
  key: string;
  label: string;
  revenue: number;
  count: number;
  /** Share of total revenue, 0–1. */
  share: number;
};

function toSlices(
  rows: Map<string, { label: string; revenue: number; count: number }>,
): Slice[] {
  const total = [...rows.values()].reduce((a, r) => a + r.revenue, 0);
  return [...rows.entries()]
    .map(([key, r]) => ({
      key,
      label: r.label,
      revenue: r.revenue,
      count: r.count,
      share: total > 0 ? r.revenue / total : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

/** GCash vs Maya vs the rest, by verified revenue. */
export function methodMix(payments: Payment[]): Slice[] {
  const rows = new Map<string, { label: string; revenue: number; count: number }>();
  for (const p of payments) {
    if (p.status !== "verified") continue;
    const row = rows.get(p.method) ?? {
      label: methodLabel(p.method),
      revenue: 0,
      count: 0,
    };
    row.revenue += p.amount;
    row.count++;
    rows.set(p.method, row);
  }
  return toSlices(rows);
}

/** Learning Hub vs Sessions, by verified revenue. */
export function sourceMix(payments: Payment[]): Slice[] {
  const rows = new Map<string, { label: string; revenue: number; count: number }>();
  for (const p of payments) {
    if (p.status !== "verified") continue;
    const s = txSource(p);
    const row = rows.get(s) ?? { label: sourceMeta[s].label, revenue: 0, count: 0 };
    row.revenue += p.amount;
    row.count++;
    rows.set(s, row);
  }
  return toSlices(rows);
}

/** Top earning line items (course titles / session types), by verified revenue. */
export function topLineItems(payments: Payment[], limit = 6): Slice[] {
  const rows = new Map<string, { label: string; revenue: number; count: number }>();
  for (const p of payments) {
    if (p.status !== "verified") continue;
    const label = p.description ?? p.course_id ?? "Unlabelled";
    const row = rows.get(label) ?? { label, revenue: 0, count: 0 };
    row.revenue += p.amount;
    row.count++;
    rows.set(label, row);
  }
  return toSlices(rows).slice(0, limit);
}

/** Highest-value payers, by verified revenue. */
export function topPayers(payments: Payment[], limit = 6): Slice[] {
  const rows = new Map<string, { label: string; revenue: number; count: number }>();
  for (const p of payments) {
    if (p.status !== "verified") continue;
    const key = p.payer_email ?? p.payer_name ?? "unknown";
    const row = rows.get(key) ?? {
      label: p.payer_name ?? p.payer_email ?? "Guest",
      revenue: 0,
      count: 0,
    };
    row.revenue += p.amount;
    row.count++;
    rows.set(key, row);
  }
  return toSlices(rows).slice(0, limit);
}

/** Payments in the window [daysAgo, 0]. */
export function withinDays(payments: Payment[], days: number): Payment[] {
  const cutoff = Date.now() - days * 86_400_000;
  return payments.filter((p) => new Date(p.created_at).getTime() >= cutoff);
}

/** Payments in the window [2×daysAgo, daysAgo] — the comparison period. */
export function previousWindow(payments: Payment[], days: number): Payment[] {
  const end = Date.now() - days * 86_400_000;
  const start = end - days * 86_400_000;
  return payments.filter((p) => {
    const ms = new Date(p.created_at).getTime();
    return ms >= start && ms < end;
  });
}

/** How long a payment has been sitting undecided, in ms. */
export function ageMs(p: Payment, now = Date.now()): number {
  return now - new Date(p.created_at).getTime();
}

/* ─── Export ─────────────────────────────────────────────────────────── */

const CSV_COLUMNS = [
  "Transaction ID",
  "Date submitted",
  "Time submitted",
  "Reference",
  "Method",
  "Source",
  "Description",
  "Payer name",
  "Payer email",
  "Amount (PHP)",
  "Currency",
  "Status",
  "Reviewed by",
  "Reviewed at",
  "Notes",
] as const;

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  // Guard against CSV formula injection when the file is opened in Excel.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Accountant-facing CSV — one row per transaction, Excel-safe. */
export function toCsv(payments: Payment[]): string {
  const lines = [CSV_COLUMNS.map(csvCell).join(",")];

  for (const p of payments) {
    const created = new Date(p.created_at);
    lines.push(
      [
        p.id,
        created.toLocaleDateString("en-PH"),
        created.toLocaleTimeString("en-PH", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        p.reference,
        methodLabel(p.method),
        sourceMeta[txSource(p)].label,
        p.description ?? "",
        p.payer_name ?? "",
        p.payer_email ?? "",
        p.amount,
        p.currency,
        statusMeta[p.status].label,
        p.reviewed_by ?? "",
        p.reviewed_at ? formatDateTime(p.reviewed_at) : "",
        p.notes ?? "",
      ]
        .map(csvCell)
        .join(","),
    );
  }

  return lines.join("\r\n");
}
