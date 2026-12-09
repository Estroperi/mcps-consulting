import type { Invoice, Payment } from "@/lib/db/store";
import { invoiceBalance } from "@/lib/finance";

/**
 * Revenue forecast for the Accountant's Reports page.
 *
 * A prediction from the system's own records, not a guess: for each of
 * the next few months it takes the larger of
 *
 *   1. Scheduled: unpaid instalments of sent invoices that fall due that
 *      month (anything already overdue is expected in the first month),
 *   2. Trend: the pace of the last six months of collections, fitted as a
 *      straight line and averaged with a weighted moving average so one
 *      big month doesn't swing it.
 *
 * Money already promised in a signed contract is the floor; the trend
 * covers everything else (new projects, courses). It runs on every page
 * load, so the forecast moves as payments are recorded.
 */

export type ForecastMonth = {
  key: string; // 2027-01
  label: string; // Jan 2027
  scheduled: number;
  trend: number;
  forecast: number;
  /** How many unpaid instalments fall in this month. */
  dueCount: number;
};

export type Forecast = {
  months: ForecastMonth[];
  total: number;
  /** Net revenue of the months the trend was fitted on, oldest first. */
  history: { key: string; label: string; revenue: number }[];
  confidence: "Low" | "Medium" | "High";
  overdue: number;
  overdueCount: number;
  /** Plain sentences, the "insight" under the numbers. */
  insights: string[];
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const keyOf = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, "0")}`;
const peso = (n: number) => "₱" + Math.round(n).toLocaleString("en-PH");

export function forecastRevenue(
  payments: Payment[],
  invoices: Invoice[],
  now: Date = new Date(),
  horizon = 3,
  lookback = 6,
): Forecast {
  // ── History: net revenue for each of the last `lookback` full months.
  const history: Forecast["history"] = [];
  for (let i = lookback; i >= 1; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    history.push({ key: keyOf(d.getFullYear(), d.getMonth()), label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, revenue: 0 });
  }
  const byKey = new Map(history.map((h) => [h.key, h]));
  for (const p of payments) {
    const d = new Date(p.created_at);
    const h = byKey.get(keyOf(d.getFullYear(), d.getMonth()));
    if (!h) continue;
    if (p.status === "verified") h.revenue += p.amount;
    else if (p.status === "refunded") h.revenue -= p.amount;
  }
  const ys = history.map((h) => Math.max(0, h.revenue));
  const n = ys.length;

  // Least-squares line through the history (x = 0 … n-1).
  const meanX = (n - 1) / 2;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  ys.forEach((y, x) => {
    num += (x - meanX) * (y - meanY);
    den += (x - meanX) ** 2;
  });
  const slope = den ? num / den : 0;
  // Weighted moving average: the latest month counts most.
  const wSum = (n * (n + 1)) / 2;
  const wma = ys.reduce((a, y, i) => a + y * (i + 1), 0) / wSum;

  // ── Scheduled: unpaid instalments by due month.
  const future = new Map<string, { amount: number; count: number }>();
  let overdue = 0;
  let overdueCount = 0;
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  for (const inv of invoices) {
    if (inv.status === "draft" || inv.status === "void" || inv.status === "paid") continue;
    const mine = payments.filter((p) => p.invoice_id === inv.id);
    for (const t of invoiceBalance(inv, mine).schedule) {
      if (t.balance <= 0) continue;
      const due = new Date(t.due_at);
      if (due.getTime() < startOfMonth || due.getTime() < now.getTime()) {
        overdue += t.balance;
        overdueCount++;
        continue;
      }
      const k = keyOf(due.getFullYear(), due.getMonth());
      const cur = future.get(k) ?? { amount: 0, count: 0 };
      cur.amount += t.balance;
      cur.count++;
      future.set(k, cur);
    }
  }

  const months: ForecastMonth[] = [];
  for (let i = 0; i < horizon; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const k = keyOf(d.getFullYear(), d.getMonth());
    const line = meanY + slope * (n - meanX + i);
    // Never more than a quarter above the best month on record.
    const cap = Math.max(...ys) * 1.25;
    const trend = Math.max(0, Math.round(Math.min((line + wma) / 2, cap)));
    const sched = (future.get(k)?.amount ?? 0) + (i === 0 ? overdue : 0);
    months.push({
      key: k,
      label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
      scheduled: Math.round(sched),
      trend,
      forecast: Math.max(Math.round(sched), trend),
      dueCount: (future.get(k)?.count ?? 0) + (i === 0 ? overdueCount : 0),
    });
  }
  const total = months.reduce((a, m) => a + m.forecast, 0);

  // ── Confidence: how much history there is, and how steady it is.
  const active = ys.filter((y) => y > 0).length;
  const sd = Math.sqrt(ys.reduce((a, y) => a + (y - meanY) ** 2, 0) / n);
  const cv = meanY ? sd / meanY : Infinity;
  const confidence: Forecast["confidence"] = active >= 5 && cv < 0.6 ? "High" : active >= 3 ? "Medium" : "Low";

  // ── Insights, in plain words.
  const insights: string[] = [];
  const recent = ys.slice(-3).reduce((a, b) => a + b, 0);
  const earlier = ys.slice(0, 3).reduce((a, b) => a + b, 0);
  if (earlier > 0) {
    const change = ((recent - earlier) / earlier) * 100;
    insights.push(
      Math.abs(change) < 5
        ? "Collections have been steady over the last six months."
        : change >= 100
          ? `Collections in the last three months are ${(recent / earlier).toFixed(1)} times the three months before, so the system expects growth to continue, more slowly.`
          : `Collections are ${change > 0 ? "up" : "down"} ${Math.abs(Math.round(change))}% in the last three months compared with the three before.`,
    );
  } else if (recent > 0) {
    insights.push("Collections only started in the last three months, so the trend is still forming.");
  } else {
    insights.push("No payments in the last six months, so the forecast rests on the instalments already due.");
  }
  // Coming due (not yet overdue), the month with the most.
  const coming = months
    .map((m) => ({ label: m.label, ...(future.get(m.key) ?? { amount: 0, count: 0 }) }))
    .sort((a, b) => b.amount - a.amount)[0];
  if (coming && coming.amount > 0) {
    insights.push(
      `${coming.count} instalment${coming.count === 1 ? "" : "s"} worth ${peso(coming.amount)} ${coming.count === 1 ? "falls" : "fall"} due in ${coming.label}.`,
    );
  } else {
    insights.push("No new instalments fall due in the next three months; encode the next invoices to firm up the forecast.");
  }
  if (overdue > 0) {
    insights.push(
      `${peso(overdue)} is already overdue across ${overdueCount} instalment${overdueCount === 1 ? "" : "s"}; following these up is the quickest way to reach the forecast.`,
    );
  }
  if (confidence === "Low") insights.push("Confidence is low because there are few months of payments to learn from.");

  return { months, total, history, confidence, overdue, overdueCount, insights };
}
