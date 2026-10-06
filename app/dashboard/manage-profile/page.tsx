import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Accounts } from "@/lib/db/store";
import { PageHero } from "@/components/layout/PageHero";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { DeleteAccount } from "@/components/account/DeleteAccount";
import { ProfileDetails, ProfileSection } from "@/components/account/ProfileDetails";
import { IconChevronLeft } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Manage profile" };
export const dynamic = "force-dynamic";

/**
 * A customer's Manage profile (the client's list of 7 October 2026): the
 * name and registered email, shown but not editable, and the only two
 * things that can be done here — change the password, delete the account.
 * The company is added on My profile itself.
 */
export default async function ManageProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/manage-profile");
  if (user.role === "admin" || user.role === "employee") redirect("/admin/manage-profile");
  if (user.role === "accountant") redirect("/finance/manage-profile");

  const account = await Accounts.get(user.id).catch(() => null);

  return (
    <>
      <PageHero
        eyebrow="My profile"
        title={
          <>
            Manage <span className="accent-ital gradient-text">profile</span>.
          </>
        }
        description="Your name and registered email, your password, and your account."
      >
        <Link href="/dashboard" className="btn-ghost">
          <IconChevronLeft className="h-4 w-4" /> Back to My profile
        </Link>
      </PageHero>

      <section className="container-x max-w-3xl space-y-6 pb-24">
        <ProfileSection title="Your details" note="Your name and email stay as you registered them.">
          <ProfileDetails
            rows={[
              { label: "Name", value: account?.name || user.name || "—" },
              { label: "Registered email", value: user.email },
            ]}
          />
        </ProfileSection>

        <ProfileSection title="Change password">
          <ChangePasswordForm />
        </ProfileSection>

        <ProfileSection title="Delete account" danger>
          <DeleteAccount email={user.email} />
        </ProfileSection>
      </section>
    </>
  );
}
