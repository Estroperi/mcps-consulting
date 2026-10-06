import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { ProfileSection } from "@/components/account/ProfileDetails";

export const metadata: Metadata = { title: "Manage profile" };
export const dynamic = "force-dynamic";

/**
 * The admin's Manage profile: change password, and nothing else — the
 * client's list of 7 October 2026 ("change password lang"). The layout
 * has already checked this is the admin.
 */
export default async function AdminManageProfilePage() {
  const user = await getCurrentUser();

  return (
    <div className="max-w-3xl">
      <header className="mb-8">
        <p className="font-script text-3xl text-maroon-700/80 -rotate-2">your account,</p>
        <h1 className="mt-1 font-display text-display-md text-ink-900">Manage profile.</h1>
        {user ? <p className="mt-2 text-sm text-ink-400">Signed in as {user.email}.</p> : null}
      </header>
      <ProfileSection title="Change password">
        <ChangePasswordForm />
      </ProfileSection>
    </div>
  );
}
