"use client";

import { IconArrowUpRight } from "@/components/icons/Icon";

/**
 * Prints the receipt. The page's `print:` utilities hide the console
 * chrome, so the browser's own "Save as PDF" is the export path — no
 * PDF library needed for a document this simple.
 */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700"
    >
      Print / Save as PDF
      <IconArrowUpRight className="h-3.5 w-3.5" />
    </button>
  );
}
