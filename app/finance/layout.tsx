import { redirect } from "next/navigation";
import { getCurrentUser, canAccessFinance, homeForRole } from "@/lib/auth";
import { Payments } from "@/lib/db/store";
import { FinanceSidebar, FinanceMobileNav } from "@/components/finance/FinanceNav";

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

  // The backlog count drives the nav badge on every finance page.
  const all = await Payments.listAll();
  const pendingCount = all.filter((p) => p.status === "pending").length;

  return (
    <div className="container-x py-10 md:py-14">
      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <FinanceSidebar
          pendingCount={pendingCount}
          user={{ name: user.name, email: user.email, role: user.role }}
          isAdmin={user.role === "admin"}
        />
        <main className="min-w-0">
          <FinanceMobileNav pendingCount={pendingCount} />
          {children}
        </main>
      </div>
    </div>
  );
}
