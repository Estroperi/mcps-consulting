import type { Metadata } from "next";
import Link from "next/link";
import { NewsletterComments, Subscribers, type NewsletterComment } from "@/lib/db/store";
import { allPosts } from "@/lib/newsletter";
import { Reveal } from "@/components/ui/Reveal";
import { CommentBubble, ago, initials } from "@/components/admin/NewsletterBits";
import { IconArrowRight, IconChat, IconClock, IconMail, IconPlus, IconSparkle } from "@/components/icons/Icon";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin · Newsletter" };
export const dynamic = "force-dynamic";

/**
 * The newsletter as a feed, after Facebook's: write at the top, then
 * everything posted, newest first, each with its feedback underneath.
 * A post opens to its full text (./[slug]) — the admin no longer has the
 * public site to read it on.
 *
 * Subscribers sit beside the feed in their own panel, which scrolls on
 * its own, so a long list doesn't push the posts off the page. Each is
 * a round avatar with their initials, the address, and when they joined
 * — nothing else, the client's call. The post/comment/subscriber counts
 * that used to sit under the heading went too: the panel said they
 * meant nothing.
 */

const FRESH_DAYS = 7;

export default async function AdminNewsletterPage() {
  const [posts, comments, subscribers] = await Promise.all([
    allPosts(),
    NewsletterComments.listAll(),
    Subscribers.list(),
  ]);

  const bySlug = new Map<string, NewsletterComment[]>();
  for (const c of comments) {
    const list = bySlug.get(c.post_slug) ?? [];
    list.push(c);
    bySlug.set(c.post_slug, list);
  }

  const subs = [...subscribers].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <>
      <Reveal>
        <header className="mb-8">
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">field notes,</p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">Newsletter.</h1>
        </header>
      </Reveal>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* ── Feed ─────────────────────────────────────────────────── */}
        <div className="min-w-0">
          <Reveal>
            <Link
              href="/admin/newsletter/new"
              className="card group flex items-center gap-3 p-4 transition hover:shadow-soft"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-brand font-display text-sm text-cream-50">
                TS
              </span>
              <span className="flex-1 rounded-full bg-bone-100 px-5 py-3 text-sm text-ink-400">
                Write a new field note, Coach…
              </span>
              <span className="hidden items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2.5 text-sm font-medium text-cream-50 sm:inline-flex">
                <IconPlus className="h-4 w-4" /> Post
              </span>
            </Link>
          </Reveal>

          <div className="mt-5 space-y-5">
            {posts.map((p) => {
              const thread = bySlug.get(p.slug) ?? [];
              const fresh =
                Date.now() - new Date(p.publishedAt).getTime() < FRESH_DAYS * 24 * 60 * 60 * 1000;
              const latest = thread.slice(-2);
              const href = `/admin/newsletter/${p.slug}`;
              return (
                <Reveal key={p.slug}>
                  <article className="card overflow-hidden">
                    <Link href={href} className="group block p-5 transition hover:bg-bone-100/40 md:p-6">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-maroon-100 font-display text-sm text-maroon-800">
                          {initials(p.author)}
                        </span>
                        <div className="min-w-0 flex-1 leading-tight">
                          <p className="text-sm font-semibold text-ink-900">{p.author}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-400">
                            {ago(p.publishedAt)} · {p.category}
                            <span aria-hidden>·</span>
                            <IconClock className="h-3 w-3" /> {p.readMinutes} min read
                          </p>
                        </div>
                        {fresh ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-gold-500 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-cocoa-900">
                            <IconSparkle className="h-2.5 w-2.5" /> Just posted
                          </span>
                        ) : null}
                      </div>
                      <h2 className="mt-4 font-display text-2xl text-ink-900 group-hover:text-maroon-800">
                        {p.title}
                      </h2>
                      <p className="mt-2 text-pretty text-sm text-ink-700">{p.excerpt}</p>
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-maroon-800">
                        Read the whole post
                        <IconArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>

                    <Link
                      href={`${href}#feedback`}
                      className="flex items-center justify-between border-y border-cocoa-700/8 px-5 py-2.5 text-xs text-ink-400 transition hover:text-maroon-800 md:px-6"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <IconChat className="h-3.5 w-3.5" />
                        {thread.length === 0
                          ? "No feedback yet"
                          : `${thread.length} comment${thread.length === 1 ? "" : "s"}`}
                      </span>
                      {thread.length > latest.length ? (
                        <span className="font-medium text-maroon-800">View all</span>
                      ) : null}
                    </Link>

                    {latest.length > 0 ? (
                      <div className="space-y-3 bg-bone-50/60 px-5 py-4 md:px-6">
                        {latest.map((c) => (
                          <CommentBubble key={c.id} c={c} />
                        ))}
                      </div>
                    ) : null}
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>

        {/* ── Subscribers ──────────────────────────────────────────── */}
        <aside id="subscribers" className="scroll-mt-32 lg:sticky lg:top-28">
          <div className="card overflow-hidden">
            <div className="flex items-baseline justify-between border-b border-cocoa-700/8 px-5 py-4">
              <h2 className="font-display text-xl text-ink-900">Subscribers</h2>
              <span className="font-display text-xl text-ink-400 tabular-nums">{subs.length}</span>
            </div>
            {subs.length === 0 ? (
              <div className="p-8 text-center">
                <IconMail className="mx-auto h-6 w-6 text-maroon-700/50" />
                <p className="mt-3 text-sm text-ink-400">No subscribers yet.</p>
              </div>
            ) : (
              // Its own scroll, so the page itself doesn't have to scroll
              // to get through the list.
              <ul className="max-h-[32rem] divide-y divide-cocoa-700/5 overflow-y-auto overscroll-contain lg:max-h-[calc(100vh-13rem)]">
                {subs.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-maroon-100 font-display text-xs text-maroon-800">
                      {initials(s.name || s.email)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-ink-900" title={s.email}>
                        {s.email}
                      </p>
                      <p className="text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                        Joined {formatDate(s.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
