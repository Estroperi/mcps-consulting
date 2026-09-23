import "server-only";
import { posts as seeded, getPost, type Post, type PostCategory, type PostWithBody } from "@/data/newsletter";
import { NewsletterPosts } from "@/lib/db/store";

/**
 * The newsletter as it stands: whatever has been posted from the admin
 * console, newest first, then the seeded field notes in data/newsletter.ts.
 * The public feed, a post's own page and the admin's Newsletter page all
 * read through here, so a post that's been published is on all three.
 */

export async function consolePosts(): Promise<PostWithBody[]> {
  let published: Awaited<ReturnType<typeof NewsletterPosts.listPublished>> = [];
  try {
    published = await NewsletterPosts.listPublished();
  } catch (err) {
    // The seeded feed should still render if the table can't be read.
    console.error("[newsletter] could not read published posts", err);
  }
  return published.map((p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    category: p.category as PostCategory,
    publishedAt: p.publishedAt,
    readMinutes: p.readMinutes,
    author: p.author,
    tags: p.tags,
    body: p.body,
  }));
}

export async function allPosts(): Promise<Post[]> {
  const fresh = await consolePosts();
  const taken = new Set(fresh.map((p) => p.slug));
  return [...fresh, ...seeded.filter((p) => !taken.has(p.slug))];
}

export async function findPost(slug: string): Promise<PostWithBody | undefined> {
  return getPost(slug) ?? (await consolePosts()).find((p) => p.slug === slug);
}

export const SEEDED_SLUGS = seeded.map((p) => p.slug);
