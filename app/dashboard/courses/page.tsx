import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Enrollments } from "@/lib/db/store";
import { courses } from "@/data/courses";
import { getCustomerContext } from "@/lib/dashboard";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import { DashboardTabs } from "@/components/dashboard/DashboardTabs";
import { IconArrowRight, IconCheck } from "@/components/icons/Icon";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Courses" };
export const dynamic = "force-dynamic";

/**
 * The courses this customer is enrolled in, and how far through each.
 * It was a section of the overview; the client gave it its own tab.
 */
export default async function DashboardCoursesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/courses");
  if (user.role === "admin" || user.role === "employee") redirect("/admin");
  if (user.role === "accountant") redirect("/finance");

  const [ctx, enrollments] = await Promise.all([
    getCustomerContext(user),
    Enrollments.listForUser(user.id),
  ]);

  // course_id → latest payment status, so premium cards can show "Paid".
  const paymentByCourse = new Map<string, string>();
  for (const p of ctx.payments) {
    if (p.course_id && !paymentByCourse.has(p.course_id)) {
      paymentByCourse.set(p.course_id, p.status);
    }
  }

  const enrolledCourses = enrollments
    .map((e) => ({
      ...e,
      course: courses.find((c) => c.id === e.course_id),
    }))
    .filter((e) => e.course);

  return (
    <>
      <PageHero
        eyebrow="Track your progress"
        title={
          <>
            Your <span className="accent-ital gradient-text">courses</span>.
          </>
        }
        description="Everything you're enrolled in from the Learning Hub, and how far through each one you are."
      >
        <Link href="/learning-hub" className="btn-ghost">
          Browse the Learning Hub <IconArrowRight />
        </Link>
      </PageHero>

      <section className="container-x pb-24">
        <DashboardTabs
          pendingAppointments={ctx.pendingAppointments}
          openInvoices={ctx.openInvoices}
        />

        {enrolledCourses.length === 0 ? (
          <Reveal>
            <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
              <p className="font-script text-2xl text-maroon-700/80 -rotate-2">
                Not enrolled in anything yet.
              </p>
              <Link href="/learning-hub" className="btn-ghost mt-5">
                Browse the Learning Hub
              </Link>
            </div>
          </Reveal>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {enrolledCourses.map(
              ({ course, enrolled_at, progress }) =>
                course && (
                  <Reveal key={course.id}>
                    <Link
                      href={`/learning-hub/${course.id}`}
                      className="group block h-full"
                    >
                      <article className="card card-hover flex h-full flex-col p-6">
                        <div
                          className={cn(
                            "h-24 rounded-2xl bg-gradient-to-br ring-1 ring-cocoa-700/10",
                            course.cover,
                          )}
                        />
                        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                          {course.category} · {course.tier}
                        </p>
                        <h3 className="mt-1 font-display text-lg text-ink-900">
                          {course.title}
                        </h3>
                        {course.tier === "premium" &&
                        paymentByCourse.get(course.id) === "verified" ? (
                          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-maroon-50 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-maroon-800">
                            <IconCheck className="h-3 w-3" /> Paid
                          </span>
                        ) : null}
                        <p className="mt-1 text-xs text-ink-400">
                          Enrolled {formatDate(enrolled_at)}
                        </p>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-bone-100">
                          <div
                            style={{ width: `${progress}%` }}
                            className="h-full bg-maroon-700"
                          />
                        </div>
                        <p className="mt-1 text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                          {progress}% complete
                        </p>
                      </article>
                    </Link>
                  </Reveal>
                ),
            )}
          </div>
        )}
      </section>
    </>
  );
}
