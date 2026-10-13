import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Enrollments } from "@/lib/db/store";
import { fullCatalog } from "@/lib/catalog";
import { courseAccessFor } from "@/lib/learning/access";
import { Reveal } from "@/components/ui/Reveal";
import { ProfileShell, SectionHead } from "@/components/account/ProfileShell";
import { LearningHubGrid, type HubCourse } from "@/components/learning/LearningHubGrid";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Learning Hub" };
export const dynamic = "force-dynamic";

/**
 * The Learning Hub, a section of My profile: the courses this customer's
 * company's project shares with them (lib/learning/access.ts), and how far
 * through each they are.
 *
 * Since the client's list of 10 October 2026 a shared course opens with the
 * code shown at a session: clicking a locked course asks for it, and a
 * right code opens the course and records the person's attendance. A
 * course finished in full has a certificate.
 */
export default async function DashboardCoursesPage({
  searchParams,
}: {
  searchParams: { unlock?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/courses");
  if (user.role === "admin" || user.role === "employee") redirect("/admin");
  if (user.role === "accountant") redirect("/finance");

  const [enrollments, access, catalog] = await Promise.all([
    Enrollments.listForUser(user.id),
    courseAccessFor(user.email),
    fullCatalog(),
  ]);

  const started = new Map(enrollments.map((e) => [e.course_id, e]));
  const courses: HubCourse[] = catalog
    .filter((c) => access.courseIds.has(c.id))
    .map((c) => {
      const e = started.get(c.id);
      return {
        id: c.id,
        title: c.title,
        category: c.category,
        level: c.level,
        cover: c.cover,
        progress: e?.progress ?? 0,
        started: e ? formatDate(e.enrolled_at) : null,
        via: access.via.get(c.id) ?? [],
        locked: !access.unlocked.has(c.id),
        delivery: access.syncIds.has(c.id) ? ("sync" as const) : ("async" as const),
      };
    });

  return (
    <ProfileShell user={user} active="courses">
      <SectionHead
        title="Learning Hub"
        note="The courses your company's project shares with you, and how far through each one you are."
      />

      {courses.length === 0 ? (
        <Reveal>
          <div className="rounded-3xl border-2 border-dashed border-maroon-700/20 bg-bone-50/60 p-8 text-center">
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
        <LearningHubGrid
          courses={courses}
          gateActive={access.gateActive && access.syncIds.size > 0}
          unlock={searchParams.unlock ?? null}
        />
      )}
    </ProfileShell>
  );
}
