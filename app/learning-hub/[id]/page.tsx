import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurriculum, type Curriculum } from "@/data/curricula";
import { findCourse, fullCatalog } from "@/lib/catalog";
import { isNewlyPublished } from "@/lib/courses";
import { CourseCard } from "@/components/learning/CourseCard";
import { EnrollButton } from "@/components/learning/EnrollButton";
import { CourseFeedbackGate } from "@/components/learning/CourseFeedbackGate";
import { CoachAvatar } from "@/components/ui/CoachAvatar";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import {
  IconStar,
  IconClock,
  IconBookOpen,
  IconPlay,
  IconCheck,
  IconArrowRight,
  IconChevronLeft,
} from "@/components/icons/Icon";
import { formatCompact, cn } from "@/lib/utils";

interface RouteProps {
  params: { id: string };
}

// A course published from the admin console has a page the moment it is
// published, so pages are resolved per request instead of prebuilt from
// the seeded list.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const course = await findCourse(params.id);
  if (!course) return { title: "Course not found" };
  return {
    title: course.title,
    description: course.tagline,
  };
}

export default async function CourseDetailPage({ params }: RouteProps) {
  const course = await findCourse(params.id);
  if (!course) notFound();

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
  const isNew = isNewlyPublished(course.publishedAt);
  const totalLessons =
    curriculum?.modules.reduce((acc, m) => acc + m.lessons.length, 0) ?? course.lessons;
  const related = (await fullCatalog())
    .filter((c) => c.category === course.category && c.id !== course.id)
    .slice(0, 3);

  return (
    <>
      {/* ─── Hero ──────────────────────────────────────────────────── */}
      <section
        className={cn(
          "relative isolate overflow-hidden grain-overlay bg-gradient-to-br pt-16 pb-20 md:pt-24 md:pb-28",
          course.cover,
        )}
      >
        <div aria-hidden className="absolute inset-0 bg-grain opacity-30" />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-cream-50/15 blur-3xl"
        />

        <div className="container-x relative text-cream-50">
          <Link
            href="/learning-hub"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-cream-100/75 transition hover:text-cream-50"
          >
            <IconChevronLeft className="h-4 w-4" />
            Back to catalog
          </Link>

          <div className="mt-6 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-cream-50/15 px-3 py-1 text-xs font-medium uppercase tracking-wider backdrop-blur">
                  {course.category}
                </span>
                <span className="rounded-full bg-cream-50/15 px-3 py-1 text-xs font-medium uppercase tracking-wider backdrop-blur">
                  {course.level}
                </span>
                {course.tier === "premium" ? (
                  <span className="rounded-full bg-gold-500 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-ink-900">
                    Premium
                  </span>
                ) : (
                  <span className="rounded-full bg-cream-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-maroon-900">
                    Free
                  </span>
                )}
              </div>

              <h1 className="mt-5 font-display text-display-lg text-balance">
                {course.title}
                {isNew ? (
                  <span className="ml-3 inline-block -translate-y-4 rounded-full bg-gold-500 px-3 py-1 align-top font-sans text-xs font-bold uppercase tracking-[0.18em] text-cocoa-900 shadow-soft">
                    New
                  </span>
                ) : null}
              </h1>
              <p className="mt-5 max-w-2xl text-pretty text-lg text-cream-100/90">
                {course.tagline}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-cream-100/80">
                <span className="inline-flex items-center gap-1.5">
                  <IconStar className="h-4 w-4 text-gold-400" />
                  {course.ratingsCount === 0
                    ? "No ratings yet"
                    : `${course.rating} (${formatCompact(course.ratingsCount)} ratings)`}
                </span>
                <span aria-hidden>·</span>
                <span>{formatCompact(course.enrolled)} enrolled</span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1.5">
                  <IconClock className="h-4 w-4" />
                  {course.duration}
                </span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1.5">
                  <IconBookOpen className="h-4 w-4" />
                  {totalLessons} lessons
                </span>
              </div>

              <p className="mt-6 text-sm text-cream-100/70">
                Taught by <span className="font-medium text-cream-50">{course.instructor}</span>
              </p>
            </div>

            {/* Sticky enroll card */}
            <aside className="lg:col-span-5">
              <div className="sticky top-28 rounded-3xl bg-cream-50 p-6 text-ink-900 shadow-glow">
                <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-ink-900/90">
                  <div
                    className={cn(
                      "relative grid h-full place-items-center bg-gradient-to-br",
                      course.cover,
                    )}
                  >
                    <div aria-hidden className="absolute inset-0 bg-grain opacity-30" />
                    <button
                      type="button"
                      aria-label="Play preview"
                      className="relative grid h-14 w-14 place-items-center rounded-full bg-cream-50 text-maroon-900 shadow-soft transition hover:scale-105"
                    >
                      <span
                        aria-hidden
                        className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-cream-50/40"
                      />
                      <IconPlay className="h-6 w-6" />
                    </button>
                  </div>
                </div>

                <div className="mt-5 flex items-baseline gap-2">
                  {course.tier === "premium" ? (
                    <>
                      <span className="font-display text-3xl">
                        ₱{course.price?.toLocaleString()}
                      </span>
                      <span className="text-xs text-ink-400">one-time · lifetime access</span>
                    </>
                  ) : (
                    <span className="font-display text-3xl text-maroon-800">Free</span>
                  )}
                </div>

                <div className="mt-5">
                  <EnrollButton course={course} />
                </div>

                <ul className="mt-6 space-y-2 text-sm text-ink-700">
                  <li className="flex items-start gap-2">
                    <IconCheck className="mt-0.5 h-4 w-4 text-maroon-800" />
                    {totalLessons} on-demand lessons
                  </li>
                  <li className="flex items-start gap-2">
                    <IconCheck className="mt-0.5 h-4 w-4 text-maroon-800" />
                    Worksheets & reflection prompts
                  </li>
                  <li className="flex items-start gap-2">
                    <IconCheck className="mt-0.5 h-4 w-4 text-maroon-800" />
                    {course.tier === "premium" ? "Lifetime access" : "Free forever"}
                  </li>
                  <li className="flex items-start gap-2">
                    <IconCheck className="mt-0.5 h-4 w-4 text-maroon-800" />
                    Watch on any device
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* ─── What you'll learn ─────────────────────────────────────── */}
      <section className="container-x py-16 md:py-20">
        <Reveal>
          <h2 className="font-display text-display-md text-balance text-ink-900">
            What you'll walk away with.
          </h2>
        </Reveal>
        <RevealStagger className="mt-10 grid gap-4 md:grid-cols-3">
          {course.highlights.map((h) => (
            <RevealItem key={h} className="card p-6">
              <IconCheck className="h-6 w-6 text-maroon-800" />
              <p className="mt-4 text-pretty text-ink-900">{h}</p>
            </RevealItem>
          ))}
        </RevealStagger>
      </section>

      {/* ─── Curriculum ────────────────────────────────────────────── */}
      {curriculum ? (
        <section className="relative isolate overflow-hidden surface-warm py-16 md:py-20">
          <div className="container-x">
            <Reveal>
              <h2 className="font-display text-display-md text-balance text-ink-900">
                The curriculum.
              </h2>
              <p className="mt-3 max-w-2xl text-ink-400">
                {curriculum.modules.length} modules · {totalLessons} lessons total.
              </p>
            </Reveal>

            <div className="mt-10 space-y-3">
              {curriculum.modules.map((mod, i) => (
                <Reveal key={mod.title} delay={i * 0.04}>
                  <details className="group rounded-2xl border border-ink-900/10 bg-blush-50 p-5 transition open:shadow-warm-glow">
                    <summary className="flex cursor-pointer items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                          Module {i + 1}
                        </p>
                        <h3 className="mt-1 font-display text-xl text-ink-900">
                          {mod.title}
                        </h3>
                      </div>
                      <span className="text-sm text-ink-400">
                        {mod.lessons.length} lesson{mod.lessons.length === 1 ? "" : "s"}
                      </span>
                    </summary>

                    <ul className="mt-4 space-y-1 border-t border-ink-900/5 pt-3">
                      {mod.lessons.map((l) => (
                        <li
                          key={l.title}
                          className="flex items-center justify-between rounded-xl px-2 py-2 text-sm transition hover:bg-cream-100/40"
                        >
                          <span className="flex items-center gap-3 text-ink-900">
                            <IconPlay className="h-4 w-4 text-maroon-800" />
                            {l.title}
                            {l.preview ? (
                              <span className="rounded-full bg-maroon-50 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-maroon-800">
                                Preview
                              </span>
                            ) : null}
                          </span>
                          <span className="text-xs text-ink-400">{l.duration}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* ─── Instructor ────────────────────────────────────────────── */}
      <section className="container-x py-16 md:py-20">
        <Reveal>
          <div className="flex flex-col items-center gap-6 rounded-3xl bg-ink-900 p-10 text-center text-cream-50 md:flex-row md:items-center md:p-14 md:text-left">
            <CoachAvatar size="lg" ring="gold" className="shrink-0" />
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-400">
                Your instructor
              </p>
              <h3 className="mt-1 font-display text-2xl">{course.instructor}</h3>
              <p className="mt-2 text-cream-100/80">
                ICF Professional Certified Coach. 20+ years inside HR & OD before founding MCPS Consulting.
              </p>
            </div>
            <Link
              href="/about"
              className="inline-flex items-center gap-2 rounded-full border border-cream-50/30 px-5 py-2.5 text-sm font-medium transition hover:bg-cream-50/10"
            >
              About Coach Tina
              <IconArrowRight />
            </Link>
          </div>
        </Reveal>
      </section>

      <CourseFeedbackGate courseId={course.id} courseTitle={course.title} />

      {/* ─── Related ───────────────────────────────────────────────── */}
      {related.length > 0 ? (
        <section className="container-x pb-24">
          <Reveal>
            <h2 className="font-display text-display-md text-balance text-ink-900">
              You may also like.
            </h2>
          </Reveal>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
