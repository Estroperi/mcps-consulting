import "server-only";
import { ProjectAccess, type ProjectSummary } from "@/lib/db/store";

/**
 * Who can open which course in the Learning Hub.
 *
 * Since the client's review of 3 October 2026 the hub is not a public
 * catalog. A course is open to someone when it is connected to an active
 * project and they are on that project's roster — or are the project's own
 * customer. Nothing else unlocks a course: no price, no free tier.
 *
 *   courseAccessFor(email) — the courses one person can open, and the
 *                            projects that give them each one
 */
export type CourseAccess = {
  /** Course ids this person can open. */
  courseIds: Set<string>;
  /** course id → the projects (titles) that share it with them. */
  via: Map<string, string[]>;
  /** The active projects this person belongs to, connected courses or not. */
  projects: ProjectSummary[];
};

const empty = (): CourseAccess => ({ courseIds: new Set(), via: new Map(), projects: [] });

export async function courseAccessFor(email: string | null | undefined): Promise<CourseAccess> {
  const e = (email ?? "").trim().toLowerCase();
  if (!e) return empty();

  const [projects, onRoster, links] = await Promise.all([
    ProjectAccess.projects(),
    ProjectAccess.leadsForEmail(e),
    ProjectAccess.links(),
  ]);

  const mine = projects.filter(
    (p) =>
      p.status === "active" &&
      (p.customerEmail.trim().toLowerCase() === e || onRoster.includes(p.id)),
  );
  const titleOf = new Map(mine.map((p) => [p.id, p.title]));

  const access = empty();
  access.projects = mine;
  for (const link of links) {
    const title = titleOf.get(link.lead_id);
    if (!title) continue;
    access.courseIds.add(link.course_id);
    access.via.set(link.course_id, [...(access.via.get(link.course_id) ?? []), title]);
  }
  return access;
}

export async function canOpenCourse(email: string | null | undefined, courseId: string): Promise<boolean> {
  return (await courseAccessFor(email)).courseIds.has(courseId);
}
