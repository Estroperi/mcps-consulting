/**
 * Per-course curriculum (lesson breakdown).
 *
 * Kept separate from courses.ts so the catalog stays compact and the lesson
 * lists can grow independently. Will become a `lessons` table in Supabase
 * when premium video assets are added.
 */

export type Lesson = {
  title: string;
  duration: string;
  preview?: boolean;
};

export type Curriculum = {
  course_id: string;
  modules: { title: string; lessons: Lesson[] }[];
};

export const curricula: Curriculum[] = [
  {
    course_id: "people-first-leadership",
    modules: [
      {
        title: "Foundations",
        lessons: [
          { title: "Why people-first ≠ soft", duration: "12:30", preview: true },
          { title: "The two stances every leader switches between", duration: "14:05" },
          { title: "Naming what your team needs from you", duration: "9:48" },
        ],
      },
      {
        title: "Coaching conversations at scale",
        lessons: [
          { title: "The four-part conversation script", duration: "18:22" },
          { title: "Asking better questions, on demand", duration: "13:45" },
          { title: "Handling defensive reactions", duration: "16:08" },
          { title: "Practice: a difficult talk, three takes", duration: "21:15" },
        ],
      },
      {
        title: "Performance without burnout",
        lessons: [
          { title: "Energy mapping for managers", duration: "10:30" },
          { title: "Sustainable performance rhythms", duration: "15:50" },
          { title: "Recovery as a leadership lever", duration: "12:18" },
        ],
      },
      {
        title: "Field assignments",
        lessons: [
          { title: "30-day implementation plan", duration: "8:40" },
          { title: "Manager-as-coach toolkit", duration: "11:20" },
          { title: "Wrap-up: your leadership stance", duration: "9:55" },
        ],
      },
    ],
  },
  {
    course_id: "coach-yourself-first",
    modules: [
      {
        title: "Self-leadership basics",
        lessons: [
          { title: "Why self-coaching is the foundation", duration: "10:00", preview: true },
          { title: "The daily self-check practice", duration: "8:30" },
        ],
      },
      {
        title: "Map your inner critic",
        lessons: [
          { title: "Spot the critic's voice", duration: "11:45" },
          { title: "Reframe without suppressing", duration: "12:20" },
        ],
      },
      {
        title: "Your stance",
        lessons: [
          { title: "What kind of leader are you becoming?", duration: "13:50" },
          { title: "Closing reflection", duration: "6:10" },
        ],
      },
    ],
  },
  {
    course_id: "the-feedback-fluency-lab",
    modules: [
      {
        title: "Why feedback fails",
        lessons: [
          { title: "The sandwich problem", duration: "8:15", preview: true },
          { title: "Feedback as care, not control", duration: "10:40" },
        ],
      },
      {
        title: "Give it",
        lessons: [
          { title: "The SBI model in practice", duration: "14:30" },
          { title: "Defusing defensive reactions", duration: "13:55" },
        ],
      },
      {
        title: "Receive it",
        lessons: [
          { title: "Asking for feedback like a pro", duration: "11:00" },
          { title: "Turning feedback into action", duration: "9:25" },
        ],
      },
    ],
  },
  {
    course_id: "career-pivot-clinic",
    modules: [
      {
        title: "Audit",
        lessons: [
          { title: "Where you actually are", duration: "9:30", preview: true },
          { title: "Naming what's not working", duration: "11:10" },
        ],
      },
      {
        title: "Plan",
        lessons: [
          { title: "Build your 90-day pivot map", duration: "15:20" },
          { title: "Skills to build vs. skills to use", duration: "12:00" },
        ],
      },
      {
        title: "Move",
        lessons: [
          { title: "Network without cringing", duration: "13:45" },
          { title: "Interview as conversation", duration: "10:55" },
        ],
      },
    ],
  },
  {
    course_id: "rest-as-strategy",
    modules: [
      {
        title: "The case for rest",
        lessons: [
          { title: "Burnout isn't a badge", duration: "9:00", preview: true },
          { title: "Energy mapping in 10 min", duration: "6:30" },
        ],
      },
      {
        title: "Build the practice",
        lessons: [
          { title: "Boundaries that don't feel cold", duration: "10:20" },
          { title: "A weekly recovery rhythm", duration: "8:45" },
        ],
      },
    ],
  },
  {
    course_id: "culture-thats-real",
    modules: [
      {
        title: "Diagnose",
        lessons: [
          { title: "Stop printing values", duration: "9:50", preview: true },
          { title: "What your team actually believes", duration: "13:00" },
          { title: "Three diagnostic questions", duration: "11:25" },
        ],
      },
      {
        title: "Design",
        lessons: [
          { title: "Rituals that change behavior", duration: "15:40" },
          { title: "Symbolic leadership in plain sight", duration: "12:30" },
        ],
      },
      {
        title: "Roll out",
        lessons: [
          { title: "Without the theater", duration: "14:00" },
          { title: "Measure what matters", duration: "10:15" },
        ],
      },
    ],
  },
  {
    course_id: "first-time-manager",
    modules: [
      {
        title: "First 30 days",
        lessons: [
          { title: "Your first 1:1", duration: "8:30", preview: true },
          { title: "Inheriting a team", duration: "9:50" },
        ],
      },
      {
        title: "The basics",
        lessons: [
          { title: "Delegation that develops", duration: "12:00" },
          { title: "Coaching, not directing", duration: "10:45" },
        ],
      },
    ],
  },
  {
    course_id: "high-trust-conversations",
    modules: [
      {
        title: "Set up",
        lessons: [
          { title: "Frame the talk before you start", duration: "7:20", preview: true },
          { title: "The four-part script", duration: "10:00" },
        ],
      },
      {
        title: "Repair",
        lessons: [
          { title: "After rupture, what?", duration: "9:40" },
          { title: "Stay grounded under heat", duration: "8:30" },
        ],
      },
    ],
  },
];

export function getCurriculum(courseId: string): Curriculum | undefined {
  return curricula.find((c) => c.course_id === courseId);
}
