import "server-only";
import { ProjectAccess, SessionCheckins, type ProjectSummary } from "@/lib/db/store";

/**
 * Who can open which course in the Learning Hub.
 *
 * Since the client's review of 3 October 2026 the hub is not a public
 * catalog. A course is shared with someone when it is connected to an
 * active project and they are on that project's roster — or are the
 * project's own customer. Nothing else unlocks a course: no price, no free
 * tier.
 *
 * Since the list of 10 October 2026 a shared course also has to be opened
 * with a session code: when the admin marks a session held, it gets a code
 * that the attendees type to open the course used that day, and typing it
 * records their attendance (SessionCheckins). Until migration 030 has run
 * there are no check-ins to read, and every shared course is open as it
 * was before.
 *
 *   courseAccessFor(email) — the courses one person can see, which of them
 *                            they have opened, and the projects that share
 *                            each one
 */
export type CourseAccess = {
  /** Course ids shared with this person. */
  courseIds: Set<string>;
  /** Shared courses this person has opened with a session code. */
  unlocked: Set<string>;
  /** False until the check-ins table exists — then nothing is locked. */
  gateActive: boolean;
  /** course id → the projects (titles) that share it with them. */
  via: Map<string, string[]>;
  /** The active projects this person belongs to, connected courses or not. */
  projects: ProjectSummary[];
};

const empty = (): CourseAccess => ({
  courseIds: new Set(),
  unlocked: new Set(),
  gateActive: false,
  via: new Map(),
  projects: [],
});

export async function courseAccessFor(email: string | null | undefined): Promise<CourseAccess> {
  const e = (email ?? "").trim().toLowerCase();
  if (!e) return empty();

  const [projects, onRoster, links, checkins] = await Promise.all([
    ProjectAccess.projects(),
    ProjectAccess.leadsForEmail(e),
    ProjectAccess.links(),
    SessionCheckins.forEmail(e).catch(() => null),
  ]);

  const mine = projects.filter(
    (p) =>
      p.status === "active" &&
      (p.customerEmail.trim().toLowerCase() === e || onRoster.includes(p.id)),
  );
  const titleOf = new Map(mine.map((p) => [p.id, p.title]));

  const access = empty();
  access.projects = mine;
  const coursesOf = new Map<string, string[]>();
  for (const link of links) {
    const title = titleOf.get(link.lead_id);
    if (!title) continue;
    access.courseIds.add(link.course_id);
    access.via.set(link.course_id, [...(access.via.get(link.course_id) ?? []), title]);
    coursesOf.set(link.lead_id, [...(coursesOf.get(link.lead_id) ?? []), link.course_id]);
  }

  if (checkins === null) {
    // No check-ins table yet: nothing is locked.
    access.unlocked = new Set(access.courseIds);
    return access;
  }
  access.gateActive = true;
  for (const c of checkins) {
    if (!titleOf.has(c.leadId)) continue;
    const opens = c.courseId ? [c.courseId] : coursesOf.get(c.leadId) ?? [];
    for (const id of opens) if (access.courseIds.has(id)) access.unlocked.add(id);
  }
  return access;
}

/** Shared with them, and opened with a session code. */
export async function canOpenCourse(email: string | null | undefined, courseId: string): Promise<boolean> {
  return (await courseAccessFor(email)).unlocked.has(courseId);
}
