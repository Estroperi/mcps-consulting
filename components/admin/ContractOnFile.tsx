import { cn, formatDate } from "@/lib/utils";
import type { LeadContractInfo, ProjectLeadDoc } from "@/lib/db/store";
import { docLabel } from "@/lib/db/store";
import { looksLikePaymentTerms } from "@/lib/leads/payment-terms";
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
  contract: info,
}: {
  leadId: string;
  docs: ProjectLeadDoc[];
  /** What the contract says, read or encoded when the project was opened. */
  contract?: LeadContractInfo | null;
}) {
  const contract = docs.find((d) => docLabel(d) === "contract");
  const rows = contractRows(info);

  return (
    <div className="space-y-3">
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

    {/* The contract's details (client, 10 October 2026). */}
    {rows.length ? (
      <dl className="grid gap-x-6 gap-y-2 rounded-2xl border border-cocoa-700/10 bg-bone-50 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3 md:p-5">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">{label}</dt>
            <dd className="mt-0.5 whitespace-pre-line text-ink-900">{value}</dd>
          </div>
        ))}
      </dl>
    ) : null}
    </div>
  );
}

function contractRows(c?: LeadContractInfo | null): Array<[string, string]> {
  if (!c) return [];
  const date = (iso?: string | null) =>
    iso
      ? new Date(`${iso.slice(0, 10)}T12:00:00+08:00`).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
          timeZone: "Asia/Manila",
        })
      : null;
  const rows: Array<[string, string | null | undefined]> = [
    ["Contact person", [c.contactPerson, c.contactPosition].filter(Boolean).join(", ") || null],
    ["Company address", c.companyAddress],
    ["Proposal date", date(c.proposalDate)],
    [
      "Investment",
      c.investmentAmount != null
        ? `₱${c.investmentAmount.toLocaleString("en-PH", { minimumFractionDigits: 2 })} (taxes not included)`
        : null,
    ],
    // A bare amount typed in by hand isn't terms, so it isn't shown.
    ["Terms of payment", looksLikePaymentTerms(c.paymentTerms) ? c.paymentTerms : null],
  ];
  return rows.filter((r): r is [string, string] => Boolean(r[1]));
}
