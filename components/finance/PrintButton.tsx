"use client";

import { IconArrowUpRight } from "@/components/icons/Icon";

/**
 * Print, or save the document as a PDF.
 *
 * These are the same browser action — the print dialog's "Save as PDF"
 * destination is how a document leaves this system as a file. They're
 * shown as two buttons because people look for the word they have in
 * mind: someone who wants a copy to email doesn't scan for "Print".
 *
 * The page's `print:` utilities strip the console chrome, so what comes
 * out is the invoice or receipt alone. No PDF library for a document
 * this simple.
 */
export function PrintButton({
  label = "Print",
  showDownload = true,
}: {
  label?: string;
  /** Hide the second button where only one action makes sense. */
  showDownload?: boolean;
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-maroon-700"
      >
        {label}
        <IconArrowUpRight className="h-3.5 w-3.5" />
      </button>
      {showDownload ? (
        <button
          type="button"
          onClick={() => window.print()}
          title="Opens the print dialog — choose 'Save as PDF' as the destination"
          className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/25 px-4 py-2 text-xs font-medium text-cocoa-700 transition hover:border-maroon-700 hover:text-maroon-800"
        >
          Download PDF
        </button>
      ) : null}
    </div>
  );
}
