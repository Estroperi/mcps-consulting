import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { ProfileSection } from "@/components/account/ProfileDetails";
import { GoogleCalendarCard } from "@/components/admin/GoogleCalendarCard";
import { gcalReady } from "@/lib/gcal/schedule";
import { CalendarConnections, connectionsAvailable } from "@/lib/gcal/connections";

export const metadata: Metadata = { title: "Manage profile" };
export const dynamic = "force-dynamic";

/**
 * The admin's Manage profile: change password, and nothing else — the
 * client's list of 7 October 2026 ("change password lang"). The layout
 * has already checked this is the admin.
 */
export default async function AdminManageProfilePage({
  searchParams,
}: {
  searchParams?: { gcal?: string };
}) {
  const user = await getCurrentUser();
  const ready = gcalReady() && connectionsAvailable();
  const connection = user && ready ? await CalendarConnections.get(user.id) : null;

  return (
    <div className="max-w-3xl">
      <header className="mb-8">
        <h1 className="mt-1 font-display text-display-md text-ink-900">Manage profile.</h1>
        {user ? <p className="mt-2 text-sm text-ink-400">Signed in as {user.email}.</p> : null}
      </header>
      <ProfileSection title="Change password">
        <ChangePasswordForm />
      </ProfileSection>
      <div className="mt-6">
        <ProfileSection title="Google Calendar">
          <GoogleCalendarCard
            ready={ready}
            connection={connection}
            gcal={searchParams?.gcal}
          />
        </ProfileSection>
      </div>
    </div>
  );
}
