import { getCurriculum, type Curriculum } from "@/data/curricula";
import type { CatalogCourse } from "@/lib/courses";

/**
 * A course's lessons, the one list everything about progress counts from.
 *
 * Seeded courses have a hand-written curriculum in data/curricula.ts; a
 * course published from the console lists the lessons its author built.
 * A lesson is known by its title — a published course can't be edited, so
 * titles don't move under anyone's ticks.
 */
export function curriculumFor(course: CatalogCourse): Curriculum | undefined {
  return (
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
      : undefined)
  );
}

/** Every lesson title in the course, in order, each once. */
export function lessonTitlesFor(course: CatalogCourse): string[] {
  const c = curriculumFor(course);
  if (!c) return [];
  return [...new Set(c.modules.flatMap((m) => m.lessons.map((l) => l.title)))];
}

/** Lessons done as a whole percentage of the course, 0–100. */
export function percentDone(done: string[], all: string[]): number {
  if (all.length === 0) return 0;
  const counted = done.filter((t) => all.includes(t)).length;
  return Math.min(100, Math.round((counted / all.length) * 100));
}
