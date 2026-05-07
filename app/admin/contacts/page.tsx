import type { Metadata } from "next";
import { ContactRequests } from "@/lib/db/store";
import { Reveal } from "@/components/ui/Reveal";
import { formatDate } from "@/lib/utils";
import { IconChat } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Admin · Inquiries" };
export const dynamic = "force-dynamic";

const REASON_LABEL: Record<string, string> = {
  consult: "Consulting",
  training: "Training",
  speaking: "Speaking",
  media: "Media",
  other: "Other",
};

export default async function AdminContactsPage() {
  const list = await ContactRequests.list();

  return (
    <>
      <Reveal>
        <header className="mb-8">
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
            who&rsquo;s reaching out,
          </p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Contact inquiries.
          </h1>
          <p className="mt-2 text-sm text-ink-400">
            {list.length} message{list.length === 1 ? "" : "s"} from the contact
            form. Reply via email — full thread management arrives in Wave 3.
          </p>
        </header>
      </Reveal>

      {list.length === 0 ? (
        <Reveal>
          <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
            <IconChat className="mx-auto h-6 w-6 text-maroon-700/50" />
            <p className="mt-3 font-script text-2xl text-maroon-700/80 -rotate-2">
              inbox zero
            </p>
            <p className="mt-2 text-sm text-ink-400">
              No contact form submissions yet.
            </p>
          </div>
        </Reveal>
      ) : (
        <div className="space-y-4">
          {list.map((c) => (
            <Reveal key={c.id}>
              <article className="card p-6">
                <header className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-ink-900">{c.name}</p>
                    <a
                      href={`mailto:${c.email}`}
                      className="text-xs text-maroon-800 underline-grow"
                    >
                      {c.email}
                    </a>
                  </div>
                  <div className="flex items-center gap-2 text-right">
                    <span className="rounded-full bg-bone-100 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-cocoa-700">
                      {REASON_LABEL[c.reason] ?? c.reason}
                    </span>
                    <span className="text-xs text-ink-400">
                      {formatDate(c.created_at)}
                    </span>
                  </div>
                </header>
                <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-ink-900">
                  {c.message}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      )}
    </>
  );
}
