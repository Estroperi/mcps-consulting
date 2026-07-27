import { redirect } from "next/navigation";

/**
 * The Finance console has no separate overview page — the ledger *is*
 * the landing surface, with its own running totals at the top. This
 * keeps `/finance` as a valid entry point without a dead dashboard in
 * between.
 */
export default function FinanceIndexPage() {
  redirect("/finance/transactions");
}
