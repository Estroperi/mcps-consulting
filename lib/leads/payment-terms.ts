/**
 * Terms of payment are the contract's payment schedule, e.g. "60% upon
 * contract signing, 40% after the last session". A bare number such as
 * "500" isn't a schedule (Sya, December 2026: "Ano to?"), so the form and
 * the server only take text that says when or how much of the fee is paid.
 */
const SCHEDULE_WORDS =
  /%|\b(?:upon|after|before|within|signing|signed|completion|complete|full|fully|days?|weeks?|months?|monthly|installments?|downpayment|down payment|balance|advance|end|start|start of|session|delivery|net|due|percent|half)\b/i;

export function looksLikePaymentTerms(text: string | null | undefined): boolean {
  const t = (text ?? "").trim();
  if (t.length < 4) return false;
  // Only figures and money signs: an amount, not terms.
  if (/^[\s₱$.,\d-]*(?:php|pesos?)?[\s.,\d-]*$/i.test(t)) return false;
  return SCHEDULE_WORDS.test(t);
}
