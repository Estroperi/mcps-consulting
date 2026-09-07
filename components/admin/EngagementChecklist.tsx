import { cn } from "@/lib/utils";
import type { RequirementReport } from "@/lib/clairea/requirements";
import { IconCheck } from "@/components/icons/Icon";

/**
 * The paperwork an engagement still owes.
 *
 * A server component with no interactivity on purpose — the checklist is
 * derived from the documents already on the lead, so there is nothing to
 * click and nothing to keep in sync. It re-derives on every render, which
 * means it can't drift from the file list sitting directly beneath it.
 */
export function EngagementChecklist({ report }: { report: RequirementReport }) {
  const contracted = report.stage === "contracted";

  return (
    <article className="card p-6 md:p-8">
      <div className="mb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-display text-xl text-ink-900">
            Document checklist
          </h2>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] ring-1",
              contracted
                ? "bg-maroon-800 text-cream-50 ring-maroon-800"
                : "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
            )}
          >
            {contracted ? "Contracted" : "Prospect"}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-ink-400">{report.headline}</p>
      </div>

      <ul className="space-y-2.5">
        {report.requirements.map((r) => (
          <li
            key={r.label}
            className={cn(
              "flex items-start gap-3 rounded-2xl border p-3.5 transition",
              r.satisfied
                ? "border-cocoa-700/12 bg-bone-50/50"
                : r.severity === "required"
                  ? "border-maroon-700/30 bg-maroon-50/60"
                  : "border-dashed border-cocoa-700/20",
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ring-1",
                r.satisfied
                  ? "bg-maroon-800 text-cream-50 ring-maroon-800"
                  : "bg-transparent text-transparent ring-cocoa-700/25",
              )}
              aria-hidden
            >
              <IconCheck className="h-3 w-3" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p
                  className={cn(
                    "text-sm font-medium",
                    r.satisfied ? "text-ink-400 line-through" : "text-ink-900",
                  )}
                >
                  {r.title}
                </p>

                {!r.satisfied && r.severity === "required" ? (
                  <span className="rounded-full bg-maroon-800 px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-[0.16em] text-cream-50">
                    Missing
                  </span>
                ) : null}

                {r.count > 1 ? (
                  <span className="text-[0.65rem] text-ink-400">
                    ×{r.count}
                  </span>
                ) : null}
              </div>

              <p className="mt-0.5 text-xs text-ink-400">{r.why}</p>
            </div>

            <span className="sr-only">
              {r.satisfied ? "Filed" : "Not yet filed"}
            </span>
          </li>
        ))}
      </ul>

      {/* Says where the list came from. It is a fixed rule set, not a
          judgement about this particular client, and a reader deciding
          whether to chase someone for a document deserves to know that. */}
      <p className="mt-4 text-xs italic text-ink-400">
        {contracted
          ? "Derived from the signed contract on file — an active engagement is expected to carry all of the above."
          : "Nothing is contracted yet, so only the proposal is genuinely due. Attach a signed contract to see the full set."}
      </p>
    </article>
  );
}
