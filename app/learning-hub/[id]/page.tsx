import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { findCourse } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/auth";
import { courseAccessFor } from "@/lib/learning/access";
import { curriculumFor } from "@/lib/learning/lessons";
import { readerLessons } from "@/lib/learning/reader";
import { CourseRatings, Courses, Enrollments } from "@/lib/db/store";
import { CurriculumProgress } from "@/components/learning/CurriculumProgress";
import { LessonReader } from "@/components/learning/LessonReader";
import { isNewlyPublished } from "@/lib/courses";
import { CourseFeedback } from "@/components/learning/CourseFeedback";
import { IconBookOpen, IconCheck, IconChevronLeft, IconClock, IconLock } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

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

/**
 * A course, from the learner's side: a short header, then the lessons
 * themselves (components/learning/LessonReader.tsx) — teaching text,
 * files and check-in questions, one lesson at a time.
 *
 * Who gets in is unchanged (lib/learning/access.ts): shared through an
 * active project they are on, and — for a synchronous course — opened
 * with the session code. Opening the course starts it (the enrolment
 * their progress hangs off); there is no separate "Start" button.
 */
export default async function CourseDetailPage({ params }: RouteProps) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/learning-hub/${encodeURIComponent(params.id)}`);

  const course = await findCourse(params.id);
  if (!course) notFound();

  const access = await courseAccessFor(user.email);
  if (!access.courseIds.has(course.id)) redirect("/dashboard/courses");
  // Shared, but not opened with a session code yet: back to the hub, with
  // the code prompt open for this course (client, 10 October 2026).
  if (!access.unlocked.has(course.id)) {
    redirect(`/dashboard/courses?unlock=${encodeURIComponent(course.id)}`);
  }
  const sharedBy = access.via.get(course.id) ?? [];

  const enrollments = await Enrollments.listForUser(user.id).catch(() => []);
  const mine = enrollments.find((e) => e.course_id === course.id);
  if (!mine) await Enrollments.enroll(user.id, course.id).catch(() => null);
  const completed = mine?.completed_lessons ?? [];
  // The rating form appears once every lesson is done (the same mark as
  // the e-certificate), with the learner's earlier rating if any.
  const finished = (mine?.progress ?? 0) >= 100;
  const myRating = finished ? await CourseRatings.mine(user.id, course.id).catch(() => null) : null;

  // A course built in the console has real lessons to read; the eight
  // built-in sample courses only ever had a list of lesson titles.
  const managed = course.managed ? await Courses.byId(course.id).catch(() => null) : null;
  // The learner's copy leaves out which option is right (checked on the server).
  const lessons = managed ? readerLessons(managed, { answers: false }) : null;
  const curriculum = lessons ? undefined : curriculumFor(course);
  const totalLessons = lessons?.length ?? curriculum?.modules.reduce((acc, m) => acc + m.lessons.length, 0) ?? course.lessons;
  const isNew = isNewlyPublished(course.publishedAt);
  const sync = access.syncIds.has(course.id);

  return (
    <>
      {/* ─── Header ──────────────────────────────────────────────── */}
      <section className={cn("relative isolate overflow-hidden bg-gradient-to-br pb-7 pt-6 text-cream-50 md:pb-8 md:pt-8", course.cover)}>
        <div aria-hidden className="absolute inset-0 -z-10 bg-grain opacity-30" />
        <div className="container-x">
          <Link
            href="/dashboard/courses"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.1em] text-cream-100/75 transition hover:text-cream-50"
          >
            <IconChevronLeft className="h-4 w-4" />
            Back to the Learning Hub
          </Link>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-cream-50/15 px-3 py-1 text-xs font-medium uppercase tracking-wider">{course.category}</span>
            <span className="rounded-full bg-cream-50/15 px-3 py-1 text-xs font-medium uppercase tracking-wider">{course.level}</span>
            {isNew ? (
              <span className="rounded-full bg-gold-500 px-3 py-1 text-xs font-bold uppercase tracking-[0.1em] text-cocoa-900">New</span>
            ) : null}
          </div>
          <h1 className="mt-3 max-w-4xl font-display text-3xl text-balance md:text-4xl">{course.title}</h1>
          {course.tagline ? <p className="mt-2 max-w-2xl text-pretty text-base text-cream-100/90">{course.tagline}</p> : null}

          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-cream-100/85">
            <span className="inline-flex items-center gap-1.5">
              <IconBookOpen className="h-4 w-4" /> {totalLessons} lessons
            </span>
            <span className="inline-flex items-center gap-1.5">
              <IconClock className="h-4 w-4" /> {course.duration}
            </span>
            <span className="inline-flex items-center gap-1.5">
              {sync ? <IconLock className="h-4 w-4" /> : <IconCheck className="h-4 w-4" />}
              {sync ? "Opened with your session code" : "Self-paced"}
            </span>
            <span>Taught by {course.instructor}</span>
            {sharedBy.length > 0 ? <span>Shared through {sharedBy.join(" and ")}</span> : null}
          </div>
        </div>
      </section>

      {/* ─── What you'll walk away with ──────────────────────────── */}
      {course.highlights.length > 0 ? (
        <section className="container-x pt-6">
          <ul className="grid gap-2 sm:grid-cols-3">
            {course.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2 rounded-2xl border border-cocoa-700/10 bg-bone-50 px-4 py-3 text-sm text-ink-900">
                <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-maroon-800" />
                {h}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* ─── The lessons ─────────────────────────────────────────── */}
      <section className="container-x py-6 md:py-8">
        {lessons ? (
          <LessonReader
            courseId={course.id}
            lessons={lessons}
            completed={completed}
            mode="learner"
            fileBase={`/api/learning/courses/${encodeURIComponent(course.id)}/sections`}
          />
        ) : curriculum ? (
          <CurriculumProgress courseId={course.id} modules={curriculum.modules} completed={completed} />
        ) : (
          <p className="rounded-2xl border border-cocoa-700/10 bg-bone-50 p-6 text-sm text-ink-400">This course has no lessons yet.</p>
        )}
      </section>

      {finished ? (
        <CourseFeedback
          courseId={course.id}
          courseTitle={course.title}
          initial={myRating ? { rating: myRating.rating, recommend: myRating.recommend, comment: myRating.comment } : null}
        />
      ) : null}
    </>
  );
}
