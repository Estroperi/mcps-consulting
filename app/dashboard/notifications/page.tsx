import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Notifications } from "@/lib/db/store";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import { IconChevronLeft } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/notifications");
  if (user.role === "admin" || user.role === "employee") redirect("/admin/notifications");

  const notifs = await Notifications.listForUser(user.id);

  return (
    <>
      <PageHero
        eyebrow="Notifications"
        title={
          <>
            Your <span className="accent-ital gradient-text">activity</span>.
          </>
        }
        description="Everything we've sent your way — confirmations, reminders, and updates from Coach Tina."
      >
        <Link
          href="/dashboard"
          className="btn-ghost inline-flex items-center gap-2"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to your dashboard
        </Link>
      </PageHero>

      <section className="container-x pb-24">
        {notifs.length === 0 ? (
          <Reveal>
            <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-12 text-center">
              <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
                you&rsquo;re all caught up
              </p>
              <p className="mt-2 text-sm text-ink-400">
                Nothing new from the team yet.
              </p>
            </div>
          </Reveal>
        ) : (
          <ul className="space-y-3">
            {notifs.map((n) => (
              <Reveal key={n.id}>
                <li className="rounded-2xl border border-cocoa-700/8 bg-bone-50 p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-maroon-800">
                    {n.kind.replace(/_/g, " ")}
                  </p>
                  <p className="mt-1.5 font-medium text-ink-900">{n.title}</p>
                  {n.body ? (
                    <p className="mt-1 text-sm text-ink-400">{n.body}</p>
                  ) : null}
                  <p className="mt-2 text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                    {new Date(n.created_at).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </li>
              </Reveal>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
