import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Payments } from "@/lib/db/store";
import { courses } from "@/data/courses";
import { Reveal } from "@/components/ui/Reveal";
import { PrintButton } from "@/components/finance/PrintButton";
import {
  receiptNumbers,
  isReceiptable,
  peso,
  formatDateTime,
  formatDateShort,
  methodLabel,
  sourceMeta,
  txSource,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import {
  IconChevronLeft,
  IconCheck,
  IconLogomark,
  IconArrowRight,
} from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Receipt" };
export const dynamic = "force-dynamic";

/**
 * The issued receipt itself — laid out as a document rather than a
 * dashboard panel, because this is the thing that gets printed or saved
 * to PDF and handed to a client.
 *
 * `print:` utilities strip the console chrome so the printed page is
 * just the receipt.
 */
export default async function ReceiptPage({
  params,
}: {
  params: { id: string };
}) {
  const all = await Payments.listAll();
  const payment = all.find((p) => p.id === params.id);
  if (!payment || !isReceiptable(payment)) notFound();

  const number = receiptNumbers(all).get(payment.id) ?? "—";
  const course = payment.course_id
    ? courses.find((c) => c.id === payment.course_id)
    : undefined;
  const refunded = payment.status === "refunded";

  return (
    <>
      <Reveal>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/finance/receipts"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-ink-400 transition hover:text-maroon-800"
          >
            <IconChevronLeft className="h-3.5 w-3.5" />
            All receipts
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/finance/transactions/${payment.id}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/20 px-4 py-2 text-xs font-medium text-cocoa-700 transition hover:border-cocoa-900 hover:text-cocoa-900"
            >
              Transaction record
              <IconArrowRight className="h-3.5 w-3.5" />
            </Link>
            <PrintButton />
          </div>
        </div>
      </Reveal>

      {/* ─── The document ───────────────────────────────────────────── */}
      <Reveal>
        <article className="relative overflow-hidden rounded-3xl border border-cocoa-700/15 bg-bone-50 p-8 shadow-soft md:p-12 print:rounded-none print:border-0 print:shadow-none">
          {/* Status watermark */}
          <span
            className={cn(
              "pointer-events-none absolute right-6 top-16 -rotate-12 rounded-2xl border-4 px-6 py-2 font-display text-3xl uppercase tracking-[0.2em] opacity-15 md:text-4xl",
              refunded
                ? "border-cocoa-900 text-cocoa-900"
                : "border-maroon-800 text-maroon-800",
            )}
          >
            {refunded ? "Refunded" : "Paid"}
          </span>

          {/* Letterhead */}
          <header className="flex flex-wrap items-start justify-between gap-6 border-b border-cocoa-700/15 pb-8">
            <div className="flex items-center gap-3">
              <IconLogomark className="h-12 w-12" />
              <div>
                <p className="font-display text-xl font-semibold text-ink-900">
                  MCPS Consulting
                </p>
                <p className="text-xs text-ink-400">
                  HR &amp; Organisational Development
                </p>
                <p className="mt-1 text-xs text-ink-400">
                  Quezon City, Metro Manila · hello@mcpsconsulting.ph
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[0.6rem] font-semibold uppercase tracking-[0.24em] text-cocoa-600">
                Official Receipt
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-maroon-800">
                {number}
              </p>
              <p className="mt-1 text-xs text-ink-400">
                Issued {formatDateShort(payment.created_at)}
              </p>
            </div>
          </header>

          {/* Parties */}
          <div className="grid gap-8 border-b border-cocoa-700/10 py-8 sm:grid-cols-2">
            <Block label="Received from">
              <p className="font-display text-lg text-ink-900">
                {payment.payer_name ?? "Guest"}
              </p>
              {payment.payer_email ? (
                <p className="text-sm text-ink-400">{payment.payer_email}</p>
              ) : null}
              <p className="mt-1 text-xs text-ink-400">
                {payment.user_id
                  ? "Registered account"
                  : "Guest checkout — no linked account"}
              </p>
            </Block>

            <Block label="Payment details">
              <Line k="Date and time" v={formatDateTime(payment.created_at)} />
              <Line k="Method" v={methodLabel(payment.method)} />
              <Line k="Reference" v={payment.reference} mono />
              <Line k="Currency" v={payment.currency} />
            </Block>
          </div>

          {/* Line items */}
          <div className="py-8">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-cocoa-700/15 text-left">
                  <th className="pb-2 text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                    Description
                  </th>
                  <th className="pb-2 text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                    Category
                  </th>
                  <th className="pb-2 text-right text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-cocoa-700/8">
                  <td className="py-4">
                    <p className="font-medium text-ink-900">
                      {payment.description ?? "Payment"}
                    </p>
                    {course ? (
                      <p className="text-xs text-ink-400">
                        {course.lessons} lessons · {course.duration} ·{" "}
                        {course.level}
                      </p>
                    ) : null}
                  </td>
                  <td className="py-4 text-ink-400">
                    {sourceMeta[txSource(payment)].label}
                  </td>
                  <td className="py-4 text-right tabular-nums text-ink-900">
                    {peso(payment.amount)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} className="pt-5 text-right text-sm text-ink-400">
                    Total {refunded ? "originally paid" : "paid"}
                  </td>
                  <td className="pt-5 text-right">
                    <span className="font-display text-2xl tabular-nums text-ink-900">
                      {peso(payment.amount)}
                    </span>
                  </td>
                </tr>
                {refunded ? (
                  <>
                    <tr>
                      <td colSpan={2} className="pt-2 text-right text-sm text-ink-400">
                        Refunded {payment.reviewed_at ? formatDateShort(payment.reviewed_at) : ""}
                      </td>
                      <td className="pt-2 text-right tabular-nums text-cocoa-700">
                        −{peso(payment.amount)}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={2} className="pt-2 text-right text-sm font-medium text-ink-900">
                        Net retained
                      </td>
                      <td className="pt-2 text-right">
                        <span className="font-display text-xl tabular-nums text-ink-900">
                          {peso(0)}
                        </span>
                      </td>
                    </tr>
                  </>
                ) : null}
              </tfoot>
            </table>
          </div>

          {/* Refund reason, when there is one */}
          {refunded && payment.notes ? (
            <div className="mb-8 rounded-2xl border border-cocoa-700/15 bg-bone-100/60 p-4">
              <p className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-cocoa-700">
                Refund reason
              </p>
              <p className="mt-1 text-sm text-ink-900">{payment.notes}</p>
            </div>
          ) : null}

          {/* Footer */}
          <footer className="border-t border-cocoa-700/15 pt-6">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-md">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-maroon-800">
                  <IconCheck className="h-3.5 w-3.5" />
                  {refunded
                    ? "This payment was received and subsequently refunded in full."
                    : "This payment was received in full and verified at checkout."}
                </p>
                <p className="mt-2 text-[0.68rem] leading-relaxed text-ink-400">
                  Recorded automatically on submission of the{" "}
                  {methodLabel(payment.method)} reference above. Verified by{" "}
                  {payment.reviewed_by ?? "the system"}
                  {payment.reviewed_at
                    ? ` on ${formatDateTime(payment.reviewed_at)}`
                    : ""}
                  . This receipt is computer-generated and valid without a
                  signature.
                </p>
              </div>
              <div className="text-right">
                <div className="mb-1 w-48 border-b border-cocoa-700/30" />
                <p className="text-[0.6rem] uppercase tracking-[0.2em] text-ink-400">
                  Authorised signatory
                </p>
              </div>
            </div>
          </footer>
        </article>
      </Reveal>
    </>
  );
}

function Block({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-2 text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-cocoa-600">
        {label}
      </p>
      {children}
    </div>
  );
}

function Line({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-cocoa-700/6 py-1.5 last:border-0">
      <span className="text-xs text-ink-400">{k}</span>
      <span className={cn("text-sm text-ink-900", mono && "font-mono text-xs")}>
        {v}
      </span>
    </div>
  );
}
