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

import type {
  Payment,
  PaymentMethod,
  PaymentStatus,
  AuditAction,
  AuditEvent,
} from "@/lib/db/store";

/* ─── Vocabulary ─────────────────────────────────────────────────────── */

/** Which side of the business the money came from. */
export type TxSource = "course" | "session" | "engagement" | "other";

/**
 * Statuses the app still produces — exactly one. Checkout auto-verifies,
 * and nothing afterwards changes a payment's status: the ledger is
 * immutable. `pending` / `rejected` / `refunded` remain in the type so
 * legacy rows and the Supabase enum still parse, but nothing produces
 * them and the filter UI doesn't offer them.
 */
export const TX_STATUSES: PaymentStatus[] = ["verified"];

export const TX_METHODS: PaymentMethod[] = [
  "gcash",
  "maya",
  "bank_transfer",
  "cash",
  "other",
];

/**
 * Rails the customer can settle an invoice on without anyone keying it
 * in. Everything else — cash over the counter, a bank transfer finance
 * spots on the statement — arrives through the encoder instead.
 */
export const GATEWAY_METHODS: PaymentMethod[] = ["gcash", "maya"];

/** Methods only finance can record, because only they witness the money. */
export const ENCODED_METHODS: PaymentMethod[] = ["cash", "bank_transfer"];

export function isEncodedMethod(m: PaymentMethod): boolean {
  return ENCODED_METHODS.includes(m);
}

export const statusMeta: Record<
  PaymentStatus,
  { label: string; blurb: string; chip: string; dot: string }
> = {
  pending: {
    label: "Pending",
    blurb: "Legacy status — checkout now clears payments on arrival",
    chip: "bg-gold-500/15 text-cocoa-900 ring-gold-500/30",
    dot: "bg-gold-500",
  },
  verified: {
    label: "Verified",
    blurb: "Cleared automatically at checkout and credited",
    chip: "bg-maroon-50 text-maroon-800 ring-maroon-700/20",
    dot: "bg-maroon-700",
  },
  rejected: {
    label: "Rejected",
    blurb: "Legacy status — no longer produced by the app",
    chip: "bg-cocoa-900 text-cream-50 ring-cocoa-900",
    dot: "bg-cocoa-900",
  },
  refunded: {
    label: "Refunded",
    blurb: "Legacy status — refunds are handled outside the app",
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
  cash: {
    label: "Cash",
    chip: "bg-gold-500/20 text-cocoa-900 ring-gold-500/30",
    bar: "bg-gold-500",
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
  engagement: {
    label: "Engagements",
    bar: "bg-gradient-to-r from-cocoa-700 to-gold-500",
  },
  other: { label: "Other", bar: "bg-gradient-to-r from-cocoa-600 to-cocoa-400" },
};

export function txSource(p: Payment): TxSource {
  // Invoice money is the consulting side of the business — checked
  // first, since a tranche payment carries no course or booking.
  if (p.invoice_id) return "engagement";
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

/**
 * A payment's method as people read it. Online bank and card payments
 * through Xendit are stored as "other" (no database change), with the
 * bank's name kept in the notes: "Paid online with BPI online banking
 * through Xendit". This reads it back so receipts say "BPI online
 * banking", not "Other".
 */
export function paymentMethodLabel(p: { method: string; notes?: string | null }): string {
  if (p.method === "other") {
    const m = /^Paid online with (.+?) through Xendit/.exec(p.notes ?? "");
    if (m) return m[1];
  }
  return methodLabel(p.method);
}

/* ─── Formatting ─────────────────────────────────────────────────────── */

/** ₱1,234 — no decimals, because the store holds whole pesos. */
export function peso(n: number): string {
  const rounded = Math.round(n);
  return `₱${rounded.toLocaleString("en-PH")}`;
}

/** ₱55,307.84 — centavos shown, for messages where a few centavos matter. */
export function pesoExact(n: number): string {
  return `₱${n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Compact form for tight KPI tiles: ₱1.2k / ₱1.4M. */
export function pesoCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `₱${(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `₱${Math.round(n / 1000)}k`;
  return peso(n);
}

/* Manila's clock and calendar: these pages render on a server in UTC,
   where a payment made at 7:00 AM read as the day before. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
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
    source: ["course", "session", "engagement", "other"].includes(source)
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
  /**
   * Money actually earned. Equals verifiedRevenue for anything the app
   * produces today; the refund subtraction only matters for legacy rows
   * written before refunds were removed.
   */
  netRevenue: number;
  verifiedRevenue: number;
  refundedTotal: number;
  /** Everything submitted, regardless of status. */
  grossSubmitted: number;
  counts: Record<PaymentStatus, number>;
  averageTicket: number;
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
  let grossSubmitted = 0;

  for (const p of payments) {
    counts[p.status] = (counts[p.status] ?? 0) + 1;
    grossSubmitted += p.amount;

    if (p.status === "verified") verifiedRevenue += p.amount;
    else if (p.status === "refunded") refundedTotal += p.amount;
  }

  return {
    count: payments.length,
    netRevenue: verifiedRevenue - refundedTotal,
    verifiedRevenue,
    refundedTotal,
    grossSubmitted,
    counts,
    averageTicket:
      counts.verified > 0 ? Math.round(verifiedRevenue / counts.verified) : 0,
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

/* ─── Receipts ───────────────────────────────────────────────────────── */

/**
 * Official receipt numbers, in the form `MCPS-2026-0007`.
 *
 * Numbered by ascending submission time within each calendar year. New
 * payments always carry the newest timestamp, so they take the next
 * number and never renumber anything already issued — which is the
 * whole point of a receipt number.
 *
 * Returns a Map so the ledger, the receipts list, and a single receipt
 * page all resolve the same number from the same input.
 */
export function receiptNumbers(payments: Payment[]): Map<string, string> {
  const byYear = new Map<number, Payment[]>();

  for (const p of payments) {
    const year = new Date(p.created_at).getFullYear();
    const list = byYear.get(year) ?? [];
    list.push(p);
    byYear.set(year, list);
  }

  const out = new Map<string, string>();
  for (const [year, list] of byYear) {
    list
      .slice()
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime() ||
          a.id.localeCompare(b.id),
      )
      .forEach((p, i) => {
        out.set(p.id, `MCPS-${year}-${String(i + 1).padStart(4, "0")}`);
      });
  }
  return out;
}

/** A receipt exists for money that was actually collected. */
export function isReceiptable(p: Payment): boolean {
  return p.status === "verified";
}

/* ─── Audit log ──────────────────────────────────────────────────────── */

export const auditMeta: Record<
  AuditAction,
  { label: string; chip: string; dot: string }
> = {
  "payment.recorded": {
    label: "Payment recorded",
    chip: "bg-maroon-50 text-maroon-800 ring-maroon-700/20",
    dot: "bg-maroon-700",
  },
  "payment.encoded": {
    label: "Payment encoded",
    chip: "bg-gold-500/20 text-cocoa-900 ring-gold-500/30",
    dot: "bg-gold-500",
  },
  "payment.note_added": {
    label: "Note added",
    chip: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
    dot: "bg-cocoa-400",
  },
  "lead.created": {
    label: "Project lead opened",
    chip: "bg-gold-500/15 text-cocoa-900 ring-gold-500/30",
    dot: "bg-gold-500",
  },
  "lead.document_attached": {
    label: "Document attached",
    chip: "bg-gold-500/15 text-cocoa-900 ring-gold-500/30",
    dot: "bg-gold-500",
  },
  "invoice.created": {
    label: "Invoice raised",
    chip: "bg-maroon-800 text-cream-50 ring-maroon-800",
    dot: "bg-maroon-800",
  },
  "invoice.status_changed": {
    label: "Invoice updated",
    chip: "bg-maroon-50 text-maroon-800 ring-maroon-700/20",
    dot: "bg-maroon-700",
  },
  "receipt.viewed": {
    label: "Receipt opened",
    chip: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
    dot: "bg-cocoa-400",
  },
  "ledger.exported": {
    label: "Ledger exported",
    chip: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
    dot: "bg-cocoa-400",
  },
  // Turning the model on is the louder of the two: it is the entry
  // someone will be looking for when they ask why a document was
  // classified the way it was.
  "settings.ai_enabled": {
    label: "AI layer enabled",
    chip: "bg-maroon-800 text-cream-50 ring-maroon-800",
    dot: "bg-maroon-800",
  },
  "settings.ai_disabled": {
    label: "AI layer disabled",
    chip: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
    dot: "bg-cocoa-400",
  },
  "settings.payment_methods": {
    label: "Payment methods updated",
    chip: "bg-gold-500/15 text-cocoa-900 ring-gold-500/25",
    dot: "bg-gold-500",
  },
  "lead.meeting_plan_set": {
    label: "Meeting plan set",
    chip: "bg-gold-500/15 text-cocoa-900 ring-gold-500/30",
    dot: "bg-gold-500",
  },
  "lead.meeting_added": {
    label: "Session added",
    chip: "bg-gold-500/15 text-cocoa-900 ring-gold-500/30",
    dot: "bg-gold-500",
  },
  // Attendance is the entry someone will go looking for when a progress
  // figure is questioned, so it reads as a decision, not a note.
  "lead.attendance_marked": {
    label: "Attendance recorded",
    chip: "bg-maroon-50 text-maroon-800 ring-maroon-700/20",
    dot: "bg-maroon-700",
  },
  // The moment minutes stop being editable — worth being able to find.
  "lead.minutes_shared": {
    label: "Minutes shared",
    chip: "bg-maroon-800 text-cream-50 ring-maroon-800",
    dot: "bg-maroon-800",
  },
  "course.created": {
    label: "Course drafted",
    chip: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
    dot: "bg-cocoa-400",
  },
  // Loudest of the four: publishing cannot be undone, and this is the
  // entry someone goes looking for when they ask who put it in the
  // catalog and when.
  "course.published": {
    label: "Course published",
    chip: "bg-maroon-800 text-cream-50 ring-maroon-800",
    dot: "bg-maroon-800",
  },
  "course.deleted": {
    label: "Draft course deleted",
    chip: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
    dot: "bg-cocoa-400",
  },
  "course.material_added": {
    label: "Course material added",
    chip: "bg-gold-500/15 text-cocoa-900 ring-gold-500/30",
    dot: "bg-gold-500",
  },
};

export const AUDIT_ACTIONS = Object.keys(auditMeta) as AuditAction[];

export type AuditFilters = {
  q: string;
  action: AuditAction | "all";
  from: string;
  to: string;
};

export function parseAuditFilters(params: RawParams): AuditFilters {
  const action = one(params.action);
  const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  return {
    q: one(params.q).slice(0, 120),
    action: (AUDIT_ACTIONS as string[]).includes(action)
      ? (action as AuditAction)
      : "all",
    from: isDate(one(params.from)) ? one(params.from) : "",
    to: isDate(one(params.to)) ? one(params.to) : "",
  };
}

export function filterAudit(
  events: AuditEvent[],
  f: AuditFilters,
): AuditEvent[] {
  const q = f.q.toLowerCase();
  const fromMs = f.from ? new Date(`${f.from}T00:00:00`).getTime() : -Infinity;
  const toMs = f.to ? new Date(`${f.to}T23:59:59.999`).getTime() : Infinity;

  return events.filter((e) => {
    if (f.action !== "all" && e.action !== f.action) return false;
    const ms = new Date(e.at).getTime();
    if (ms < fromMs || ms > toMs) return false;
    if (q) {
      const hay = [
        e.summary,
        e.actor_name,
        e.actor_email,
        e.action,
        ...Object.values(e.meta ?? {}),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/* ─── Project leads: search + sort ───────────────────────────────────── */

export type LeadSort = "newest" | "oldest" | "title" | "documents" | "customer";

export type LeadFilters = {
  q: string;
  status: "all" | "active" | "draft" | "archived";
  sort: LeadSort;
};

export function parseLeadFilters(params: RawParams): LeadFilters {
  const status = one(params.status);
  const sort = one(params.sort);
  return {
    q: one(params.q).slice(0, 120),
    status: (["active", "draft", "archived"] as const).includes(
      status as "active",
    )
      ? (status as LeadFilters["status"])
      : "all",
    sort: (["newest", "oldest", "title", "documents", "customer"] as const).includes(
      sort as LeadSort,
    )
      ? (sort as LeadSort)
      : "newest",
  };
}

type LeadLike = {
  title: string;
  customerName: string;
  customerEmail: string;
  organization: string;
  owner: string;
  summary: string;
  status: string;
  startedAt: string;
  docs: Array<{ name: string }>;
};

export function filterLeads<T extends LeadLike>(
  leads: T[],
  f: LeadFilters,
): T[] {
  const q = f.q.toLowerCase();

  const rows = leads.filter((l) => {
    if (f.status !== "all" && l.status !== f.status) return false;
    if (!q) return true;
    const hay = [
      l.title,
      l.customerName,
      l.customerEmail,
      l.organization,
      l.owner,
      l.summary,
      ...l.docs.map((d) => d.name),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });

  const newest = (a: T, b: T) =>
    new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime();

  switch (f.sort) {
    case "oldest":
      return rows.sort((a, b) => -newest(a, b));
    case "title":
      return rows.sort((a, b) => a.title.localeCompare(b.title));
    case "customer":
      return rows.sort((a, b) => a.customerName.localeCompare(b.customerName));
    case "documents":
      return rows.sort((a, b) => b.docs.length - a.docs.length || newest(a, b));
    default:
      return rows.sort(newest);
  }
}

/* ─── Invoices ───────────────────────────────────────────────────────── */

export const invoiceStatusMeta: Record<
  string,
  { label: string; chip: string; blurb: string }
> = {
  draft: {
    label: "Draft",
    chip: "bg-bone-100 text-ink-400 ring-cocoa-700/15",
    blurb: "Not yet sent to the client",
  },
  sent: {
    label: "Sent",
    chip: "bg-gold-500/20 text-cocoa-900 ring-gold-500/30",
    blurb: "Awaiting settlement",
  },
  paid: {
    label: "Paid",
    chip: "bg-maroon-50 text-maroon-800 ring-maroon-700/20",
    blurb: "Settled in full",
  },
  void: {
    label: "Void",
    chip: "bg-cocoa-900 text-cream-50 ring-cocoa-900",
    blurb: "Cancelled — excluded from totals",
  },
};

export function isOverdue(invoice: { status: string; due_at: string }): boolean {
  return (
    invoice.status === "sent" && new Date(invoice.due_at).getTime() < Date.now()
  );
}

/**
 * Subtotal / VAT / total, read off the invoice rather than recomputed
 * from today's rate.
 *
 * An invoice is a claim issued at a moment in time. If the firm's VAT
 * status changes tomorrow, every invoice already sent must still say
 * what it said — so the rate travels with the row and this only does
 * the arithmetic.
 */
export function vatBreakdown(invoice: {
  subtotal: number;
  vat_rate: number;
  amount: number;
}): { subtotal: number; rate: number; vat: number; total: number; taxed: boolean } {
  const subtotal = invoice.subtotal ?? invoice.amount;
  const rate = invoice.vat_rate ?? 0;
  return {
    subtotal,
    rate,
    // Derived from the stored total, not from subtotal × rate, so the
    // three numbers on the document always add up exactly.
    vat: Math.max(0, invoice.amount - subtotal),
    total: invoice.amount,
    taxed: rate > 0,
  };
}

/** How a line item's quantity should be read on the document. */
export function lineUnitLabels(unit?: "item" | "hour"): {
  qty: string;
  rate: string;
} {
  return unit === "hour"
    ? { qty: "Hours", rate: "Rate/hr" }
    : { qty: "Qty", rate: "Unit" };
}

/* ─── Instalments and running balance ────────────────────────────────── */

/**
 * One line of the payment plan, with the money received against it.
 *
 * Payments are matched to a tranche by `installment_id`. Anything paid
 * against the invoice without naming a tranche (a customer settling a
 * round figure, say) is applied oldest-tranche-first, which is how a
 * bookkeeper would apply it on paper.
 */
export type InstallmentState = {
  id: string;
  label: string;
  amount: number;
  due_at: string;
  paid: number;
  balance: number;
  settled: boolean;
  overdue: boolean;
  /**
   * Where this sits in the plan, 1-based, and how many there are.
   *
   * Derived from position in the schedule rather than stored, so every
   * invoice reports it — including ones raised before the plan was
   * numbered, and ones whose labels the accountant rewrote by hand.
   * "Instalment 2 of 3" is the thing being asked about on the phone;
   * a label alone doesn't answer it.
   */
  position: number;
  count: number;
};

/** "1 of 3" — or empty when there's only one, where it says nothing. */
export function installmentSequence(t: {
  position: number;
  count: number;
}): string {
  return t.count > 1 ? `${t.position} of ${t.count}` : "";
}

export type InvoiceBalance = {
  total: number;
  paid: number;
  balance: number;
  settled: boolean;
  /** Progress through the plan, 0–1. */
  progress: number;
  schedule: InstallmentState[];
  /** The next tranche still owing, if any. */
  next: InstallmentState | null;
};

type InvoiceLike = {
  amount: number;
  due_at: string;
  status?: string;
  installments?: Array<{
    id: string;
    label: string;
    amount: number;
    due_at: string;
  }>;
};

export function invoiceBalance(
  invoice: InvoiceLike,
  payments: Payment[],
): InvoiceBalance {
  const cleared = payments.filter((p) => p.status === "verified");

  /**
   * An invoice settled before payments were linked to invoices has no
   * rows to compute from. Deriving its balance from those absent rows
   * reports the whole amount outstanding on something already marked
   * paid — "PAID · OVERDUE · ₱0 collected", all at once.
   *
   * Narrow on purpose: only when the status says paid *and* nothing is
   * linked. Once a payment is attached, the ledger is the truth and a
   * shortfall against a "paid" status is a real discrepancy that should
   * stay visible rather than being papered over.
   */
  if (invoice.status === "paid" && cleared.length === 0) {
    const schedule = (
      invoice.installments && invoice.installments.length > 0
        ? invoice.installments
        : [
            {
              id: "full",
              label: "Full payment",
              amount: invoice.amount,
              due_at: invoice.due_at,
            },
          ]
    ).map((t, i, all) => ({
      ...t,
      paid: t.amount,
      balance: 0,
      settled: true,
      overdue: false,
      position: i + 1,
      count: all.length,
    }));

    return {
      total: invoice.amount,
      paid: invoice.amount,
      balance: 0,
      settled: true,
      progress: 1,
      schedule,
      next: null,
    };
  }
  const schedule = (
    invoice.installments && invoice.installments.length > 0
      ? invoice.installments
      : [
          {
            id: "full",
            label: "Full payment",
            amount: invoice.amount,
            due_at: invoice.due_at,
          },
        ]
  ).map((t) => ({ ...t, paid: 0 }));

  const byId = new Map(schedule.map((t) => [t.id, t]));
  let unassigned = 0;

  for (const p of cleared) {
    const tranche = p.installment_id ? byId.get(p.installment_id) : undefined;
    if (tranche) tranche.paid += p.amount;
    else unassigned += p.amount;
  }

  // Spill anything unattributed down the schedule, oldest first.
  for (const t of schedule) {
    if (unassigned <= 0) break;
    const room = Math.max(0, t.amount - t.paid);
    const applied = Math.min(room, unassigned);
    t.paid += applied;
    unassigned -= applied;
  }

  const now = Date.now();
  const states: InstallmentState[] = schedule.map((t, i) => {
    const balance = Math.max(0, t.amount - t.paid);
    return {
      id: t.id,
      label: t.label,
      amount: t.amount,
      due_at: t.due_at,
      paid: Math.min(t.paid, t.amount),
      balance,
      settled: balance <= 0,
      overdue: balance > 0 && new Date(t.due_at).getTime() < now,
      position: i + 1,
      count: schedule.length,
    };
  });

  const paid = cleared.reduce((sum, p) => sum + p.amount, 0);
  const balance = Math.max(0, invoice.amount - paid);

  return {
    total: invoice.amount,
    paid,
    balance,
    settled: balance <= 0,
    progress: invoice.amount > 0 ? Math.min(1, paid / invoice.amount) : 0,
    schedule: states,
    next: states.find((t) => !t.settled) ?? null,
  };
}

/** Group a ledger by the invoice each payment settles. */
export function paymentsByInvoice(
  payments: Payment[],
): Map<string, Payment[]> {
  const map = new Map<string, Payment[]>();
  for (const p of payments) {
    if (!p.invoice_id) continue;
    const list = map.get(p.invoice_id) ?? [];
    list.push(p);
    map.set(p.invoice_id, list);
  }
  return map;
}

/**
 * The billing position across a set of invoices, computed from money
 * actually received rather than from the status flag — a part-paid
 * invoice is neither fully settled nor fully outstanding.
 */
export type BillingSummary = {
  /** Invoices that count — drafts and voids excluded. */
  count: number;
  billed: number;
  collected: number;
  outstanding: number;
  overdue: number;
};

export function summarizeBilling(
  invoices: Array<InvoiceLike & { id: string; status: string }>,
  payments: Payment[],
): BillingSummary {
  const ledger = paymentsByInvoice(payments);
  let count = 0;
  let billed = 0;
  let collected = 0;
  let outstanding = 0;
  let overdue = 0;

  for (const inv of invoices) {
    if (inv.status === "void" || inv.status === "draft") continue;
    const bal = invoiceBalance(inv, ledger.get(inv.id) ?? []);
    count++;
    billed += bal.total;
    collected += bal.paid;
    outstanding += bal.balance;
    overdue += bal.schedule
      .filter((t) => t.overdue)
      .reduce((sum, t) => sum + t.balance, 0);
  }

  return { count, billed, collected, outstanding, overdue };
}

/* ─── Lead documents ─────────────────────────────────────────────────── */

export const DOC_LABELS = [
  "contract",
  "invoice",
  "receipt",
  "proposal",
  "brief",
  "other",
] as const;

export type DocLabel = (typeof DOC_LABELS)[number];

/**
 * Filename-based guess, so the right type is preselected the moment a
 * file is picked. Mirrors docLabel() in lib/db/store.ts, which does the
 * same inference server-side for rows that never carried a label.
 */
export function guessDocLabel(name: string): DocLabel {
  const n = name.toLowerCase();
  if (/contract|agreement|sow|msa|signed/.test(n)) return "contract";
  if (/invoice|billing/.test(n)) return "invoice";
  if (/receipt|acknowledg/.test(n)) return "receipt";
  if (/proposal|quote|quotation|scope/.test(n)) return "proposal";
  if (/brief|kickoff|synthesis|deck|packet/.test(n)) return "brief";
  return "other";
}

export const docLabelMeta: Record<string, { label: string; chip: string }> = {
  contract: { label: "Contract", chip: "bg-maroon-800 text-cream-50" },
  invoice: { label: "Invoice", chip: "bg-gold-500/20 text-cocoa-900" },
  receipt: { label: "Receipt", chip: "bg-gold-500/20 text-cocoa-900" },
  proposal: { label: "Proposal", chip: "bg-bone-100 text-cocoa-700" },
  brief: { label: "Brief", chip: "bg-bone-100 text-cocoa-700" },
  other: { label: "Document", chip: "bg-bone-100 text-ink-400" },
};

/* ─── Export ─────────────────────────────────────────────────────────── */

const CSV_COLUMNS = [
  "Receipt no.",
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

/**
 * Accountant-facing CSV — one row per transaction, Excel-safe.
 *
 * `receipts` must come from receiptNumbers() over the *full* ledger, not
 * the filtered slice, or the numbers won't match the issued receipts.
 */
export function toCsv(
  payments: Payment[],
  receipts?: Map<string, string>,
): string {
  const lines = [CSV_COLUMNS.map(csvCell).join(",")];

  for (const p of payments) {
    const created = new Date(p.created_at);
    lines.push(
      [
        receipts?.get(p.id) ?? "",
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
