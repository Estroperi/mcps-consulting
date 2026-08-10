import { redirect } from "next/navigation";
import { getCurrentUser, canAccessAdmin, homeForRole } from "@/lib/auth";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminTopNav } from "@/components/admin/AdminTopNav";
import { StoreModeBanner } from "@/components/finance/StoreModeBanner";
import { LiveRefresh } from "@/components/ui/LiveRefresh";

export const dynamic = "force-dynamic";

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
    <div className="container-x py-10 md:py-14">
      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <AdminSidebar />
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
    </div>
  );
}
