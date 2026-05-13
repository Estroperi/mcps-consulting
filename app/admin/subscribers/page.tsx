import type { Metadata } from "next";
import { Subscribers } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { formatDate } from "@/lib/utils";
import { IconMail } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Admin · Subscribers" };
export const dynamic = "force-dynamic";

export default async function AdminSubscribersPage() {
  const list = await Subscribers.list();

  return (
    <>
      <Reveal>
        <header className="mb-8">
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
            site-wide audience,
          </p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Subscribers.
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-400">
            {list.length.toLocaleString()} active subscriber
            {list.length === 1 ? "" : "s"}. They&rsquo;re notified on
            <em> everything new</em> — newsletter posts, upcoming events,
            new courses. Anyone who books a session is auto-subscribed.
          </p>
        </header>
      </Reveal>

      {list.length === 0 ? (
        <Reveal>
          <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
            <IconMail className="mx-auto h-6 w-6 text-maroon-700/50" />
            <p className="mt-3 font-script text-2xl text-maroon-700/80 -rotate-2">
              no subscribers yet
            </p>
            <p className="mt-2 text-sm text-ink-400">
              Add the newsletter sign-up to a few key pages and watch this
              list fill up.
            </p>
          </div>
        </Reveal>
      ) : (
        <Reveal>
          <div className="overflow-hidden rounded-3xl border border-cocoa-700/8 bg-bone-50">
            <table className="w-full text-sm">
              <thead className="bg-bone-100 text-left text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="px-5 py-3 font-semibold">Source</th>
                  <th className="px-5 py-3 font-semibold">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cocoa-700/5">
                {list.map((s) => (
                  <tr key={s.id} className="hover:bg-bone-100/50">
                    <td className="px-5 py-3 font-medium text-ink-900">
                      {s.email}
                    </td>
                    <td className="px-5 py-3 text-ink-400">{s.source}</td>
                    <td className="px-5 py-3 text-ink-400">
                      {formatDate(s.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
      )}
    </>
  );
}
