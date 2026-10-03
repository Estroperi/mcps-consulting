import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import { CourseGrid } from "@/components/learning/CourseGrid";
import { fullCatalog } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/auth";
import { courseAccessFor } from "@/lib/learning/access";
import { IconArrowRight, IconLock } from "@/components/icons/Icon";

export const metadata: Metadata = {
  title: "Learning Hub",
  description:
    "Coach Tina Sioson's courses on leadership, coaching and culture, for the teams of companies MCPS Consulting works with.",
};

// Who is signed in decides what shows, so the page is read per request.
export const dynamic = "force-dynamic";

/**
 * The Learning Hub, for the teams of companies Coach Tina has an ongoing
 * project with (the client's review of 3 October 2026).
 *
 * It used to be a public catalog with prices, free and premium tiers, three
 * feature boxes and a "Browse the catalog" button; all of that is gone.
 * Signed out, the page says who it is for. Signed in, it shows the courses
 * connected to the person's company's project — see lib/learning/access.ts —
 * and nothing else.
 */
export default async function LearningHubPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <PageHero
        eyebrow="Learning Hub"
        title={
          <>
            Courses for the <span className="italic font-light gradient-text">people-first</span> leader.
          </>
        }
        description="The Learning Hub is for the teams of companies working with Coach Tina. If your company has a project with MCPS Consulting, log in with the email your company registered to see your courses."
      >
        <Link href="/login?next=/learning-hub" className="btn-primary">
          Log in <IconArrowRight />
        </Link>
      </PageHero>
    );
  }

  const access = await courseAccessFor(user.email);
  const catalog = (await fullCatalog()).filter((c) => access.courseIds.has(c.id));
  const companies = access.projects.map((p) => p.title);

  return (
    <>
      <PageHero
        eyebrow="Learning Hub"
        title={
          <>
            Courses for the <span className="italic font-light gradient-text">people-first</span> leader.
          </>
        }
        description={
          companies.length > 0
            ? `Coach Tina's courses, shared with you through ${companies.join(" and ")}. Lessons are bite-sized and always practical.`
            : "Coach Tina's courses, for the teams of companies working with MCPS Consulting."
        }
      />

      <section id="catalog" className="container-x pb-24 pt-4 md:pb-28">
        {catalog.length === 0 ? (
          <Reveal>
            <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
              <IconLock className="mx-auto h-6 w-6 text-maroon-700/60" />
              <p className="mt-3 font-display text-2xl text-ink-900">No courses yet.</p>
              <p className="mx-auto mt-2 max-w-xl text-sm text-ink-400">
                {companies.length > 0
                  ? "Your company's project has no courses connected yet. They appear here as soon as Coach Tina's team shares them."
                  : `The Learning Hub is for teams working with Coach Tina. If your company has a project with MCPS Consulting, ask your coordinator to add ${user.email} to its roster.`}
              </p>
            </div>
          </Reveal>
        ) : (
          <>
            <Reveal>
              <h2 className="text-display-md text-balance text-ink-900">Your courses.</h2>
            </Reveal>
            <div className="mt-8">
              <CourseGrid catalog={catalog} />
            </div>
          </>
        )}
      </section>
    </>
  );
}
