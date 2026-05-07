import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { PostList } from "@/components/newsletter/PostList";
import { NewsletterCTA } from "@/components/home/NewsletterCTA";

export const metadata: Metadata = {
  title: "Newsletter",
  description:
    "Field notes, ideas, and announcements from MCPS Consulting and Coach Tina Sioson — published every other Friday.",
};

export default function NewsletterPage() {
  return (
    <>
      <PageHero
        eyebrow="Newsletter"
        title={
          <>
            Field notes from <span className="accent-ital gradient-text">the work</span>.
          </>
        }
        description="Quiet ideas on people, work, and leading well — written from real engagements, not from a content calendar. New pieces every other Friday."
      />

      <section className="container-x py-12">
        <PostList />
      </section>

      <NewsletterCTA />
    </>
  );
}
