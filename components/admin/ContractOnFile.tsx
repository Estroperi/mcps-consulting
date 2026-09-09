import { cn, formatDate } from "@/lib/utils";
import type { ProjectLeadDoc } from "@/lib/db/store";
import { docLabel } from "@/lib/db/store";
import { IconCheck, IconClose, IconArrowRight } from "@/components/icons/Icon";

/**
 * The contract an engagement runs on, and a way to read it.
 *
 * One strip shared by both consoles, because both need exactly the same
 * thing from it: is there a signed contract, and can I open it. The
 * admin console previously showed the whole document library and a
 * checklist alongside it, which buried the one file everything else
 * hangs off among the decks and the pulse surveys — and now that files
 * are shared per session, that library was also listing things whose
 * home is the session write-up.
 *
 * Read-only on both sides. The contract is attached when the engagement
 * is opened, and swapping it afterwards would change what the sessions
 * and the invoices were agreed against.
 */
export function ContractOnFile({
  leadId,
  docs,
}: {
  leadId: string;
  docs: ProjectLeadDoc[];
}) {
  const contract = docs.find((d) => docLabel(d) === "contract");

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-4 rounded-2xl border p-4 md:p-5",
        contract
          ? "border-maroon-700/25 bg-maroon-50/50"
          : "border-gold-500/40 bg-gold-500/10",
      )}
    >
      {contract ? (
        <IconCheck className="h-5 w-5 shrink-0 text-maroon-800" />
      ) : (
        <IconClose className="h-5 w-5 shrink-0 text-cocoa-700" />
      )}

      <div className="min-w-0 flex-1">
        <p className="font-display text-base text-ink-900">
          {contract
            ? `Contract on file — ${contract.name}`
            : "No contract attached to this engagement yet."}
        </p>
        <p className="text-xs text-cocoa-700">
          {contract
            ? `${contract.size} · uploaded by ${contract.uploadedBy} on ${formatDate(contract.uploadedAt)}`
            : "An engagement is opened against a signed contract — attach one from the new project lead form."}
        </p>
      </div>

      {contract?.has_bytes ? (
        <a
          href={`/api/admin/project-leads/${leadId}/docs/${contract.id}`}
          download={contract.name}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2 text-xs font-medium text-cream-50 transition hover:bg-maroon-700"
        >
          Download contract
          <IconArrowRight className="h-3.5 w-3.5" />
        </a>
      ) : null}
    </div>
  );
}
