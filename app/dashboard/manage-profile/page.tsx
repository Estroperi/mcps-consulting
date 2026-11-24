import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import { NewsletterSetting } from "@/components/account/NewsletterSetting";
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
      <SectionHead title="Manage Profile" />
      {/* The password, then a slim strip for deleting the account — it
          took as much room as the password form (client, 11 October 2026). */}
      <div className="grid max-w-2xl gap-4">
        <section className="card p-5">
          <h3 className="font-display text-lg text-ink-900">Change password</h3>
          <div className="mt-3">
            <ChangePasswordForm />
          </div>
        </section>
        {/* The newsletter box hides once you're subscribed (client,
            25 November 2026), so this is where you leave or rejoin. */}
        <section className="card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h3 className="font-display text-lg text-ink-900">Newsletter</h3>
          <NewsletterSetting />
        </section>
        <section className="card flex flex-wrap items-center justify-between gap-3 border-maroon-700/15 px-5 py-4">
          <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-maroon-800">Delete account</h3>
          <DeleteAccount email={user.email} />
        </section>
      </div>
    </ProfileShell>
  );
}
