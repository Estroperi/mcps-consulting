import { Payments, Invoices, Audit } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import { summarize } from "@/lib/finance";
import { site } from "@/lib/site";

export const runtime = "nodejs";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/**
 * The sales report, as a statement rather than a ledger dump.
 *
 * /finance/export already gives the accountant every transaction row,
 * which is the right thing when you are reconciling. It is the wrong
 * thing when someone asks what the year did: they get four hundred rows
 * and have to rebuild the totals themselves in a spreadsheet, which is
 * both work and a second place for the arithmetic to disagree with the
 * console.
 *
 * So this emits the report in the shape it is read in — a header, the
 * year's totals, a row per month, then the transactions underneath for
 * anyone who wants to check the working. Same numbers as the screen,
 * derived by the same `summarize`, so the two cannot drift.
 */
export async function GET(req: Request) {
  let staff;
  try {
    staff = await requireFinance();
  } catch (err) {
    const unauthenticated = (err as Error).message === "UNAUTHENTICATED";
    return new Response(unauthenticated ? "Sign in required" : "Forbidden", {
      status: unauthenticated ? 401 : 403,
    });
  }

  const url = new URL(req.url);
  const year = Number(url.searchParams.get("year")) || new Date().getFullYear();
  const detail = url.searchParams.get("detail") !== "0";

  const [allPayments, allInvoices] = await Promise.all([
    Payments.listAll(),
    Invoices.listAll(),
  ]);

  const inYear = allPayments.filter(
    (p) => new Date(p.created_at).getFullYear() === year,
  );
  const invoicesInYear = allInvoices.filter(
    (i) => new Date(i.issued_at).getFullYear() === year,
  );

  const stats = summarize(inYear);
  const prior = summarize(
    allPayments.filter((p) => new Date(p.created_at).getFullYear() === year - 1),
  );

  const peso = (centavos: number) => (centavos / 100).toFixed(2);
  const rows: string[][] = [];
  const add = (...cells: Array<string | number>) =>
    rows.push(cells.map((c) => String(c)));

  add(site.legalName || site.name);
  add("Sales Report");
  add(`Period`, `1 January ${year} to 31 December ${year}`);
  add(`Prepared`, new Date().toLocaleString("en-PH", { dateStyle: "long", timeStyle: "short" }));
  add(`Prepared by`, staff.name ?? staff.email);
  add("");

  add("SUMMARY");
  add("Metric", "Value");
  add("Transactions", stats.count);
  add("Verified revenue", peso(stats.verifiedRevenue));
  add("Refunded", peso(stats.refundedTotal));
  add("Net revenue", peso(stats.netRevenue));
  add("Average ticket", peso(stats.averageTicket));
  add("Invoices issued", invoicesInYear.length);
  add(
    "Invoices paid",
    invoicesInYear.filter((i) => i.status === "paid").length,
  );
  if (prior.netRevenue > 0) {
    const yoy = ((stats.netRevenue - prior.netRevenue) / prior.netRevenue) * 100;
    add(`Net revenue ${year - 1}`, peso(prior.netRevenue));
    add("Year on year", `${yoy >= 0 ? "+" : ""}${yoy.toFixed(1)}%`);
  }
  add("");

  // Every month, including the empty ones. A gap in a statement should
  // read as "nothing happened", not as a month somebody forgot.
  add("MONTHLY BREAKDOWN");
  add("Month", "Transactions", "Verified", "Refunded", "Net");
  for (let m = 0; m < 12; m++) {
    const month = inYear.filter((p) => new Date(p.created_at).getMonth() === m);
    const s = summarize(month);
    add(
      `${MONTHS[m]} ${year}`,
      s.count,
      peso(s.verifiedRevenue),
      peso(s.refundedTotal),
      peso(s.netRevenue),
    );
  }
  add("");
  add(
    "TOTAL",
    stats.count,
    peso(stats.verifiedRevenue),
    peso(stats.refundedTotal),
    peso(stats.netRevenue),
  );
  add("");

  if (detail) {
    add("TRANSACTIONS");
    add("Date", "Reference", "Payer", "Description", "Method", "Status", "Amount");
    for (const p of [...inYear].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    )) {
      add(
        new Date(p.created_at).toISOString().slice(0, 10),
        p.reference ?? "",
        p.payer_name ?? "",
        p.description ?? "",
        p.method,
        p.status,
        peso(p.amount),
      );
    }
  }

  const csv = rows
    .map((r) =>
      r
        .map((cell) =>
          /[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell,
        )
        .join(","),
    )
    .join("\r\n");

  await Audit.log({
    actor_name: staff.name ?? staff.email,
    actor_email: staff.email,
    actor_role: staff.role,
    action: "ledger.exported",
    entity_kind: "ledger",
    summary: `Exported the ${year} sales report (${stats.count} transactions).`,
    meta: { year: String(year), detail: String(detail) },
  });

  return new Response(`﻿${csv}`, {
    headers: {
      // BOM above so Excel opens peso figures and any accented payer
      // name as UTF-8 rather than mojibake.
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="MCPS-sales-report-${year}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
