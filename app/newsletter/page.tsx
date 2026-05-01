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
            Field notes from <span className="italic font-light gradient-text">the work</span>.
          </>
        }
        description="Short essays, working models, and announcements — published every other Friday. Built from real engagements, not from a content calendar."
      />

      <section className="container-x py-12">
        <PostList />
      </section>

      <NewsletterCTA />
    </>
  );
}
