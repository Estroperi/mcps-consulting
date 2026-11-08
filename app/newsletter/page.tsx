import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { PostList } from "@/components/newsletter/PostList";
import { NewsletterCTA } from "@/components/home/NewsletterCTA";
import { allPosts } from "@/lib/newsletter";

export const metadata: Metadata = {
  title: "Newsletter",
  description:
    "Field notes, ideas, and announcements from MCPS Consulting and Coach Tina Sioson — published every other Friday.",
};

// A post published from the admin console is here the moment it is
// published.
export const dynamic = "force-dynamic";

export default async function NewsletterPage() {
  const list = await allPosts();
  return (
    <>
      {/* Just the page's name (client, 9 November 2026). */}
      <PageHero title="Newsletter" />

      <section className="container-x pb-10 pt-2">
        <PostList list={list} />
      </section>

      <NewsletterCTA />
    </>
  );
}
