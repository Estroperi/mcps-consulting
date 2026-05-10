import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/db/store";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminTopNav } from "@/components/admin/AdminTopNav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin" && user.role !== "employee") {
    redirect("/dashboard");
  }

  return (
    <div className="container-x py-10 md:py-14">
      {!isSupabaseConfigured() ? (
        <div className="mb-8 rounded-3xl border border-dashed border-maroon-700/30 bg-bone-50/60 p-5 text-sm text-ink-700 md:p-6">
          <p>
            <strong className="text-maroon-800">Demo mode.</strong> Auth, role
            checks, and persistent storage activate the moment Supabase env vars
            are set. For now you&rsquo;re browsing as a synthetic admin so the
            full console is reachable. All data persists locally to{" "}
            <code className="rounded bg-white px-1.5 py-0.5 text-xs">
              .data/store.json
            </code>
            .
          </p>
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <AdminSidebar />
        <main className="min-w-0">
          <AdminTopNav />
          {children}
        </main>
      </div>
    </div>
  );
}
