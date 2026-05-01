import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import { CourseGrid } from "@/components/learning/CourseGrid";
import { courseCategories } from "@/data/courses";
import {
  IconArrowRight,
  IconSparkle,
  IconBookOpen,
  IconLightning,
} from "@/components/icons/Icon";

export const metadata: Metadata = {
  title: "Learning Hub",
  description:
    "Free articles, paid masterclasses, and structured courses on leadership, coaching, and culture — by Coach Tina Sioson.",
};

const benefits = [
  {
    Icon: IconBookOpen,
    title: "Built for working leaders",
    body: "Every course is designed to be done in 1–6 hours total — between meetings, not in place of life.",
  },
  {
    Icon: IconSparkle,
    title: "AI-powered search",
    body: "Type what you're feeling, not what you're searching. Clairéa finds the lesson that fits.",
  },
  {
    Icon: IconLightning,
    title: "Free starts. Premium dives.",
    body: "Start with a free track. Upgrade when you're ready for the deeper, applied masterclasses.",
  },
];

export default function LearningHubPage() {
  return (
    <>
      <PageHero
        eyebrow="Learning Hub"
        title={
          <>
            Courses for the <span className="italic font-light gradient-text">people-first</span> leader.
          </>
        }
        description="Coach Tina's writing, talks, and trainings — organized into bite-sized lessons and full masterclasses. Free starts. Premium dives. Always practical."
      >
        <Link href="#catalog" className="btn-primary">
          Browse the catalog <IconArrowRight />
        </Link>
        <Link href="#why" className="btn-ghost">
          Why this hub
        </Link>
      </PageHero>

      {/* Benefits */}
      <section id="why" className="container-x">
        <Reveal>
          <div className="grid gap-4 md:grid-cols-3">
            {benefits.map(({ Icon, title, body }) => (
              <div key={title} className="card p-6">
                <Icon className="h-6 w-6 text-maroon-800" />
                <h3 className="mt-4 font-display text-lg text-ink-900">{title}</h3>
                <p className="mt-1 text-sm text-ink-400">{body}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Catalog */}
      <section id="catalog" className="container-x py-20 md:py-28">
        <Reveal>
          <h2 className="text-display-md text-balance text-ink-900">
            The catalog.
          </h2>
          <p className="mt-3 max-w-2xl text-ink-400">
            {courses_summary()}
          </p>
        </Reveal>

        <div className="mt-12">
          <CourseGrid />
        </div>
      </section>

      {/* Topics rail (decorative, mirrors what filters expose) */}
      <section className="container-x pb-24">
        <Reveal>
          <div className="rounded-3xl bg-ink-900 p-10 text-cream-50 md:p-14">
            <p className="text-xs font-semibold uppercase tracking-[0.32em] text-gold-400">
              Browse by topic
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {courseCategories.map((c) => (
                <Link
                  key={c}
                  href={`/learning-hub?category=${encodeURIComponent(c)}`}
                  className="rounded-full border border-cream-50/15 px-4 py-2 text-sm transition hover:bg-cream-50 hover:text-ink-900"
                >
                  {c}
                </Link>
              ))}
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

function courses_summary() {
  return "Eight courses today across leadership, coaching, communication, wellbeing, career, and culture. New lessons added monthly — subscribe to the newsletter to be notified.";
}
