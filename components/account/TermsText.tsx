import {
  TERMS_CLOSING,
  TERMS_INTRO,
  TERMS_SECTIONS,
  TERMS_UPDATED,
} from "@/lib/terms";
import { cn } from "@/lib/utils";

/**
 * The Terms and Conditions text — the same on the log-in screen
 * (TermsGate) and on /terms, so the two can never drift apart.
 */
export function TermsText({ size = "sm" }: { size?: "sm" | "base" }) {
  const text = size === "sm" ? "text-sm" : "text-base";
  return (
    <div className={cn("space-y-5 leading-relaxed text-ink-700", text)}>
      <p>{TERMS_INTRO}</p>
      {TERMS_SECTIONS.map((sec, n) => (
        <section key={sec.heading}>
          <h3 className={cn("flex items-baseline gap-2 font-display text-ink-900", size === "sm" ? "text-lg" : "text-2xl")}>
            <span className="text-sm tabular-nums text-maroon-800">{n + 1}.</span>
            {sec.heading}
          </h3>
          {sec.body?.map((para, i) => (
            <p key={i} className="mt-1.5">
              {para}
            </p>
          ))}
          {sec.list ? (
            <ul className="mt-2 space-y-1.5">
              {sec.list.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span aria-hidden className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-maroon-700" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {sec.after?.map((para, i) => (
            <p key={i} className="mt-1.5">
              {para}
            </p>
          ))}
        </section>
      ))}
      <p className="font-medium text-ink-900">{TERMS_CLOSING}</p>
      <p className="text-xs uppercase tracking-[0.18em] text-ink-700">Last updated {TERMS_UPDATED}</p>
    </div>
  );
}
