import { redirect } from "next/navigation";
import { getCurrentUser, canAccessFinance, homeForRole } from "@/lib/auth";
import { Payments, ProjectLeads } from "@/lib/db/store";
import { FinanceSidebar, FinanceMobileNav } from "@/components/finance/FinanceNav";
import { StoreModeBanner } from "@/components/finance/StoreModeBanner";
import { LiveRefresh } from "@/components/ui/LiveRefresh";

export const dynamic = "force-dynamic";

/**
 * Finance console shell.
 *
 * Accountants land here instead of /admin — they own the money and
 * nothing else. Admins keep access so Coach Tina doesn't lose the
 * payment tooling she already had.
 */
export default async function FinanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/finance");
  if (!canAccessFinance(user)) redirect(homeForRole(user.role));

  // Counts drive the nav badges on every finance page.
  const [all, leads] = await Promise.all([
    Payments.listAll(),
    ProjectLeads.list(),
  ]);
  const counts = { transactions: all.length, leads: leads.length };

  return (
    // print:* strips the console chrome so printing a receipt yields the
    // receipt alone — see /finance/receipts/[id].
    <div className="container-x py-10 md:py-14 print:p-0">
      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] print:block">
        <div className="print:hidden">
          <FinanceSidebar
            counts={counts}
            user={{ name: user.name, email: user.email, role: user.role }}
            isAdmin={user.role === "admin"}
          />
        </div>
        <main className="min-w-0">
          {/* Money moves from two directions — the customer paying
              online and the accountant encoding cash — so a balance on
              screen goes stale without anyone touching this tab. */}
          <LiveRefresh />
          <div className="print:hidden">
            <FinanceMobileNav counts={counts} />
            <StoreModeBanner />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
