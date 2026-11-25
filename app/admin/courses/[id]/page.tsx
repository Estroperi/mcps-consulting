import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findCourse, managedToCourse } from "@/lib/catalog";
import { isSeededCourse } from "@/data/courses";
import { readerLessons } from "@/lib/learning/reader";
import { LessonReader } from "@/components/learning/LessonReader";
import { isNewlyPublished } from "@/lib/courses";
import { getCurriculum, type Curriculum } from "@/data/curricula";
import { CourseRatings, Courses, ProjectAccess } from "@/lib/db/store";
import { GrantCourseAccess } from "@/components/admin/GrantCourseAccess";
import { CourseDeliveryToggle } from "@/components/admin/CourseDeliveryToggle";
import { Reveal } from "@/components/ui/Reveal";
import { IconBookOpen, IconChevronLeft, IconClock, IconStar } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** A published course, or — for the Consultant only — a draft to preview. */
async function courseFor(id: string) {
  const published = await findCourse(id);
  if (published) return { course: published, draft: false };
  if (isSeededCourse(id)) return null;
  const managed = await Courses.byId(id).catch(() => null);
  return managed && !managed.published ? { course: managedToCourse(managed), draft: true } : null;
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const found = await courseFor(params.id);
  return { title: found ? `Consultant · ${found.course.title}` : "Course not found" };
}

/**
 * A course, from the admin's side: what it holds, and which companies'
 * teams can take it (the client's review of 3 October 2026). "View" on the
 * Courses list opens this. Granting access here is the only way a course
 * reaches anyone — the Learning Hub is no longer a public catalog.
 */
export default async function AdminCoursePage({ params }: { params: { id: string } }) {
  const found = await courseFor(params.id);
  if (!found) notFound();
  const { course, draft } = found;
  // A course built in the console: its lessons, as learners read them
  // (client, 13 November 2026 — the course could not be viewed).
  const managed = course.managed ? await Courses.byId(course.id).catch(() => null) : null;
  const lessons = managed ? readerLessons(managed) : null;

  const [projects, participants, links, ratings] = await Promise.all([
    ProjectAccess.projects().catch(() => []),
    ProjectAccess.participants().catch(() => []),
    ProjectAccess.links().catch(() => []),
    draft ? Promise.resolve([]) : CourseRatings.forCourse(course.id).catch(() => []),
  ]);
  const average = ratings.length ? ratings.reduce((a, r) => a + r.rating, 0) / ratings.length : 0;
  const companies = projects
    .filter((p) => p.status === "active")
    .map((p) => ({
      id: p.id,
      title: p.title,
      organization: p.organization,
      participants: participants.filter((x) => x.lead_id === p.id).length,
    }));
  const linked = links
    .filter((l) => l.course_id === course.id && companies.some((c) => c.id === l.lead_id))
    .map((l) => l.lead_id);

  // Seeded courses have a hand-written curriculum; a published one lists
  // the lessons its author built, in order.
  const curriculum: Curriculum | undefined =
    getCurriculum(course.id) ??
    (course.lessonTitles && course.lessonTitles.length > 0
      ? {
          course_id: course.id,
          modules: [
            {
              title: "Lessons",
              lessons: course.lessonTitles.map((title) => ({ title, duration: "Self-paced" })),
            },
          ],
        }
      : undefined);
  const totalLessons =
    lessons?.length ?? curriculum?.modules.reduce((acc, m) => acc + m.lessons.length, 0) ?? course.lessons;

  return (
    <>
      <Reveal>
        <section
          className={cn(
            "relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br p-6 text-cream-50 shadow-glow md:p-10",
            course.cover,
          )}
        >
          <div aria-hidden className="absolute inset-0 -z-10 bg-grain opacity-30" />
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-cream-100/75 transition hover:text-cream-50"
          >
            <IconChevronLeft className="h-4 w-4" />
            Back to Courses
          </Link>

          <div className="mt-6 grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-cream-50/15 px-3 py-1 text-xs font-medium uppercase tracking-wider backdrop-blur">
                  {course.category}
                </span>
                <span className="rounded-full bg-cream-50/15 px-3 py-1 text-xs font-medium uppercase tracking-wider backdrop-blur">
                  {course.level}
                </span>
                {draft ? (
                  <span className="rounded-full bg-cream-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cocoa-900">
                    Draft preview
                  </span>
                ) : null}
                {isNewlyPublished(course.publishedAt) ? (
                  <span className="rounded-full bg-gold-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cocoa-900">
                    New
                  </span>
                ) : null}
              </div>
              <h1 className="mt-4 font-display text-display-md text-balance">{course.title}</h1>
              <p className="mt-3 max-w-xl text-pretty text-cream-100/90">{course.tagline}</p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-cream-100/80">
                <span className="inline-flex items-center gap-1.5">
                  <IconClock className="h-4 w-4" />
                  {course.duration}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <IconBookOpen className="h-4 w-4" />
                  {totalLessons} lessons
                </span>
              </div>
              <p className="mt-2 text-sm text-cream-100/70">
                Taught by <span className="font-medium text-cream-50">{course.instructor}</span>
              </p>

              <div className="mt-7 max-w-xl space-y-4">
                {draft ? (
                  <p className="rounded-2xl bg-cream-50/15 px-4 py-3 text-sm text-cream-50">
                    This is a draft. It reads below exactly as learners will see it. Publish it from
                    Courses, then connect it to a company&rsquo;s project here.
                  </p>
                ) : (
                  <>
                    <CourseDeliveryToggle courseId={course.id} delivery={course.delivery ?? "async"} />
                    <GrantCourseAccess courseId={course.id} companies={companies} linked={linked} />
                  </>
                )}
              </div>
            </div>

            {/* What a participant opens: the preview, then the lessons below. */}
            <aside className="lg:col-span-5">
              <div className="rounded-3xl bg-cream-50 p-5 text-ink-900 shadow-glow">
                <div
                  className={cn(
                    "relative grid aspect-[16/10] place-items-center overflow-hidden rounded-2xl bg-gradient-to-br",
                    course.cover,
                  )}
                >
                  {course.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={course.coverImage}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover opacity-60"
                    />
                  ) : null}
                  <div aria-hidden className="absolute inset-0 bg-grain opacity-30" />
                  <span className="relative px-6 text-center font-display text-2xl text-cream-50">{course.title}</span>
                </div>
                <a
                  href="#curriculum"
                  className="mt-5 flex w-full items-center justify-center rounded-full bg-maroon-800 px-5 py-2.5 text-sm font-medium text-cream-50 transition hover:bg-maroon-700"
                >
                  Read the lessons
                </a>
              </div>
            </aside>
          </div>
        </section>
      </Reveal>

      <section id="curriculum" className="mt-10 scroll-mt-28">
        <Reveal>
          <h2 className="font-display text-2xl text-ink-900">What&rsquo;s inside.</h2>
          <p className="mt-1 text-sm text-ink-400">
            {lessons
              ? `${totalLessons} lessons · read them as a learner will. Nothing is recorded while you preview.`
              : curriculum
              ? `${curriculum.modules.length} ${curriculum.modules.length === 1 ? "module" : "modules"} · ${totalLessons} lessons`
              : "No lesson list yet."}
          </p>
        </Reveal>
        {lessons ? (
          <div className="mt-5">
            <LessonReader
              courseId={course.id}
              lessons={lessons}
              mode="preview"
              fileBase={`/api/admin/courses/${encodeURIComponent(course.id)}/sections`}
            />
          </div>
        ) : null}
        {!lessons && curriculum ? (
          <div className="mt-5 space-y-3">
            {curriculum.modules.map((mod, i) => (
              <Reveal key={mod.title}>
                <details className="group rounded-2xl border border-cocoa-700/10 bg-bone-50 p-5" open={i === 0}>
                  <summary className="flex cursor-pointer items-center justify-between">
                    <span>
                      <span className="block text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-maroon-800">
                        Module {i + 1}
                      </span>
                      <span className="mt-1 block font-display text-lg text-ink-900">{mod.title}</span>
                    </span>
                    <span className="text-sm text-ink-400">
                      {mod.lessons.length} lesson{mod.lessons.length === 1 ? "" : "s"}
                    </span>
                  </summary>
                  <ul className="mt-3 space-y-1 border-t border-cocoa-700/10 pt-3">
                    {mod.lessons.map((l) => (
                      <li key={l.title} className="flex items-center justify-between px-1 py-1.5 text-sm">
                        <span className="flex items-center gap-2 text-ink-900">
                          <IconBookOpen className="h-4 w-4 text-maroon-800" />
                          {l.title}
                        </span>
                        <span className="text-xs text-ink-400">{l.duration}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              </Reveal>
            ))}
          </div>
        ) : null}
      </section>

      {/* What learners said once they finished (rated from the course page). */}
      {draft ? null : (
        <section className="mt-10" aria-labelledby="ratings-h">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="ratings-h" className="font-display text-2xl text-ink-900">Learner ratings</h2>
            {ratings.length ? (
              <p className="inline-flex items-center gap-1.5 text-sm text-ink-700">
                <IconStar className="h-4 w-4 text-gold-500" fill="currentColor" aria-hidden />
                <span className="font-semibold text-ink-900">{average.toFixed(1)}</span> of 5 ·{" "}
                {ratings.length} rating{ratings.length === 1 ? "" : "s"}
              </p>
            ) : null}
          </div>
          {ratings.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-cocoa-700/10 bg-bone-50 p-6 text-sm text-ink-700">No ratings yet.</p>
          ) : (
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {ratings.map((r) => (
                <li key={r.id} className="rounded-2xl border border-cocoa-700/10 bg-bone-50 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-ink-900">{r.name}</span>
                    <span className="flex items-center gap-0.5" aria-label={`${r.rating} of 5 stars`} role="img">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <IconStar
                          key={n}
                          aria-hidden
                          className={cn("h-4 w-4", n <= r.rating ? "text-gold-500" : "text-ink-400/30")}
                          fill={n <= r.rating ? "currentColor" : "none"}
                        />
                      ))}
                    </span>
                  </div>
                  {r.comment ? <p className="mt-2 text-sm text-ink-700">&ldquo;{r.comment}&rdquo;</p> : null}
                  <p className="mt-2 text-xs text-ink-700">
                    {r.recommend ? `Would recommend: ${r.recommend} · ` : ""}
                    {new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
