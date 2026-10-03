import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Enrollments } from "@/lib/db/store";
import { fullCatalog } from "@/lib/catalog";
import { courseAccessFor } from "@/lib/learning/access";
import { getCustomerContext } from "@/lib/dashboard";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import { DashboardTabs } from "@/components/dashboard/DashboardTabs";
import { IconArrowRight } from "@/components/icons/Icon";
import { cn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Courses" };
export const dynamic = "force-dynamic";

/**
 * The courses this customer can take, and how far through each.
 *
 * Since the client's review of 3 October 2026 courses aren't bought: they
 * are shared through the customer's company's project (lib/learning/
 * access.ts). So this lists what is shared with them — started or not —
 * rather than what they paid for.
 */
export default async function DashboardCoursesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/courses");
  if (user.role === "admin" || user.role === "employee") redirect("/admin");
  if (user.role === "accountant") redirect("/finance");

  const [ctx, enrollments, access, catalog] = await Promise.all([
    getCustomerContext(user),
    Enrollments.listForUser(user.id),
    courseAccessFor(user.email),
    fullCatalog(),
  ]);

  const started = new Map(enrollments.map((e) => [e.course_id, e]));
  const shared = catalog.filter((c) => access.courseIds.has(c.id));

  return (
    <>
      <PageHero
        eyebrow="Track your progress"
        title={
          <>
            Your <span className="accent-ital gradient-text">courses</span>.
          </>
        }
        description="The courses your company's project shares with you, and how far through each one you are."
      >
        <Link href="/learning-hub" className="btn-ghost">
          Open the Learning Hub <IconArrowRight />
        </Link>
      </PageHero>

      <section className="container-x pb-24">
        <DashboardTabs
          pendingAppointments={ctx.pendingAppointments}
          openInvoices={ctx.openInvoices}
        />

        {shared.length === 0 ? (
          <Reveal>
            <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-10 text-center">
              <p className="font-script text-2xl text-maroon-700/80 -rotate-2">
                No courses shared with you yet.
              </p>
              <p className="mx-auto mt-2 max-w-lg text-sm text-ink-400">
                Courses come through your company&rsquo;s project with Coach
                Tina. Once her team connects one, it appears here.
              </p>
            </div>
          </Reveal>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {shared.map((course) => {
              const e = started.get(course.id);
              return (
                <Reveal key={course.id}>
                  <Link href={`/learning-hub/${course.id}`} className="group block h-full">
                    <article className="card card-hover flex h-full flex-col p-6">
                      <div
                        className={cn(
                          "h-24 rounded-2xl bg-gradient-to-br ring-1 ring-cocoa-700/10",
                          course.cover,
                        )}
                      />
                      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
                        {course.category} · {course.level}
                      </p>
                      <h3 className="mt-1 font-display text-lg text-ink-900">{course.title}</h3>
                      <p className="mt-1 text-xs text-ink-400">
                        {e ? `Started ${formatDate(e.enrolled_at)}` : "Not started yet"}
                        {(access.via.get(course.id) ?? []).length > 0
                          ? ` · through ${(access.via.get(course.id) ?? []).join(" and ")}`
                          : ""}
                      </p>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-bone-100">
                        <div style={{ width: `${e?.progress ?? 0}%` }} className="h-full bg-maroon-700" />
                      </div>
                      <p className="mt-1 text-[0.65rem] uppercase tracking-[0.22em] text-ink-400">
                        {e?.progress ?? 0}% complete
                      </p>
                    </article>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
