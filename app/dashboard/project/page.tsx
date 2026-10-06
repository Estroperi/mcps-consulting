import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCustomerContext } from "@/lib/dashboard";
import { ProjectLeads } from "@/lib/db/store";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { MyProfileBar } from "@/components/account/MyProfileBar";
import { EngagementCard } from "@/components/dashboard/EngagementCard";
import { InvoicePayPanel } from "@/components/dashboard/InvoicePayPanel";
import {
  peso,
  summarizeBilling,
  paymentsByInvoice,
  formatDateShort,
  methodLabel,
} from "@/lib/finance";
import {
  IconArrowRight,
  IconArrowUpRight,
  IconLightning,
  IconCheck,
  IconClock,
} from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Project and Billing" };
export const dynamic = "force-dynamic";

/**
 * The engagement and the money for it, on one tab.
 *
 * The client asked for the two together. First the project
 * documentation: each session of the engagement, whether it happened,
 * and a way into what the team shared at it — the accountant's
 * read-only Session Tracker, from the customer's side. Then the billing.
 *
 * The customer's side of the money:
 * Engagements are billed against a signed contract, and the contract
 * usually says the fee is paid in tranches. This page is where that plan
 * is visible from the paying end: what was agreed, what's been paid,
 * what's left, and a way to settle the next one online. Everything paid
 * — here, in the Learning Hub, or in cash to the accountant — leaves a
 * receipt in the same list.
 */
export default async function ProjectAndBillingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/project");
  if (user.role === "admin" || user.role === "employee") redirect("/admin");
  if (user.role === "accountant") redirect("/finance");

  const [ctx, leads] = await Promise.all([
    getCustomerContext(user),
    ProjectLeads.listForCustomer(user.email),
  ]);
  const billing = summarizeBilling(ctx.invoices, ctx.payments);
  const ledger = paymentsByInvoice(ctx.payments);
  const receiptable = ctx.payments.filter((p) => p.status === "verified");

  const open = ctx.invoices.filter((i) => i.status !== "void");

  return (
    <>
      <PageHero
        eyebrow="My profile"
        title={
          <>
            Your project <span className="accent-ital gradient-text">and billing</span>.
          </>
        }
        description="Your engagement session by session, then the contract, payment plan and every receipt we've issued you. Pay a tranche online and the balance updates the moment it clears."
      >
        <Link href="/dashboard/appointments" className="btn-ghost">
          See appointments <IconArrowRight />
        </Link>
      </PageHero>

      <section className="container-x pb-24">
        <MyProfileBar
          user={user}
          pendingAppointments={ctx.pendingAppointments}
          openInvoices={ctx.openInvoices}
        />

        {/* Project documentation */}
        <Reveal>
          <h2 className="font-display text-display-md text-ink-900">
            Your <span className="accent-ital gradient-text">project documentation</span>.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-400">
            Each session of your engagement, whether it happened, and what
            your coach shared at it. Private to you and the team.
          </p>
        </Reveal>
        {leads.length === 0 ? (
          <Reveal>
            <p className="mt-6 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 text-sm text-ink-400">
              No engagement on record yet. Once one is contracted, its sessions
              appear here.
            </p>
          </Reveal>
        ) : (
          <div className="mt-6 space-y-4">
            {leads.map((lead) => (
              <Reveal key={lead.id}>
                <EngagementCard lead={lead} />
              </Reveal>
            ))}
          </div>
        )}

        {/* Billing */}
        <Reveal>
          <h2 className="mt-16 font-display text-display-md text-ink-900">
            Billing.
          </h2>
        </Reveal>
        <RevealStagger className="mt-6 grid gap-4 sm:grid-cols-3">
          <Figure
            Icon={IconLightning}
            label="Contract value"
            value={peso(billing.billed)}
            sub={`${billing.count} invoice${billing.count === 1 ? "" : "s"} issued`}
          />
          <Figure
            Icon={IconCheck}
            label="Paid to date"
            value={peso(billing.collected)}
            sub={
              billing.billed > 0
                ? `${Math.round((billing.collected / billing.billed) * 100)}% of the total`
                : "Nothing billed yet"
            }
          />
          <Figure
            Icon={IconClock}
            label="Outstanding"
            value={peso(billing.outstanding)}
            sub={
              billing.overdue > 0
                ? `${peso(billing.overdue)} past due`
                : billing.outstanding > 0
                  ? "Nothing overdue"
                  : "All settled"
            }
            warn={billing.overdue > 0}
          />
        </RevealStagger>

        {/* Invoices */}
        <Reveal>
          <h3 className="mt-12 font-display text-2xl text-ink-900">
            Invoices.
          </h3>
        </Reveal>
        {open.length === 0 ? (
          <Reveal>
            <div className="mt-6 rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
              <p className="font-script text-2xl -rotate-2 text-maroon-700/80">
                nothing billed to you
              </p>
              <p className="mx-auto mt-3 max-w-md text-sm text-ink-400">
                When an engagement is contracted, the invoice and its payment
                schedule appear here — including anything paid in cash, which
                the accountant records against your balance.
              </p>
            </div>
          </Reveal>
        ) : (
          <div className="mt-6 space-y-4">
            {open.map((invoice) => (
              <Reveal key={invoice.id}>
                <InvoicePayPanel
                  invoice={invoice}
                  payments={ledger.get(invoice.id) ?? []}
                />
              </Reveal>
            ))}
          </div>
        )}

        {/* Receipts */}
        <Reveal>
          <h3 className="mt-12 font-display text-2xl text-ink-900">
            Receipts.
          </h3>
          <p className="mt-2 max-w-2xl text-sm text-ink-400">
            Every payment we&rsquo;ve received from you — courses, sessions and
            engagement invoices alike. Each one opens as a printable official
            receipt.
          </p>
        </Reveal>
        {receiptable.length === 0 ? (
          <Reveal>
            <p className="mt-6 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 text-sm text-ink-400">
              No payments on record yet.
            </p>
          </Reveal>
        ) : (
          <Reveal>
            <ul className="mt-6 divide-y divide-cocoa-700/8 overflow-hidden rounded-3xl border border-cocoa-700/8 bg-bone-50">
              {receiptable.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/dashboard/receipts/${p.id}`}
                    className="group flex flex-wrap items-center gap-3 px-5 py-4 transition hover:bg-bone-100/60"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {p.description ?? "Payment"}
                      </p>
                      <p className="font-mono text-[0.68rem] text-ink-400">
                        {ctx.receiptNos.get(p.id)} · {methodLabel(p.method)} ·{" "}
                        {formatDateShort(p.created_at)}
                      </p>
                    </div>
                    <span className="font-display text-base tabular-nums text-ink-900">
                      {peso(p.amount)}
                    </span>
                    <IconArrowUpRight className="h-3.5 w-3.5 text-ink-400 transition group-hover:text-maroon-800" />
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        )}
      </section>
    </>
  );
}

function Figure({
  Icon,
  label,
  value,
  sub,
  warn,
}: {
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
  sub: string;
  warn?: boolean;
}) {
  return (
    <RevealItem>
      <article
        className={`card p-6 ${warn ? "border-gold-500/40 bg-gold-500/[0.05]" : ""}`}
      >
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-maroon-100 text-maroon-800 ring-1 ring-maroon-700/15">
          <Icon className="h-5 w-5" />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
          {label}
        </p>
        <p className="mt-1 font-display text-3xl tabular-nums text-ink-900">
          {value}
        </p>
        <p className="mt-1 text-xs text-ink-400">{sub}</p>
      </article>
    </RevealItem>
  );
}
