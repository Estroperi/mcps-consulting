import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NewsletterComments } from "@/lib/db/store";
import { findPost } from "@/lib/newsletter";
import { Reveal } from "@/components/ui/Reveal";
import { CommentBubble } from "@/components/admin/NewsletterBits";
import { IconChat, IconChevronLeft, IconClock } from "@/components/icons/Icon";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const post = await findPost(params.slug);
  return { title: post ? `Consultant · ${post.title}` : "Post not found" };
}

/**
 * A post, whole, as its readers see it — with every piece of feedback
 * under it. Clicking a post on the Newsletter feed lands here: the admin
 * can't open the public site any more, and the feed only has room for
 * the opening lines.
 */
export default async function AdminNewsletterPostPage({
  params,
}: {
  params: { slug: string };
}) {
  const post = await findPost(params.slug);
  if (!post) notFound();
  const thread = await NewsletterComments.listForPost(post.slug);

  return (
    <>
      <Reveal>
        <Link
          href="/admin/newsletter"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-maroon-800 transition hover:text-maroon-700"
        >
          <IconChevronLeft className="h-4 w-4" />
          Back to newsletter
        </Link>
      </Reveal>

      <article className="card mx-auto mt-6 max-w-3xl p-6 md:p-10">
        <span className="chip">{post.category}</span>
        <h1 className="mt-4 font-display text-display-md text-balance text-ink-900">{post.title}</h1>
        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-ink-400">
          <span className="font-medium text-ink-900">{post.author}</span>
          <span aria-hidden>·</span>
          <span>{formatDate(post.publishedAt)}</span>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1.5">
            <IconClock className="h-4 w-4" /> {post.readMinutes} min read
          </span>
        </div>

        <div className="mt-8 space-y-6">
          {post.body.length > 0 ? (
            post.body.map((para, i) => (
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
            ))
          ) : (
            <p className="text-justify hyphens-auto text-lg leading-relaxed text-ink-900">{post.excerpt}</p>
          )}
        </div>

        {post.tags.length > 0 ? (
          <ul className="mt-10 flex flex-wrap gap-2">
            {post.tags.map((t) => (
              <li key={t}>
                <span className="rounded-full bg-cream-100 px-3 py-1 text-xs text-ink-700">#{t}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </article>

      <section id="feedback" className="mx-auto mt-6 max-w-3xl scroll-mt-32">
        <div className="card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-cocoa-700/8 px-6 py-4">
            <IconChat className="h-4 w-4 text-maroon-800" />
            <h2 className="font-display text-xl text-ink-900">
              Feedback <span className="text-ink-400">· {thread.length}</span>
            </h2>
          </div>
          {thread.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-ink-400">
              No feedback on this post yet.
            </p>
          ) : (
            <div className="space-y-4 bg-bone-50/60 px-6 py-5">
              {thread.map((c) => (
                <CommentBubble key={c.id} c={c} />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
