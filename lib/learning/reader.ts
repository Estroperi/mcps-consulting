import type { ManagedCourse } from "@/lib/db/store";
import type { ReaderLesson } from "@/components/learning/LessonReader";

/**
 * A console-built course's lessons in the shape the lesson reader shows:
 * every section in order, without any file's bytes (those are fetched by
 * link when the learner opens the file).
 *
 * `answers: false` is the learner's copy: which option is right is left
 * out, so it can't be read from the page; the server checks each answer
 * (app/api/learning/answer). The Consultant's preview keeps them.
 */
export function readerLessons(course: ManagedCourse, opts: { answers?: boolean } = {}): ReaderLesson[] {
  const withAnswers = opts.answers ?? true;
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
          answerable: s.type === "multiplechoice" && s.options.some((o) => o.isCorrect),
          options: [...s.options]
            .sort((a, b) => a.sequence - b.sequence)
            .map((o) => ({ id: o.id, text: o.text, isCorrect: withAnswers ? o.isCorrect : false })),
        })),
    }));
}

/**
 * The questions a learner must answer correctly before a lesson counts as
 * done: its multiple-choice sections that have a right option set. A
 * question the Consultant left without a right answer can't be answered
 * correctly, so it doesn't block anyone.
 */
export function lessonQuestions(
  course: ManagedCourse,
  lessonTitle: string,
): Array<{ sectionId: string; correct: Set<string> }> {
  const lesson = course.lessons.find((l) => l.title === lessonTitle);
  if (!lesson) return [];
  return lesson.sections
    .filter((s) => s.type === "multiplechoice" && s.options.some((o) => o.isCorrect))
    .map((s) => ({ sectionId: s.id, correct: new Set(s.options.filter((o) => o.isCorrect).map((o) => o.id)) }));
}

/** Is this option a right answer to this question, anywhere in the course? */
export function isRightAnswer(course: ManagedCourse, sectionId: string, optionId: string): boolean | null {
  for (const l of course.lessons) {
    const s = l.sections.find((x) => x.id === sectionId);
    if (!s || s.type !== "multiplechoice") continue;
    const o = s.options.find((x) => x.id === optionId);
    return o ? o.isCorrect : null;
  }
  return null;
}
