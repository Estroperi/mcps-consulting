"use client";

/** The browser's print dialog — which also saves as PDF. */
export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary">
      Print or save as PDF
    </button>
  );
}
