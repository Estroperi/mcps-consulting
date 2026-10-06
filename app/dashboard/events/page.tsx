import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { EventRegistrations } from "@/lib/db/store";
import { formatEventDate, type Event } from "@/data/events";
import { allEvents } from "@/lib/events-live";
import { getCustomerContext } from "@/lib/dashboard";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import { MyProfileBar } from "@/components/account/MyProfileBar";
import { IconArrowRight, IconCheck } from "@/components/icons/Icon";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Events" };
export const dynamic = "force-dynamic";

type Registered = {
  event: Event;
  registration: { id: string; created_at: string };
};

/**
 * The webinars this customer holds a seat at. A section of the overview
 * until the client gave it a tab; split here into what is still to come
 * and what has already run, the way the appointments tab is.
 */
export default async function DashboardEventsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/events");
  if (user.role === "admin" || user.role === "employee") redirect("/admin");
  if (user.role === "accountant") redirect("/finance");

  const ctx = await getCustomerContext(user);

  // Seeded and posted events alike.
  const eventCatalog = await allEvents();
  const registered = (
    await Promise.all(
      eventCatalog.map(async (e) => {
        const list = await EventRegistrations.listForEvent(e.slug);
        const mine = list.find(
          (r) => r.email.toLowerCase() === user.email.toLowerCase(),
        );
        return mine ? { event: e, registration: mine } : null;
      }),
    )
  ).filter(Boolean) as Registered[];

  const now = Date.now();
  const byStart = (a: Registered, b: Registered) =>
    new Date(a.event.starts_at).getTime() - new Date(b.event.starts_at).getTime();
  const comingUp = registered
    .filter((r) => new Date(r.event.starts_at).getTime() > now)
    .sort(byStart);
  const past = registered
    .filter((r) => new Date(r.event.starts_at).getTime() <= now)
    .sort((a, b) => byStart(b, a));

  return (
    <>
      <PageHero
        eyebrow="My profile"
        title={
          <>
            Your <span className="accent-ital gradient-text">events</span>.
          </>
        }
        description="The webinars you've reserved a seat at. The join link goes to your email 24 hours before each one."
      >
        <Link href="/events" className="btn-ghost">
          Browse upcoming events <IconArrowRight />
        </Link>
      </PageHero>

      <section className="container-x pb-24">
        <MyProfileBar
          user={user}
          pendingAppointments={ctx.pendingAppointments}
          openInvoices={ctx.openInvoices}
        />

        {registered.length === 0 ? (
          <Reveal>
            <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
              <p className="font-script text-2xl text-maroon-700/80 -rotate-2">
                Not signed up for any events yet.
              </p>
              <Link href="/events" className="btn-ghost mt-5">
                Browse upcoming events
              </Link>
            </div>
          </Reveal>
        ) : (
          <>
            <Reveal>
              <h2 className="font-display text-display-md text-ink-900">
                Coming up.
              </h2>
            </Reveal>
            {comingUp.length === 0 ? (
              <Reveal>
                <p className="mt-4 rounded-3xl border border-cocoa-700/10 bg-bone-50 p-6 text-sm text-ink-400">
                  Nothing ahead.{" "}
                  <Link
                    href="/events"
                    className="font-medium text-maroon-800 underline-grow"
                  >
                    See what&rsquo;s on
                  </Link>
                  .
                </p>
              </Reveal>
            ) : (
              <EventGrid items={comingUp} />
            )}

            {past.length > 0 ? (
              <>
                <Reveal>
                  <h2 className="mt-16 font-display text-display-md text-ink-900">
                    Past.
                  </h2>
                </Reveal>
                <EventGrid items={past} ended />
              </>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}

function EventGrid({ items, ended }: { items: Registered[]; ended?: boolean }) {
  return (
    <div className="mt-6 grid gap-4 md:grid-cols-2">
      {items.map(({ event, registration }) => (
        <Reveal key={event.slug}>
          <Link href={`/events/${event.slug}`} className="group block">
            <article
              className={cn(
                "card card-hover flex items-start gap-4 p-5",
                ended && "opacity-80",
              )}
            >
              <div
                className={cn(
                  "h-14 w-14 shrink-0 rounded-2xl bg-gradient-to-br",
                  event.cover_gradient,
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                  {formatEventDate(event.starts_at)}
                </p>
                <p className="mt-1 line-clamp-1 font-display text-lg text-ink-900">
                  {event.title}
                </p>
                <p className="mt-0.5 text-xs text-ink-400">
                  Registered {formatDate(registration.created_at)} ·{" "}
                  {event.location}
                </p>
              </div>
              {ended ? (
                <span className="shrink-0 self-center rounded-full bg-bone-100 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.16em] text-cocoa-700">
                  Ended
                </span>
              ) : (
                <IconCheck className="h-5 w-5 shrink-0 self-center text-maroon-800" />
              )}
            </article>
          </Link>
        </Reveal>
      ))}
    </div>
  );
}
