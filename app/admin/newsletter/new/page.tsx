import type { Metadata } from "next";
import Link from "next/link";
import { allPosts } from "@/lib/newsletter";
import { Reveal } from "@/components/ui/Reveal";
import { NewsletterComposer } from "@/components/admin/NewsletterComposer";
import { IconChevronLeft, IconSparkle } from "@/components/icons/Icon";

export const metadata: Metadata = { title: "Consultant · New newsletter" };
export const dynamic = "force-dynamic";

/**
 * The composer on a page of its own — where "Write newsletter" in the
 * compose bar lands. The same form opens in place from the "What's
 * today's newsletter, Coach?" box on the Newsletter page.
 */
export default async function NewNewsletterPage() {
  const knownTags = [...new Set((await allPosts()).flatMap((p) => p.tags))];

  return (
    <>
      <Reveal>
        <Link
          href="/admin/newsletter"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.1em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to newsletter
        </Link>

        <div className="mt-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="mt-1 font-display text-display-md text-ink-900">
              New <span className="accent-ital gradient-text">newsletter</span>.
            </h1>
          </div>
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-maroon-50 px-3 py-1.5 text-[0.72rem] font-semibold uppercase tracking-[0.1em] text-maroon-800">
            <IconSparkle className="h-3 w-3" /> New post
          </span>
        </div>
      </Reveal>

      <Reveal>
        <div className="mt-8">
          <NewsletterComposer mode="page" knownTags={knownTags} />
        </div>
      </Reveal>
    </>
  );
}
