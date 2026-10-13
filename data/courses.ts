/**
 * Learning Hub catalog. Mirrors Udemy/MasterClass shape so the UI maps
 * cleanly when this is migrated to Supabase + Stripe later.
 */

export type CourseTier = "free" | "premium";
export type CourseLevel = "Beginner" | "Intermediate" | "Advanced";

/**
 * How a course opens (the team's paper, 13 October 2026).
 *   async  self-paced: open any time once it is shared with someone
 *   sync   used in a session: opens with the code the consultant gives
 *          out at that session, which is also the attendee's attendance
 */
export type CourseDelivery = "async" | "sync";

export const DELIVERY_LABEL: Record<CourseDelivery, string> = {
  async: "Asynchronous · self-paced",
  sync: "Synchronous · opens with the session code",
};

export type Course = {
  id: string;
  title: string;
  tagline: string;
  category: CourseCategory;
  tier: CourseTier;
  level: CourseLevel;
  duration: string;     // "3h 24m"
  lessons: number;
  rating: number;       // out of 5
  ratingsCount: number;
  enrolled: number;
  price?: number;       // PHP, for premium
  /** Asynchronous (the default) or synchronous — see CourseDelivery. */
  delivery?: CourseDelivery;
  cover: string;        // background gradient class
  instructor: string;
  highlights: string[];
};

export const courseCategories = [
  "Leadership",
  "Coaching",
  "Communication",
  "Wellbeing",
  "Career",
  "Change & Culture",
] as const;

export type CourseCategory = (typeof courseCategories)[number];

export const courses: Course[] = [
  {
    id: "coach-yourself-first",
    title: "Coach Yourself First",
    tagline: "The self-leadership foundation every leader skips.",
    category: "Coaching",
    tier: "premium",
    level: "Beginner",
    duration: "4h 12m",
    lessons: 18,
    rating: 4.9,
    ratingsCount: 184,
    enrolled: 312,
    price: 2499,
    cover: "from-maroon-800 via-maroon-700 to-maroon-600",
    instructor: "Coach Tina Sioson",
    highlights: [
      "Build a daily self-coaching practice",
      "Map your inner critic",
      "Define your leadership stance",
    ],
  },
  {
    id: "people-first-leadership",
    title: "People-First Leadership",
    tagline: "Lead humans, not headcount. A masterclass on humane high-performance.",
    category: "Leadership",
    tier: "premium",
    level: "Intermediate",
    duration: "6h 30m",
    lessons: 24,
    rating: 4.8,
    ratingsCount: 96,
    enrolled: 218,
    price: 3499,
    cover: "from-maroon-900 via-maroon-800 to-gold-600",
    instructor: "Coach Tina Sioson",
    highlights: [
      "Performance without burnout",
      "Coaching conversations at scale",
      "Build psychological safety",
    ],
  },
  {
    id: "the-feedback-fluency-lab",
    title: "The Feedback Fluency Lab",
    tagline: "Give it. Receive it. Live to lead another day.",
    category: "Communication",
    tier: "premium",
    level: "Intermediate",
    duration: "3h 50m",
    lessons: 16,
    rating: 4.9,
    ratingsCount: 64,
     enrolled: 148,
    price: 1999,
    cover: "from-maroon-900 via-maroon-800 to-maroon-700",
    instructor: "Coach Tina Sioson",
    highlights: [
      "The SBI feedback model, applied",
      "Defusing defensive reactions",
      "Asking for feedback like a pro",
    ],
  },
  {
    id: "career-pivot-clinic",
    title: "Career Pivot Clinic",
    tagline: "A guided 30-day reset for your next chapter.",
    category: "Career",
    tier: "premium",
    level: "Beginner",
    duration: "5h 05m",
    lessons: 20,
    rating: 4.7,
    ratingsCount: 42,
    enrolled: 96,
    price: 2299,
    cover: "from-maroon-700 via-maroon-600 to-cream-300",
    instructor: "Coach Tina Sioson",
    highlights: [
      "Audit your current trajectory",
      "Build a 90-day pivot plan",
      "Network without cringing",
    ],
  },
  {
    id: "rest-as-strategy",
    title: "Rest as Strategy",
    tagline: "Burnout isn't a badge. Recover without quitting.",
    category: "Wellbeing",
    tier: "free",
    level: "Beginner",
    duration: "1h 45m",
    lessons: 9,
    rating: 4.8,
    ratingsCount: 312,
    enrolled: 1240,
    cover: "from-maroon-800 via-maroon-700 to-gold-500",
    instructor: "Coach Tina Sioson",
    highlights: [
      "Spot the early signs of burnout",
      "Energy mapping in 10 min",
      "Boundaries that don't feel cold",
    ],
  },
  {
    id: "culture-thats-real",
    title: "Culture That's Real",
    tagline: "Stop printing values. Start practicing them.",
    category: "Change & Culture",
    tier: "premium",
    level: "Advanced",
    duration: "7h 12m",
    lessons: 28,
    rating: 4.9,
    ratingsCount: 38,
    enrolled: 84,
    price: 3999,
    cover: "from-maroon-900 via-maroon-800 to-maroon-700",
    instructor: "Coach Tina Sioson",
    highlights: [
      "Diagnose your real culture",
      "Rituals that change behavior",
      "Roll out without theater",
    ],
  },
  {
    id: "first-time-manager",
    title: "First-Time Manager",
    tagline: "From individual contributor to humane manager — fast.",
    category: "Leadership",
    tier: "free",
    level: "Beginner",
    duration: "2h 18m",
    lessons: 12,
    rating: 4.7,
    ratingsCount: 480,
    enrolled: 1820,
    cover: "from-maroon-700 via-maroon-800 to-ink-700",
    instructor: "Coach Tina Sioson",
    highlights: [
      "Run your first 1:1",
      "Delegation that develops",
      "Coaching, not directing",
    ],
  },
  {
    id: "high-trust-conversations",
    title: "High-Trust Conversations",
    tagline: "The toolkit for talks you keep avoiding.",
    category: "Communication",
    tier: "free",
    level: "Intermediate",
    duration: "1h 32m",
    lessons: 8,
    rating: 4.8,
    ratingsCount: 218,
    enrolled: 940,
    cover: "from-gold-500 via-maroon-700 to-maroon-900",
    instructor: "Coach Tina Sioson",
    highlights: [
      "The 4-part difficult-talk script",
      "Repair after rupture",
      "Stay grounded under heat",
    ],
  },
];

/**
 * The eight above are also rows in the database's `courses` table —
 * enrolments reference that table, so they have to be — where they sit
 * marked published. Anything that lists console-authored courses must
 * leave these out, or every seeded course shows twice: once from here,
 * and once as an empty "published" copy with no lessons and no ratings.
 */
const SEEDED_IDS = new Set(courses.map((c) => c.id));
export function isSeededCourse(id: string): boolean {
  return SEEDED_IDS.has(id);
}
