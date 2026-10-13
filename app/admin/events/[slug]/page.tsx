import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { formatEventDate } from "@/data/events";
import { EventRegistrations } from "@/lib/db/store";
import { findEvent } from "@/lib/events-live";
import { DeleteEventButton } from "@/components/admin/DeleteEventButton";
import { Reveal } from "@/components/ui/Reveal";
import { MeetingLinkBlast } from "@/components/admin/MeetingLinkBlast";
import {
  IconChevronLeft,
  IconCalendar,
  IconUsers,
  IconSparkle,
} from "@/components/icons/Icon";
import { cn, formatDate } from "@/lib/utils";

// Events posted from the console live in the database, so the page is
// found per request — there is no fixed list of slugs to build ahead.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const event = await findEvent(params.slug);
  return { title: event ? `Consultant · ${event.title}` : "Event not found" };
}

export default async function AdminEventDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const event = await findEvent(params.slug);
  if (!event) notFound();

  const registrations = await EventRegistrations.listForEvent(event.slug);
  const totalLive = registrations.length;
  // Admin view uses the live count so the headline matches the
  // registrants table below it. event.registered is the public-facing
  // social-proof seed and lives on /events/<slug>, not here.
  const total = totalLive;
  const pct =
    event.capacity != null
      ? Math.min(100, Math.round((total / event.capacity) * 100))
      : null;

  return (
    <>
      <Reveal>
        <Link
          href="/admin/events"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          All events
        </Link>

        <header className="mt-6 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
              <IconCalendar className="mr-1 inline-block h-3 w-3" />
              {formatEventDate(event.starts_at)}
            </p>
            <h1 className="mt-2 font-display text-display-md text-ink-900">
              {event.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-ink-400">{event.tagline}</p>
          </div>
          {/* Only events posted from the console, and only while nobody
              holds a seat — see DELETE /api/admin/events/[slug]. */}
          {event.console ? (
            <DeleteEventButton slug={event.slug} title={event.title} registered={registrations.length} />
          ) : null}
        </header>
      </Reveal>

      {/* Pubmat preview — what registrants see */}
      {event.cover_image ? (
        <Reveal>
          <article className="mt-8 overflow-hidden rounded-3xl border border-cocoa-700/10 bg-bone-50 shadow-soft">
            <div className="relative aspect-[16/9] w-full bg-cocoa-900">
              <Image
                src={event.cover_image}
                alt={`${event.title} pubmat`}
                fill
                sizes="(min-width: 1024px) 720px, 100vw"
                className="object-cover"
                priority
                // A posted pubmat is already shrunk and served by our own route.
                unoptimized={event.cover_image.startsWith("/api/")}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              {/* The admin console no longer opens the public site, so the
                  poster is shown here rather than linked to. */}
              <p className="inline-flex items-center gap-2 text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
                <IconSparkle className="h-3 w-3" />
                Pubmat · what registrants see
              </p>
            </div>
          </article>
        </Reveal>
      ) : (
        <Reveal>
          <div className="mt-8 rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-8 text-center">
            <IconSparkle className="mx-auto h-5 w-5 text-maroon-700/60" />
            <p className="mt-2 font-script text-2xl text-maroon-700/80 -rotate-2">
              no pubmat yet
            </p>
            <p className="mt-2 text-sm text-ink-400">
              Add an image when composing the event so registrants see the poster.
            </p>
          </div>
        </Reveal>
      )}

      {/* Stats row */}
      <Reveal>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Stat
            label="Total registered"
            value={total.toLocaleString()}
            sub="Matches the registrant list"
          />
          <Stat
            label="Public-facing count"
            value={(event.registered + totalLive).toLocaleString()}
            sub={`seed ${event.registered.toLocaleString()} + live ${totalLive.toLocaleString()}`}
          />
          <Stat
            label="Capacity"
            value={
              event.capacity != null
                ? `${pct}% full`
                : "Unlimited"
            }
            sub={
              event.capacity != null
                ? `${total} / ${event.capacity}`
                : "No cap"
            }
          />
        </div>
      </Reveal>

      {/* Capacity bar */}
      {pct != null ? (
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-bone-100">
          <div
            style={{ width: `${pct}%` }}
            className={cn(
              "h-full transition-all",
              pct >= 80
                ? "bg-maroon-700"
                : pct >= 50
                ? "bg-gold-500"
                : "bg-maroon-400",
            )}
          />
        </div>
      ) : null}

      {/* Registrants table */}
      <Reveal>
        <h2 className="mt-12 font-display text-xl text-ink-900">
          Registrants <span className="text-ink-400">· {totalLive}</span>
        </h2>
        <p className="mt-1 text-xs text-ink-400">
          Persisted to your store. Export-to-CSV is queued in the roadmap.
        </p>

        {totalLive === 0 ? (
          <div className="mt-6 rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
            <IconUsers className="mx-auto h-6 w-6 text-maroon-700/50" />
            <p className="mt-3 font-script text-2xl text-maroon-700/80 -rotate-2">
              no live registrations yet
            </p>
            <p className="mt-2 text-sm text-ink-400">
              Display count {event.registered.toLocaleString()} comes from the seed catalog.
              Public sign-ups will land here.
            </p>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-3xl border border-cocoa-700/8 bg-bone-50">
            <table className="w-full text-sm">
              <thead className="bg-bone-100 text-left text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Name</th>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="px-5 py-3 font-semibold">Organization</th>
                  <th className="px-5 py-3 font-semibold">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cocoa-700/5">
                {registrations.map((r) => (
                  <tr key={r.id} className="hover:bg-bone-100/50">
                    <td className="px-5 py-3 font-medium text-ink-900">
                      {r.name}
                    </td>
                    <td className="px-5 py-3 text-ink-700">{r.email}</td>
                    <td className="px-5 py-3 text-ink-400">
                      {r.organization ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-ink-400">
                      {formatDate(r.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>

      <Reveal>
        <MeetingLinkBlast
          eventTitle={event.title}
          when={
            new Date(event.starts_at).toLocaleString("en-US", {
              timeZone: "Asia/Manila",
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
              hour: "numeric",
              minute: "2-digit",
            }) + " (PHT)"
          }
          registrantEmails={Array.from(
            new Set(registrations.map((r) => r.email)),
          )}
        />
      </Reveal>
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink-400">
        {label}
      </p>
      <p className="mt-2 font-display text-3xl text-ink-900">{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-ink-400">{sub}</p> : null}
    </div>
  );
}
