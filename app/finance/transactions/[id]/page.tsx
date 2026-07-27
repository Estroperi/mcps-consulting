import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Payments, Bookings, Audit } from "@/lib/db/store";
import { courses } from "@/data/courses";
import { Reveal } from "@/components/ui/Reveal";
import { TransactionNote } from "@/components/finance/TransactionNote";
import { ReceiptDocument } from "@/components/finance/ReceiptDocument";
import { PrintButton } from "@/components/finance/PrintButton";
import {
  Panel,
  StatusChip,
  MethodChip,
  EmptyState,
} from "@/components/finance/FinanceUI";
import {
  peso,
  formatDateTime,
  statusMeta,
  sourceMeta,
  txSource,
  methodLabel,
  receiptNumbers,
  isReceiptable,
  auditMeta,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import {
  IconChevronLeft,
  IconCheck,
  IconClock,
  IconClose,
  IconArrowRight,
  IconMail,
} from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Finance · Transaction" };
export const dynamic = "force-dynamic";

export default async function TransactionDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const payment = await Payments.byId(params.id);
  if (!payment) notFound();

  const [all, allBookings, trail] = await Promise.all([
    Payments.listAll(),
    Bookings.listAll(),
    Audit.forEntity(params.id),
  ]);

  const receiptNo = receiptNumbers(all).get(payment.id);

  const course = payment.course_id
    ? courses.find((c) => c.id === payment.course_id)
    : undefined;
  const booking = payment.booking_id
    ? allBookings.find((b) => b.id === payment.booking_id)
    : undefined;

  // Other transactions from the same payer — the fastest way to spot a
  // duplicate submission or a repeat customer.
  const related = all.filter(
    (p) =>
      p.id !== payment.id &&
      ((payment.payer_email && p.payer_email === payment.payer_email) ||
        (payment.user_id && p.user_id === payment.user_id)),
  );

  // Same reference on another row is a hard duplicate — flag it loudly.
  const duplicates = all.filter(
    (p) => p.id !== payment.id && p.reference === payment.reference,
  );

  const source = txSource(payment);

  return (
    // Everything except the receipt is print:hidden, so hitting Print on
    // this page yields the receipt document alone.
    <>
      <div className="print:hidden">
      <Reveal>
        <Link
          href="/finance/transactions"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-ink-400 transition hover:text-maroon-800"
        >
          <IconChevronLeft className="h-3.5 w-3.5" />
          Back to ledger
        </Link>
      </Reveal>

      {/* ─── Headline ───────────────────────────────────────────────── */}
      <Reveal>
        <header className="rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 shadow-soft md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <MethodChip method={payment.method} />
                <StatusChip status={payment.status} size="md" />
                <span className="text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-ink-400">
                  {sourceMeta[source].label}
                </span>
              </div>
              <h1 className="mt-3 font-display text-display-sm text-ink-900">
                {payment.description ?? "Payment"}
              </h1>
              <p className="mt-1 font-mono text-sm text-ink-400">
                Ref {payment.reference}
                {receiptNo ? ` · Receipt ${receiptNo}` : ""}
              </p>
              <p className="mt-1 text-xs text-ink-400">
                {statusMeta[payment.status].blurb}
              </p>
              {isReceiptable(payment) ? (
                <a
                  href="#receipt"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-cocoa-700/20 px-4 py-1.5 text-xs font-medium text-cocoa-700 transition hover:border-cocoa-900 hover:text-cocoa-900"
                >
                  Jump to receipt
                  <IconArrowRight className="h-3.5 w-3.5 rotate-90" />
                </a>
              ) : null}
            </div>
            <div className="text-right">
              <p className="text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
                Amount
              </p>
              <p
                className={cn(
                  "font-display text-4xl tabular-nums",
                  payment.status === "refunded"
                    ? "text-ink-400 line-through"
                    : "text-ink-900",
                )}
              >
                {peso(payment.amount)}
              </p>
              <p className="text-xs text-ink-400">{payment.currency}</p>
            </div>
          </div>

          <div className="mt-6 border-t border-cocoa-700/10 pt-5">
            <TransactionNote payment={payment} />
          </div>
        </header>
      </Reveal>

      {/* Duplicate-reference warning */}
      {duplicates.length > 0 ? (
        <Reveal>
          <div className="mt-4 rounded-3xl border border-gold-500/40 bg-gold-500/10 p-5">
            <p className="font-display text-base text-ink-900">
              Reference {payment.reference} appears on {duplicates.length + 1}{" "}
              transactions.
            </p>
            <p className="mt-1 text-xs text-cocoa-700">
              Verify only one of them — the rest are duplicate submissions of the
              same receipt.
            </p>
            <ul className="mt-3 space-y-1.5">
              {duplicates.map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/finance/transactions/${d.id}`}
                    className="inline-flex items-center gap-2 text-xs text-maroon-800 hover:underline"
                  >
                    <StatusChip status={d.status} />
                    {peso(d.amount)} · {formatDateTime(d.created_at)}
                    <IconArrowRight className="h-3 w-3" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* ─── Payer ────────────────────────────────────────────────── */}
        <Reveal>
          <Panel eyebrow="Who paid" title="Payer details">
            <dl className="space-y-3 text-sm">
              <Row label="Name" value={payment.payer_name ?? "Guest (not signed in)"} />
              <Row
                label="Email"
                value={
                  payment.payer_email ? (
                    <a
                      href={`mailto:${payment.payer_email}`}
                      className="inline-flex items-center gap-1.5 text-maroon-800 hover:underline"
                    >
                      <IconMail className="h-3.5 w-3.5" />
                      {payment.payer_email}
                    </a>
                  ) : (
                    "—"
                  )
                }
              />
              <Row
                label="Account"
                value={
                  payment.user_id
                    ? `Registered · ${payment.user_id}`
                    : "Guest checkout — no linked account"
                }
              />
              <Row label="Paid via" value={methodLabel(payment.method)} />
            </dl>
          </Panel>
        </Reveal>

        {/* ─── What was bought ──────────────────────────────────────── */}
        <Reveal>
          <Panel eyebrow="What it bought" title="Line item">
            <dl className="space-y-3 text-sm">
              <Row label="Description" value={payment.description ?? "—"} />
              <Row label="Category" value={sourceMeta[source].label} />
              {course ? (
                <>
                  <Row label="Course" value={course.title} />
                  <Row label="List price" value={peso(course.price ?? 0)} />
                  <Row
                    label="Price match"
                    value={
                      (course.price ?? 0) === payment.amount ? (
                        <span className="inline-flex items-center gap-1 text-maroon-800">
                          <IconCheck className="h-3.5 w-3.5" />
                          Exact match
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-cocoa-900">
                          <IconClose className="h-3.5 w-3.5" />
                          Off by {peso(Math.abs((course.price ?? 0) - payment.amount))}
                        </span>
                      )
                    }
                  />
                  <Row
                    label="Catalog"
                    value={
                      <Link
                        href={`/learning-hub/${course.id}`}
                        className="inline-flex items-center gap-1 text-maroon-800 hover:underline"
                      >
                        View course
                        <IconArrowRight className="h-3 w-3" />
                      </Link>
                    }
                  />
                </>
              ) : null}
              {booking ? (
                <>
                  <Row label="Session" value={booking.type} />
                  <Row
                    label="Scheduled"
                    value={`${formatDateTime(booking.scheduled_at)} · ${booking.duration_minutes} min`}
                  />
                  <Row label="Booking status" value={booking.status} />
                </>
              ) : null}
              {!course && !booking ? (
                <Row
                  label="Linked record"
                  value="Not linked to a course or booking record"
                />
              ) : null}
            </dl>
          </Panel>
        </Reveal>
      </div>

      {/* ─── Audit trail ──────────────────────────────────────────────── */}
      <Reveal>
        <Panel
          className="mt-6"
          eyebrow="Audit trail"
          title="What happened, when"
          href="/finance/activity"
          hrefLabel="Full log"
        >
          <ol className="relative space-y-6 border-l border-cocoa-700/15 pl-6">
            {/* Read straight from the append-only log rather than
                re-derived from the payment row — this is the record of
                record, and it must not be able to disagree with itself. */}
            {trail.length === 0 ? (
              <TimelineItem
                tone="neutral"
                title="Payment submitted by the customer"
                when={formatDateTime(payment.created_at)}
                detail={`${payment.payer_name ?? "Guest"} entered ${methodLabel(payment.method)} reference ${payment.reference} for ${peso(payment.amount)}.`}
              />
            ) : (
              trail.map((e) => (
                <TimelineItem
                  key={e.id}
                  tone={e.action === "payment.recorded" ? "good" : "neutral"}
                  title={`${auditMeta[e.action].label} · ${e.actor_name}`}
                  when={formatDateTime(e.at)}
                  detail={
                    e.meta?.reason
                      ? `${e.summary} Reason: ${e.meta.reason}`
                      : e.summary
                  }
                />
              ))
            )}
            {payment.notes ? (
              <TimelineItem
                tone="neutral"
                title="Internal note (current)"
                when="On record"
                detail={payment.notes}
              />
            ) : null}
          </ol>
        </Panel>
      </Reveal>

      </div>

      {/* ─── The receipt ──────────────────────────────────────────────── */}
      {isReceiptable(payment) && receiptNo ? (
        <Reveal>
          <section id="receipt" className="mt-10 scroll-mt-24">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3 print:hidden">
              <div>
                <p className="text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-cocoa-600">
                  Issued document
                </p>
                <h2 className="font-display text-xl text-ink-900">
                  Receipt {receiptNo}
                </h2>
              </div>
              <PrintButton />
            </div>
            <ReceiptDocument payment={payment} receiptNo={receiptNo} />
          </section>
        </Reveal>
      ) : null}

      {/* ─── Payer history ────────────────────────────────────────────── */}
      <div className="print:hidden">
      <Reveal>
        <Panel
          className="mt-6"
          eyebrow="Same payer"
          title={`Other transactions from ${payment.payer_name ?? "this payer"}`}
        >
          {related.length === 0 ? (
            <EmptyState
              text="first transaction"
              sub="No other payments on record for this email address."
            />
          ) : (
            <ul className="divide-y divide-cocoa-700/8">
              {related.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/finance/transactions/${p.id}`}
                    className="group flex flex-wrap items-center gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {p.description ?? "Payment"}
                      </p>
                      <p className="font-mono text-[0.68rem] text-ink-400">
                        {p.reference} · {formatDateTime(p.created_at)}
                      </p>
                    </div>
                    <span className="font-display text-base text-ink-900 tabular-nums">
                      {peso(p.amount)}
                    </span>
                    <StatusChip status={p.status} />
                    <IconArrowRight className="h-3.5 w-3.5 text-ink-400 transition group-hover:translate-x-0.5 group-hover:text-maroon-800" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </Reveal>
      </div>
    </>
  );
}

function Row({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-cocoa-700/6 pb-2.5 last:border-0">
      <dt className="text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-ink-400">
        {label}
      </dt>
      <dd className="min-w-0 max-w-[60%] break-words text-right text-ink-900">
        {value}
      </dd>
    </div>
  );
}

function TimelineItem({
  title,
  when,
  detail,
  tone,
}: {
  title: string;
  when: string;
  detail: string;
  tone: "neutral" | "good" | "bad" | "pending";
}) {
  const dots = {
    neutral: "bg-cocoa-400",
    good: "bg-maroon-700",
    bad: "bg-cocoa-900",
    pending: "bg-gold-500",
  } as const;

  return (
    <li className="relative">
      <span
        className={cn(
          "absolute -left-[1.9rem] top-1 h-3 w-3 rounded-full ring-4 ring-bone-50",
          dots[tone],
        )}
      />
      <p className="font-display text-base text-ink-900">{title}</p>
      <p className="text-[0.62rem] uppercase tracking-[0.18em] text-ink-400">
        {when}
      </p>
      <p className="mt-1 text-sm text-ink-400">{detail}</p>
    </li>
  );
}
