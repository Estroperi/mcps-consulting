import type { Metadata } from "next";
import Link from "next/link";
import { courses, isSeededCourse } from "@/data/courses";
import { Courses, ProjectAccess } from "@/lib/db/store";
import { CourseAuthoring } from "@/components/admin/CourseAuthoring";
import { Reveal } from "@/components/ui/Reveal";
import { IconUsers } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";
import { isNewlyPublished } from "@/lib/courses";
import { NewSticker } from "@/components/learning/NewSticker";

export const metadata: Metadata = { title: "Consultant · Courses" };
export const dynamic = "force-dynamic";

export default async function AdminCoursesPage() {
  // Only what was written in the console. The seeded eight also live in
  // the courses table (enrolments point at it) and would otherwise be
  // listed twice — once below from data/courses.ts, once as empty
  // "published" copies with no lessons.
  const managed = (await Courses.list()).filter((c) => !isSeededCourse(c.id));

  // How many ongoing projects each course is connected to.
  const [projects, links] = await Promise.all([
    ProjectAccess.projects().catch(() => []),
    ProjectAccess.links().catch(() => []),
  ]);
  const ongoing = new Set(projects.filter((p) => p.status === "active").map((p) => p.id));
  const companiesFor = (courseId: string) =>
    links.filter((l) => l.course_id === courseId && ongoing.has(l.lead_id)).length;

  /**
   * The catalog as it actually stands: the seeded eight, plus everything
   * published from the console.
   *
   * A course that has been published and does not appear in the catalog
   * is indistinguishable from one that failed to publish, which is the
   * worst possible outcome for an action with no undo. Newly published
   * ones sort to the top and carry the badge; the seeded courses have no
   * publish date and so can never be new.
   */
  const catalog = [
    ...managed
      .filter((c) => c.published)
      // Straight into the list the moment it's published, newest on top.
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
      .map((c) => ({
        id: c.id,
        title: c.title,
        category: c.category || "Uncategorised",
        level: c.level || "—",
        duration: c.duration || "—",
        lessons: c.lessons.length,
        cover: "from-maroon-800 to-cocoa-700",
        coverImage: c.coverImage ?? null,
        isNew: isNewlyPublished(c.publishedAt),
      })),
    ...courses.map((c) => ({
      ...c,
      coverImage: null as string | null,
      isNew: false,
    })),
  ];

  return (
    <>
      {/* Authoring first: the catalog below is the seeded eight, which
          are fixtures managed in code. What an admin came here to do is
          write the next one. */}
      <Reveal>
        <div className="mb-10">
          <CourseAuthoring courses={managed} />
        </div>
      </Reveal>

      <Reveal>
        <header className="mb-8">
          <p className="font-script text-3xl text-maroon-700/80 -rotate-2">
            the catalog,
          </p>
          <h1 className="mt-1 font-display text-display-md text-ink-900">
            Learning Hub.
          </h1>
          {/* No prices or tiers: since the client's review of 3 October
              2026 a course is opened through a company's project, granted
              from its page here. */}
          <p className="mt-2 max-w-2xl text-sm text-ink-400">
            Open a course to choose which companies&rsquo; teams can take it.
          </p>
        </header>
      </Reveal>

      <div className="space-y-3">
        {catalog.map((c) => (
          <Reveal key={c.id}>
            <article className="card flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="flex min-w-0 items-start gap-4">
                <div className="relative shrink-0">
                  {c.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={c.coverImage}
                      alt=""
                      className="h-14 w-14 rounded-2xl object-cover ring-1 ring-cocoa-700/10"
                    />
                  ) : (
                    <div
                      className={cn(
                        "h-14 w-14 rounded-2xl bg-gradient-to-br ring-1 ring-cocoa-700/10",
                        c.cover,
                      )}
                    />
                  )}
                  {/* A week from publishing, on the cover's top-left —
                      earned by the publish date, not a flag to clear. */}
                  {c.isNew ? <NewSticker className="absolute -left-3 -top-2.5" /> : null}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[0.65rem] uppercase tracking-[0.18em] text-ink-400">
                      {c.category} · {c.level}
                    </span>
                  </div>
                  <p className="mt-1 font-display text-lg text-ink-900">
                    {c.title}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-400">
                    {c.duration} · {c.lessons} lessons
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-xs text-ink-400">
                <span className="inline-flex items-center gap-1.5">
                  <IconUsers className="h-3.5 w-3.5" />
                  {companiesFor(c.id) === 0
                    ? "No companies yet"
                    : `${companiesFor(c.id)} ${companiesFor(c.id) === 1 ? "company" : "companies"}`}
                </span>
                <Link
                  href={`/admin/courses/${encodeURIComponent(c.id)}`}
                  className="text-sm font-medium text-maroon-800 underline underline-offset-4 transition hover:text-maroon-700"
                >
                  view
                </Link>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </>
  );
}
