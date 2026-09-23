import { redirect } from "next/navigation";
import { getCurrentUser, canAccessFinance, homeForRole } from "@/lib/auth";
import { ConsoleHeader, type ConsoleLink } from "@/components/admin/AdminHeader";
import { StoreModeBanner } from "@/components/finance/StoreModeBanner";
import { LiveRefresh } from "@/components/ui/LiveRefresh";

export const dynamic = "force-dynamic";

/**
 * Finance console shell.
 *
 * Built the way the admin console now is: the console is the
 * accountant's whole site (middleware.ts keeps the public pages out of
 * reach), its pages sit in the bar across the top rather than a sidebar,
 * and the profile menu only signs out. Three pages — the client's list —
 * with the activity log gone entirely. Admins keep access here so Coach
 * Tina doesn't lose the payment tooling she already had.
 */
const FINANCE_NAV: ConsoleLink[] = [
  { label: "Transactions", href: "/finance/transactions" },
  { label: "Project Documentation", href: "/finance/project-leads" },
  { label: "Reports", href: "/finance/reports" },
];

export default async function FinanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/finance");
  if (!canAccessFinance(user)) redirect(homeForRole(user.role));

  return (
    <>
      <ConsoleHeader
        user={{ name: user.name, email: user.email, role: user.role }}
        nav={FINANCE_NAV}
        home="/finance/transactions"
        label="MCPS finance console"
      />
      {/* print:* strips the console chrome so printing a receipt yields the
          receipt alone — see /finance/receipts/[id]. */}
      <div className="container-console pb-14 pt-28 md:pb-16 md:pt-32 print:p-0">
        <main className="min-w-0">
          {/* Money moves from two directions — the customer paying
              online and the accountant encoding cash — so a balance on
              screen goes stale without anyone touching this tab. */}
          <LiveRefresh />
          <div className="print:hidden">
            <StoreModeBanner />
          </div>
          {children}
        </main>
      </div>
    </>
  );
}
