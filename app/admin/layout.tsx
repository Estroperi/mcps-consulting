import { redirect } from "next/navigation";
import { getCurrentUser, canAccessAdmin, homeForRole } from "@/lib/auth";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { AdminTopNav } from "@/components/admin/AdminTopNav";
import { StoreModeBanner } from "@/components/finance/StoreModeBanner";
import { LiveRefresh } from "@/components/ui/LiveRefresh";

export const dynamic = "force-dynamic";

/**
 * The admin console is the admin's whole site now: the navigation is in
 * the bar across the top (components/admin/AdminHeader.tsx), the public
 * pages are out of reach (middleware.ts), and the sidebar that used to
 * hold these links is gone.
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  // Send people straight to their own console — an accountant bounced to
  // /dashboard would only be redirected again to /finance.
  if (!canAccessAdmin(user)) redirect(homeForRole(user.role));

  return (
    <>
      <AdminHeader user={{ name: user.name, email: user.email, role: user.role }} />
      <div className="container-console pb-14 pt-28 md:pb-16 md:pt-32">
        <main className="min-w-0">
          {/* Two people run this console at once. Without this, one
              approves a booking and the other's screen keeps showing it
              as pending until they think to reload. */}
          <LiveRefresh />
          <AdminTopNav />
          <StoreModeBanner />
          {children}
        </main>
      </div>
    </>
  );
}
