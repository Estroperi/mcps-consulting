import type { Payment } from "@/lib/db/store";
import { courses } from "@/data/courses";
import {
  peso,
  formatDateTime,
  formatDateShort,
  sourceMeta,
  txSource,
  isEncodedMethod,
  paymentMethodLabel,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import { site } from "@/lib/site";
import { IconCheck, IconLogomark } from "@/components/icons/Icon";

/**
 * The issued receipt, laid out as a document rather than a dashboard
 * panel — this is what gets printed or saved to PDF and handed to a
 * client. It lives inside the transaction record so there's one place
 * to open for a payment, not two.
 *
 * `print:` utilities elsewhere strip the console chrome; this block is
 * what survives.
 */
export function ReceiptDocument({
  payment,
  receiptNo,
}: {
  payment: Payment;
  receiptNo: string;
}) {
  const course = payment.course_id
    ? courses.find((c) => c.id === payment.course_id)
    : undefined;
  // Cash and bank transfers were witnessed by a person, not cleared by a
  // gateway — the receipt has to say which, since only one of the two
  // has a reference the customer can check against an app.
  const encoded = isEncodedMethod(payment.method);

  return (
    <article className="relative overflow-hidden rounded-3xl border border-cocoa-700/15 bg-bone-50 p-6 shadow-soft md:p-10 print:rounded-none print:border-0 print:shadow-none">
      {/* Paid watermark */}
      {/* Drawn as decoration (CSS content), so it isn't read out or
          counted as page text; the receipt already says it's paid. */}
      <span
        aria-hidden
        data-stamp="Paid"
        className="pointer-events-none absolute right-6 top-16 -rotate-12 rounded-2xl border-4 border-maroon-800 px-6 py-2 font-display text-3xl uppercase tracking-[0.1em] text-maroon-800 opacity-15 before:content-[attr(data-stamp)] md:text-4xl"
      />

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
              Quezon City, Metro Manila · {site.email}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-cocoa-600">
            Official Receipt
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-maroon-800">
            {receiptNo}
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
          <Line k="Method" v={paymentMethodLabel(payment)} />
          <Line
            k={payment.method === "cash" ? "OR number" : "Reference"}
            v={payment.reference}
            mono
          />
          <Line k="Currency" v={payment.currency} />
        </Block>
      </div>

      {/* Line items */}
      <div className="py-8">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-cocoa-700/15 text-left">
              <th className="pb-2 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                Description
              </th>
              <th className="pb-2 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
                Category
              </th>
              <th className="pb-2 text-right text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-ink-400">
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
                    {course.lessons} lessons · {course.duration} · {course.level}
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
                Total paid
              </td>
              <td className="pt-5 text-right">
                <span className="font-display text-2xl tabular-nums text-ink-900">
                  {peso(payment.amount)}
                </span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Footer */}
      <footer className="border-t border-cocoa-700/15 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-md">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-maroon-800">
              <IconCheck className="h-3.5 w-3.5" />
              This payment was received in full.
            </p>
            <p className="mt-2 text-[0.72rem] leading-relaxed text-ink-400">
              {encoded
                ? `Received as ${paymentMethodLabel(payment).toLowerCase()} and encoded by ${payment.reviewed_by ?? "MCPS Finance"}`
                : payment.reviewed_by === "Xendit"
                  ? `Paid online with ${paymentMethodLabel(payment)} and confirmed by Xendit`
                  : `Recorded automatically on submission of the ${paymentMethodLabel(payment)} reference above. Verified by ${payment.reviewed_by ?? "the system"}`}
              {payment.reviewed_at
                ? ` on ${formatDateTime(payment.reviewed_at)}`
                : ""}
              . This receipt is computer-generated and valid without a
              signature.
            </p>
          </div>
          <div className="text-right">
            <div className="mb-1 w-48 border-b border-cocoa-700/30" />
            <p className="text-[0.7rem] uppercase tracking-[0.1em] text-ink-400">
              Authorised signatory
            </p>
          </div>
        </div>
      </footer>
    </article>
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
      <p className="mb-2 text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-cocoa-600">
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
