import { cn } from "@/lib/utils";

/**
 * "ASK TINA SIOSON" personal-brand wordmark — stylized to match the
 * teal/dark sans treatment from the brief. Used as a sub-byline on the
 * events page and anywhere the personal brand is appropriate.
 */
export function AskTinaWordmark({ className }: { className?: string }) {
  return (
    <div
      className={cn("inline-flex items-end gap-2 leading-none", className)}
      aria-label="Ask Tina Sioson"
    >
      <span className="font-display text-[0.62rem] font-semibold uppercase tracking-[0.32em] text-ink-700/80">
        Ask
      </span>
      <span className="font-display text-2xl font-bold uppercase tracking-tight text-ink-900 md:text-3xl">
        Tina Sioson
      </span>
    </div>
  );
}
