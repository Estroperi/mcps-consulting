import { Payments } from "@/lib/db/store";
import { requireFinance } from "@/lib/auth";
import { filterPayments, parseFilters, toCsv, filtersToQuery } from "@/lib/finance";

/**
 * CSV export of the transaction ledger.
 *
 * Honours exactly the same query params as /finance/transactions, so
 * "export" always means "export what I'm looking at" — the accountant
 * filters on screen, then downloads that slice for their books.
 */
export async function GET(req: Request) {
  try {
    await requireFinance();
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
  const rows = filterPayments(await Payments.listAll(), filters);
  const csv = toCsv(rows);

  // A BOM makes Excel open the ₱ sign and accented names correctly.
  const body = `﻿${csv}`;

  const stamp = new Date().toISOString().slice(0, 10);
  const suffix = filtersToQuery(filters) ? "-filtered" : "";
  const filename = `mcps-transactions${suffix}-${stamp}.csv`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
