import type { ManagedCourse } from "@/lib/db/store";
import type { ReaderLesson } from "@/components/learning/LessonReader";

/**
 * A console-built course's lessons in the shape the lesson reader shows:
 * every section in order, without any file's bytes (those are fetched by
 * link when the learner opens the file).
 */
export function readerLessons(course: ManagedCourse): ReaderLesson[] {
  return [...course.lessons]
    .sort((a, b) => a.sequence - b.sequence)
    .map((l) => ({
      id: l.id,
      title: l.title,
      sections: [...l.sections]
        .sort((a, b) => a.sequence - b.sequence)
        .map((s) => ({
          id: s.id,
          type: s.type,
          title: s.title,
          body: s.body ?? "",
          fileName: s.fileName ?? null,
          fileType: s.fileType ?? null,
          fileSize: s.fileSize ?? null,
          options: [...s.options]
            .sort((a, b) => a.sequence - b.sequence)
            .map((o) => ({ id: o.id, text: o.text, isCorrect: o.isCorrect })),
        })),
    }));
}
