import type { Metadata } from "next";
import Link from "next/link";
import { Payments } from "@/lib/db/store";
import { PaymentRow } from "@/components/admin/PaymentRow";
import { Reveal } from "@/components/ui/Reveal";
import { IconArrowRight } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Admin · Payments" };
export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const all = await Payments.listAll();

  const pending = all.filter((p) => p.status === "pending");
  const reviewed = all.filter((p) => p.status !== "pending");

  const counts = {
    pending: pending.length,
    verified: all.filter((p) => p.status === "verified").length,
    rejected: all.filter((p) => p.status === "rejected").length,
  };

  // Revenue only counts verified payments.
  const verifiedRevenue = all
    .filter((p) => p.status === "verified")
    .reduce((sum, p) => sum + p.amount, 0);
  const pendingRevenue = pending.reduce((sum, p) => sum + p.amount, 0);

  return (
    <>
      <Reveal>
        <header className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
              the ledger,
            </p>
            <h1 className="mt-1 font-display text-display-md text-ink-900">
              Payments.
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-400">
              GCash and Maya transactions submitted at checkout. Verify to
              unlock the customer&rsquo;s access, or reject a mismatched
              reference. Each decision notifies the customer automatically.
            </p>
          </div>
          <div className="flex flex-col items-end gap-3">
            <div className="flex flex-wrap gap-2 text-xs text-ink-400">
              <Tag value={counts.pending} label="to verify" tone="gold" />
              <Tag value={counts.verified} label="verified" tone="maroon" />
              <Tag value={counts.rejected} label="rejected" tone="dark" />
            </div>
            <Link
              href="/finance"
              className="inline-flex items-center gap-1.5 rounded-full bg-cocoa-900 px-4 py-2 text-xs font-medium text-cream-50 shadow-soft transition hover:-translate-y-0.5 hover:bg-cocoa-800"
            >
              Open the Finance console
              <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>
      </Reveal>

      <Reveal>
        <p className="mb-6 rounded-2xl border border-cocoa-700/10 bg-bone-100/60 p-4 text-xs text-ink-400">
          This page is the quick verify/reject queue. For reconciliation
          checks, filterable ledgers, monthly statements, and CSV exports,
          the accountant works in the{" "}
          <Link href="/finance" className="font-medium text-maroon-800 underline">
            Finance console
          </Link>
          .
        </p>
      </Reveal>

      <Reveal>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6">
            <p className="text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-ink-400">
              Verified revenue
            </p>
            <p className="mt-1 font-display text-3xl text-ink-900">
              ₱{verifiedRevenue.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-ink-400">
              From {counts.verified} confirmed payment
              {counts.verified === 1 ? "" : "s"}.
            </p>
          </div>
          <div className="rounded-3xl border border-gold-500/30 bg-gold-500/10 p-6">
            <p className="text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-cocoa-700">
              Awaiting verification
            </p>
            <p className="mt-1 font-display text-3xl text-ink-900">
              ₱{pendingRevenue.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-cocoa-700">
              {counts.pending} payment{counts.pending === 1 ? "" : "s"} need a
              decision.
            </p>
          </div>
        </div>
      </Reveal>

      <Reveal>
        <h2 className="mt-12 font-display text-xl text-ink-900">
          To verify · {pending.length}
        </h2>
        <div className="mt-4 space-y-3">
          {pending.length === 0 ? (
            <Empty text="Inbox zero — nothing to verify." />
          ) : (
            pending.map((p) => <PaymentRow key={p.id} payment={p} />)
          )}
        </div>
      </Reveal>

      {reviewed.length > 0 ? (
        <Reveal>
          <h2 className="mt-12 font-display text-xl text-ink-900">
            Reviewed · {reviewed.length}
          </h2>
          <div className="mt-4 space-y-3 opacity-95">
            {reviewed.slice(0, 30).map((p) => (
              <PaymentRow key={p.id} payment={p} />
            ))}
          </div>
        </Reveal>
      ) : null}
    </>
  );
}

function Tag({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: "gold" | "maroon" | "dark";
}) {
  const tones = {
    gold: "bg-gold-500/15 text-cocoa-900",
    maroon: "bg-maroon-50 text-maroon-800",
    dark: "bg-cocoa-900 text-cream-50",
  } as const;
  return (
    <span
      className={`rounded-full px-3 py-1 text-[0.65rem] font-bold uppercase tracking-[0.18em] ${tones[tone]}`}
    >
      {value} {label}
    </span>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
      <p className="font-script text-2xl text-maroon-700/80 -rotate-2">{text}</p>
    </div>
  );
}
