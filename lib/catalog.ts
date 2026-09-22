import "server-only";
import { courses, isSeededCourse, type CourseCategory, type CourseLevel } from "@/data/courses";
import { Courses, type ManagedCourse } from "@/lib/db/store";
import type { CatalogCourse } from "@/lib/courses";

export type { CatalogCourse };

/**
 * The Learning Hub catalog as a customer sees it.
 *
 * Two sources: the eight seeded courses in data/courses.ts, and whatever
 * the admin has published from the console. The second used to be
 * visible only to the admin — a course could be published, marked new,
 * and never reach a single learner. Now both lists are read through
 * here, so the hub, a course's own page and the enrol endpoint all agree
 * on what exists.
 *
 * Published courses come first, newest at the top, because "just
 * published" is exactly when a course most needs to be seen.
 */

const MANAGED_COVER = "from-maroon-800 via-maroon-700 to-cocoa-700";

export function managedToCourse(m: ManagedCourse): CatalogCourse {
  const lessons = [...m.lessons].sort((a, b) => a.sequence - b.sequence);
  return {
    id: m.id,
    title: m.title,
    tagline: m.tagline,
    category: (m.category || "Leadership") as CourseCategory,
    tier: m.tier,
    level: (m.level || "Beginner") as CourseLevel,
    duration: m.duration || "Self-paced",
    lessons: lessons.length,
    // Nothing enrolled or rated yet — shown as zero rather than borrowed
    // from the seeded courses, which would flatter a brand-new course.
    rating: 0,
    ratingsCount: 0,
    enrolled: 0,
    price: m.tier === "premium" ? (m.price ?? 0) : undefined,
    cover: MANAGED_COVER,
    instructor: m.instructor || "Coach Tina Sioson",
    highlights: lessons.slice(0, 3).map((l) => l.title),
    publishedAt: m.publishedAt ?? null,
    managed: true,
    coverImage: m.coverImage ?? null,
    lessonTitles: lessons.map((l) => l.title),
  };
}

export async function publishedCourses(): Promise<CatalogCourse[]> {
  let managed: ManagedCourse[] = [];
  try {
    managed = await Courses.list();
  } catch (err) {
    // The seeded catalog should still render if the builder tables are
    // missing or unreachable.
    console.error("[catalog] could not read published courses", err);
  }
  return managed
    // The seeded eight are in the table too; they come from data/courses.ts.
    .filter((c) => c.published && !isSeededCourse(c.id))
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
    .map(managedToCourse);
}

export async function fullCatalog(): Promise<CatalogCourse[]> {
  return [...(await publishedCourses()), ...courses];
}

export async function findCourse(id: string): Promise<CatalogCourse | null> {
  const seeded = courses.find((c) => c.id === id);
  if (seeded) return seeded;
  return (await publishedCourses()).find((c) => c.id === id) ?? null;
}
