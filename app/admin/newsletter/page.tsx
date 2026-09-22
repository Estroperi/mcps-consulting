import type { Metadata } from "next";
import Link from "next/link";
import { NewsletterComments, Subscribers, type NewsletterComment } from "@/lib/db/store";
import { allPosts } from "@/lib/newsletter";
import { Reveal } from "@/components/ui/Reveal";
import { IconChat, IconClock, IconMail, IconPlus, IconSparkle } from "@/components/icons/Icon";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin · Newsletter" };
export const dynamic = "force-dynamic";

/**
 * The newsletter as a feed, after Facebook's: write at the top, and
 * everything posted below it, newest first, each post with its feedback
 * underneath.
 *
 * The admin no longer has the public site to go and look at a post, so
 * this is where a post is seen once it's up — and where readers'
 * comments are read, which used to mean opening every post one by one.
 * Posting itself is unchanged (the composer at /admin/newsletter/new);
 * what changed is that it now publishes, and lands here.
 *
 * Subscribers moved in from their own page. They are the newsletter's
 * audience, so they sit with it.
 */

const FRESH_DAYS = 7;

function initials(s: string): string {
  return (
    s
      .split(/[\s.@_-]+/)
      .map((p) => p[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

function ago(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d`;
  return formatDate(iso);
}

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
          <div className="mt-4 flex flex-wrap gap-2">
            <Pill label="posts" value={posts.length} />
            <Pill label="comments" value={comments.length} />
            <Pill label="subscribers" value={subs.length} href="#subscribers" />
          </div>
        </header>
      </Reveal>

      <div className="mx-auto max-w-3xl">
        {/* Write — the "what's on your mind" box. */}
        <Reveal>
          <Link
            href="/admin/newsletter/new"
            className="card group flex items-center gap-3 p-4 transition hover:shadow-soft"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-brand font-display text-sm text-cream-50">
              TS
            </span>
            <span className="flex-1 rounded-full bg-bone-100 px-5 py-3 text-sm text-ink-400 transition group-hover:bg-bone-100/70">
              Write a new field note, Coach…
            </span>
            <span className="hidden items-center gap-1.5 rounded-full bg-maroon-800 px-4 py-2.5 text-sm font-medium text-cream-50 sm:inline-flex">
              <IconPlus className="h-4 w-4" /> Post
            </span>
          </Link>
        </Reveal>

        {/* The feed */}
        <div className="mt-6 space-y-5">
          {posts.map((p) => {
            const thread = bySlug.get(p.slug) ?? [];
            const fresh =
              Date.now() - new Date(p.publishedAt).getTime() < FRESH_DAYS * 24 * 60 * 60 * 1000;
            const shown = thread.slice(-3);
            const earlier = thread.slice(0, -3);
            return (
              <Reveal key={p.slug}>
                <article className="card overflow-hidden">
                  <div className="p-5 md:p-6">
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
                    <h2 className="mt-4 font-display text-2xl text-ink-900">{p.title}</h2>
                    <p className="mt-2 text-pretty text-sm text-ink-700">{p.excerpt}</p>
                  </div>

                  <div className="flex items-center justify-between border-y border-cocoa-700/8 px-5 py-2.5 text-xs text-ink-400 md:px-6">
                    <span className="inline-flex items-center gap-1.5">
                      <IconChat className="h-3.5 w-3.5" />
                      {thread.length === 0
                        ? "No comments yet"
                        : `${thread.length} comment${thread.length === 1 ? "" : "s"}`}
                    </span>
                  </div>

                  {thread.length > 0 ? (
                    <div className="space-y-3 bg-bone-50/60 px-5 py-4 md:px-6">
                      {earlier.length > 0 ? (
                        <details className="group">
                          <summary className="cursor-pointer list-none text-xs font-semibold text-maroon-800 hover:underline">
                            <span className="group-open:hidden">
                              View {earlier.length} earlier comment{earlier.length === 1 ? "" : "s"}
                            </span>
                            <span className="hidden group-open:inline">Hide earlier comments</span>
                          </summary>
                          <div className="mt-3 space-y-3">
                            {earlier.map((c) => (
                              <Comment key={c.id} c={c} />
                            ))}
                          </div>
                        </details>
                      ) : null}
                      {shown.map((c) => (
                        <Comment key={c.id} c={c} />
                      ))}
                    </div>
                  ) : null}
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>

      {/* Subscribers — moved here from their own page. */}
      <section id="subscribers" className="mt-14 scroll-mt-32">
        <Reveal>
          <h2 className="font-display text-2xl text-ink-900">
            Subscribers <span className="text-ink-400">· {subs.length}</span>
          </h2>
          <p className="mt-1 text-xs text-ink-400">
            Everyone on the list, newest first. Subscribing is one click from a
            signed-in account, so each one is a real account&rsquo;s address.
          </p>
        </Reveal>
        {subs.length === 0 ? (
          <div className="mt-5 rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
            <IconMail className="mx-auto h-6 w-6 text-maroon-700/50" />
            <p className="mt-3 text-sm text-ink-400">No subscribers yet.</p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-3xl border border-cocoa-700/8 bg-bone-50">
            <table className="w-full min-w-[34rem] text-sm">
              <thead className="bg-bone-100 text-left text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                <tr>
                  <th className="px-5 py-3 font-semibold">Name</th>
                  <th className="px-5 py-3 font-semibold">Email</th>
                  <th className="px-5 py-3 font-semibold">From</th>
                  <th className="px-5 py-3 font-semibold">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cocoa-700/5">
                {subs.map((s) => (
                  <tr key={s.id} className="hover:bg-bone-100/50">
                    <td className="px-5 py-3 font-medium text-ink-900">{s.name || "—"}</td>
                    <td className="px-5 py-3 text-ink-700">{s.email}</td>
                    <td className="px-5 py-3 text-ink-400">{s.source}</td>
                    <td className="px-5 py-3 text-ink-400">{formatDate(s.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function Comment({ c }: { c: NewsletterComment }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-bone-100 font-display text-[0.7rem] text-cocoa-700">
        {initials(c.author_name)}
      </span>
      <div className="min-w-0">
        <div className="rounded-2xl bg-white px-3.5 py-2 ring-1 ring-cocoa-700/8">
          <p className="text-xs font-semibold text-ink-900">{c.author_name}</p>
          <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink-700">{c.body}</p>
        </div>
        <p className="mt-1 pl-3.5 text-[0.65rem] text-ink-400">{ago(c.created_at)}</p>
      </div>
    </div>
  );
}

function Pill({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = (
    <>
      <b className="font-semibold text-ink-900">{value.toLocaleString()}</b> {label}
    </>
  );
  const cls = cn(
    "rounded-full border border-cocoa-700/10 bg-bone-50 px-3.5 py-1 text-xs text-ink-400",
    href && "transition hover:border-maroon-700/40",
  );
  return href ? (
    <a href={href} className={cls}>
      {body}
    </a>
  ) : (
    <span className={cls}>{body}</span>
  );
}
