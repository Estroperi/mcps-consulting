import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import { ProfileShell, SectionHead } from "@/components/account/ProfileShell";

export const metadata: Metadata = { title: "Manage profile" };
export const dynamic = "force-dynamic";

/**
 * A customer's Manage profile — a section of My profile since the client's
 * draft of 10 October 2026: change the password, delete the account (with
 * a confirmation pop-up). The name and registered email are in the band
 * above, as registered; the company is added there too.
 */
export default async function ManageProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/manage-profile");
  if (user.role === "admin" || user.role === "employee") redirect("/admin/manage-profile");
  if (user.role === "accountant") redirect("/finance/manage-profile");

  return (
    <ProfileShell user={user} active="manage">
      <SectionHead title="Manage Profile" note="Your password, and your account." />
      <div className="grid gap-5 md:grid-cols-2">
        <section className="card p-6">
          <h3 className="font-display text-xl text-ink-900">Change password</h3>
          <div className="mt-4">
            <ChangePasswordForm />
          </div>
        </section>
        <section className="card border-maroon-700/15 p-6">
          <h3 className="font-display text-xl text-maroon-800">Delete account</h3>
          <div className="mt-3">
            <DeleteAccount email={user.email} />
          </div>
        </section>
      </div>
    </ProfileShell>
  );
}
