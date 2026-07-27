import { Payments, Audit } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import {
  filterPayments,
  parseFilters,
  toCsv,
  filtersToQuery,
  receiptNumbers,
} from "@/lib/finance";

/**
 * CSV export of the transaction ledger.
 *
 * Honours exactly the same query params as /finance/transactions, so
 * "export" always means "export what I'm looking at" — the accountant
 * filters on screen, then downloads that slice for their books.
 */
export async function GET(req: Request) {
  let staff;
  try {
    staff = await requireFinance();
  } catch (err) {
    const unauthenticated = (err as Error).message === "UNAUTHENTICATED";
    return new Response(
      unauthenticated ? "Sign in required" : "Forbidden",
      { status: unauthenticated ? 401 : 403 },
    );
  }

  const url = new URL(req.url);
  const params: Record<string, string> = {};
  url.searchParams.forEach((v, k) => {
    params[k] = v;
  });

  const filters = parseFilters(params);
  const all = await Payments.listAll();
  const rows = filterPayments(all, filters);
  // Numbered over the whole ledger so a filtered export still carries
  // the same receipt numbers the customer was issued.
  const csv = toCsv(rows, receiptNumbers(all));

  // A BOM makes Excel open the ₱ sign and accented names correctly.
  const body = `﻿${csv}`;

  const stamp = new Date().toISOString().slice(0, 10);
  const query = filtersToQuery(filters);
  const suffix = query ? "-filtered" : "";
  const filename = `mcps-transactions${suffix}-${stamp}.csv`;

  // Exporting the books is exactly the kind of thing an audit needs to
  // show later, so it gets logged like any other finance action.
  await Audit.log({
    actor_name: staff.name ?? staff.email,
    actor_email: staff.email,
    actor_role: staff.role,
    action: "ledger.exported",
    entity_kind: "ledger",
    summary: `Exported ${rows.length} transaction${rows.length === 1 ? "" : "s"} to CSV.`,
    meta: { filters: query || "none", filename },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
