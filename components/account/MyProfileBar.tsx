import Link from "next/link";
import { Accounts } from "@/lib/db/store";
import type { CurrentUser } from "@/lib/auth";
import { initialsOf } from "@/lib/accounts";
import { formatManila } from "@/lib/time/manila";
import { DashboardTabs } from "@/components/dashboard/DashboardTabs";
import { CompanyField } from "@/components/account/CompanyField";
import { IconLocation, IconMail, IconArrowRight } from "@/components/icons/Icon";

/**
 * The top of "My profile": who the customer is — name, email, country,
 * and the company they can add — then the tabs that track their progress
 * (appointments, the Learning Hub, events, the project and its billing).
 * The client's list of 7 October 2026 put all of it on one page; the
 * Learning Hub left the site's top navigation and lives here now.
 */
export async function MyProfileBar({
  user,
  pendingAppointments,
  openInvoices,
}: {
  user: CurrentUser;
  pendingAppointments?: number;
  openInvoices?: number;
}) {
  const account = await Accounts.get(user.id).catch(() => null);
  const name = account?.name || user.name || user.email.split("@")[0];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-5 shadow-soft sm:p-6">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden
            className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-brand font-display text-lg text-cream-50 shadow-soft"
          >
            {initialsOf(name)}
          </span>
          <div className="min-w-0">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">My profile</p>
            <h2 className="truncate font-display text-2xl text-ink-900">{name}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-400">
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <IconMail className="h-4 w-4 shrink-0" />
                <span className="truncate">{user.email}</span>
              </span>
              {account?.country ? (
                <span className="inline-flex items-center gap-1.5">
                  <IconLocation className="h-4 w-4" />
                  {account.country}
                </span>
              ) : null}
              <CompanyField initial={account?.organization ?? null} />
            </div>
            {account?.created_at && account.created_at > "2000" ? (
              <p className="mt-1.5 text-xs text-ink-400">
                Member since {formatManila(account.created_at, { month: "long", year: "numeric" })}
              </p>
            ) : null}
          </div>
        </div>
        <Link href="/dashboard/manage-profile" className="btn-ghost shrink-0">
          Manage profile <IconArrowRight />
        </Link>
      </div>

      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">Track your progress</p>
      <DashboardTabs pendingAppointments={pendingAppointments} openInvoices={openInvoices} />
    </>
  );
}
