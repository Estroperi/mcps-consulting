import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Accounts } from "@/lib/db/store";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { ProfileDetails, ProfileSection } from "@/components/account/ProfileDetails";

export const metadata: Metadata = { title: "Manage profile" };
export const dynamic = "force-dynamic";

/**
 * The accountant's Manage profile: their name and email, and change
 * password — the client's list of 7 October 2026. No delete: staff
 * accounts are the admin's to deactivate.
 */
export default async function FinanceManageProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/finance/manage-profile");
  // An admin visiting the finance console keeps their own page.
  if (user.role === "admin" || user.role === "employee") redirect("/admin/manage-profile");

  const account = await Accounts.get(user.id).catch(() => null);

  return (
    <div className="max-w-3xl space-y-6">
      <header className="mb-2">
        <p className="font-script text-3xl text-maroon-700/80 -rotate-2">your account,</p>
        <h1 className="mt-1 font-display text-display-md text-ink-900">Manage profile.</h1>
      </header>
      <ProfileSection title="Your details" note="Ask the consultant if your name or email needs changing.">
        <ProfileDetails
          rows={[
            { label: "Name", value: account?.name || user.name || "—" },
            { label: "Email", value: user.email },
          ]}
        />
      </ProfileSection>
      <ProfileSection title="Change password">
        <ChangePasswordForm />
      </ProfileSection>
    </div>
  );
}
