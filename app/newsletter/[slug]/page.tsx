import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allPosts, findPost } from "@/lib/newsletter";
import { Reveal } from "@/components/ui/Reveal";
import { NewsletterCTA } from "@/components/home/NewsletterCTA";
import { CoachAvatar } from "@/components/ui/CoachAvatar";
import { NewsletterComments } from "@/components/newsletter/NewsletterComments";
import {
  IconChevronLeft,
  IconClock,
  IconArrowRight,
} from "@/components/icons/Icon";
import { formatDate } from "@/lib/utils";

interface RouteProps {
  params: { slug: string };
}

// Posts published from the console get a page the moment they are
// published, so pages are resolved per request.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const post = await findPost(params.slug);
  if (!post) return { title: "Article not found" };
  return {
    title: post.title,
    description: post.excerpt,
  };
}

export default async function PostPage({ params }: RouteProps) {
  const post = await findPost(params.slug);
  if (!post) notFound();

  const related = (await allPosts())
    .filter((p) => p.category === post.category && p.slug !== post.slug)
    .slice(0, 3);

  return (
    <>
      {/* ─── Article hero ──────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden grain-overlay pt-16 pb-10 md:pt-24">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-maroon-700/15 blur-3xl"
        />
        <div className="container-x">
          <Link
            href="/newsletter"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
          >
            <IconChevronLeft className="h-4 w-4" />
            All field notes
          </Link>

          <Reveal>
            <article className="mx-auto mt-8 max-w-3xl">
              <span className="chip">{post.category}</span>
              <h1 className="mt-4 font-display text-display-lg text-balance text-ink-900">
                {post.title}
              </h1>
              <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-ink-400">
                <span className="font-medium text-ink-900">{post.author}</span>
                <span aria-hidden>·</span>
                <span>{formatDate(post.publishedAt)}</span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1.5">
                  <IconClock className="h-4 w-4" /> {post.readMinutes} min read
                </span>
              </div>
            </article>
          </Reveal>
        </div>
      </section>

      {/* ─── Body ──────────────────────────────────────────────────── */}
      <article className="container-x">
        <div className="mx-auto max-w-3xl">
          {post.body.length > 0 ? (
            <div className="prose-style space-y-6">
              {post.body.map((para, i) => (
                <p
                  key={i}
                  className={
                    i === 0
                      ? "drop-cap text-justify hyphens-auto font-display text-2xl leading-relaxed text-cocoa-700"
                      : "text-justify hyphens-auto text-lg leading-relaxed text-ink-900"
                  }
                >
                  {para}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-ink-400">This article's body is being prepared.</p>
          )}

          <ul className="mt-12 flex flex-wrap gap-2">
            {post.tags.map((t) => (
              <li key={t}>
                <span className="rounded-full bg-cream-100 px-3 py-1 text-xs text-ink-700">
                  #{t}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-ink-900/8 bg-cream-100/40 p-6">
            <div className="flex items-center gap-4">
              <CoachAvatar size="sm" />
              <div>
                <p className="font-script text-3xl text-maroon-800 leading-none -rotate-1">
                  {post.author}
                </p>
                <p className="mt-1 text-xs uppercase tracking-[0.22em] text-ink-400">
                  Founder, MCPS Consulting
                </p>
              </div>
            </div>
            <Link
              href="/about"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-maroon-800"
            >
              <span className="underline-grow">More about her</span>
              <IconArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </article>

      {/* ─── Comments ──────────────────────────────────────────────── */}
      <NewsletterComments postSlug={post.slug} />

      {/* ─── Newsletter sign-up ────────────────────────────────────── */}
      <NewsletterCTA />

      {/* ─── Related ───────────────────────────────────────────────── */}
      {related.length > 0 ? (
        <section className="container-x pb-24">
          <h2 className="font-display text-display-md text-ink-900">More from this topic.</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {related.map((p) => (
              <Link
                key={p.slug}
                href={`/newsletter/${p.slug}`}
                className="group block h-full"
              >
                <article className="card card-hover flex h-full flex-col p-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                    {p.category}
                  </p>
                  <h3 className="mt-3 font-display text-xl text-ink-900">{p.title}</h3>
                  <p className="mt-3 line-clamp-3 text-sm text-ink-400">{p.excerpt}</p>
                  <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-medium text-maroon-800">
                    <span className="underline-grow">Read</span>
                    <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </article>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
