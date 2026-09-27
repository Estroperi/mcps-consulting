/**
 * Newsletter / posts feed. Replaces the original "Hiring" module per the
 * client's directive — MCPS publishes here instead of recruiting.
 */

export type PostCategory =
  | "Field Notes"
  | "Coaching"
  | "Leadership"
  | "Culture"
  | "Wellbeing"
  | "Announcements";

export type Post = {
  slug: string;
  title: string;
  excerpt: string;
  category: PostCategory;
  publishedAt: string; // ISO
  readMinutes: number;
  author: string;
  tags: string[];
  featured?: boolean;
};

export type PostWithBody = Post & { body: string[] };

export const posts: Post[] = [
  {
    slug: "the-quiet-collapse-of-engagement",
    title: "The quiet collapse of engagement (and what to do this quarter)",
    excerpt:
      "We're not seeing loud quitting. We're seeing tired, polite withdrawal. Here's how to notice it before exit interviews do.",
    category: "Field Notes",
    publishedAt: "2026-07-28",
    readMinutes: 7,
    author: "Coach Tina Sioson",
    tags: ["engagement", "burnout", "manager toolkit"],
    featured: true,
  },
  {
    slug: "feedback-isnt-a-sandwich",
    title: "Feedback isn't a sandwich. It's a conversation.",
    excerpt:
      "Why the praise-critique-praise model fails — and the four-part script we teach instead.",
    category: "Coaching",
    publishedAt: "2026-07-21",
    readMinutes: 5,
    author: "Coach Tina Sioson",
    tags: ["feedback", "communication"],
  },
  {
    slug: "the-org-design-question-we-keep-asking",
    title: "The org design question we keep asking",
    excerpt:
      "Before redrawing boxes, ask this one question. We've used it for the last 30 OD engagements — it shortcuts months of debate.",
    category: "Leadership",
    publishedAt: "2026-07-14",
    readMinutes: 6,
    author: "Coach Tina Sioson",
    tags: ["org design", "strategy"],
  },
  {
    slug: "what-coaching-actually-feels-like",
    title: "What coaching actually feels like, from inside the chair",
    excerpt:
      "Five things first-time coachees consistently say after session three. Useful if you're considering one.",
    category: "Coaching",
    publishedAt: "2026-07-07",
    readMinutes: 4,
    author: "Coach Tina Sioson",
    tags: ["executive coaching"],
  },
  {
    slug: "we-redesigned-our-website",
    title: "We redesigned our website — here's why",
    excerpt:
      "Our work has outgrown a Linktree. The new site brings together everything we do: programs, courses, scheduling, and writing.",
    category: "Announcements",
    publishedAt: "2026-06-30",
    readMinutes: 3,
    author: "MCPS Team",
    tags: ["studio"],
  },
  {
    slug: "rest-isnt-a-reward",
    title: "Rest isn't a reward you earn. It's a strategy you run.",
    excerpt:
      "Why the recovery conversation has to come before the resilience training, not after.",
    category: "Wellbeing",
    publishedAt: "2026-06-23",
    readMinutes: 5,
    author: "Coach Tina Sioson",
    tags: ["wellbeing", "burnout"],
  },
  {
    slug: "the-2026-leadership-rituals",
    title: "Six leadership rituals to start in 2026",
    excerpt:
      "Small, repeatable practices that compound — built from what we saw working in last year's engagements.",
    category: "Leadership",
    publishedAt: "2026-06-16",
    readMinutes: 8,
    author: "Coach Tina Sioson",
    tags: ["habits", "leadership"],
  },
  {
    slug: "culture-isnt-a-poster",
    title: "Culture isn't a poster on the wall",
    excerpt:
      "Three diagnostic questions to surface what your team actually believes about how to succeed here.",
    category: "Culture",
    publishedAt: "2026-06-09",
    readMinutes: 6,
    author: "Coach Tina Sioson",
    tags: ["culture", "diagnostic"],
  },
];

export const newsletterTopics: PostCategory[] = [
  "Field Notes",
  "Coaching",
  "Leadership",
  "Culture",
  "Wellbeing",
  "Announcements",
];

/**
 * Article bodies — kept separate so the index list can stay small.
 * In production these become rows in the `posts` Supabase table with
 * a `body` markdown column.
 */
export const postBodies: Record<string, string[]> = {
  "the-quiet-collapse-of-engagement": [
    "Three years ago, the engagement story in our engagements was loud quitting. Today it's quieter, and frankly, scarier. We're seeing tired, polite withdrawal — people who still show up, deliver enough, and have stopped reaching for more.",
    "It doesn't surface in the engagement survey because the questions don't quite catch it. It surfaces in conversations where high performers say things like, 'I'm fine.' That phrase, repeated by your top quartile, is the first signal.",
    "What to do this quarter: get five managers to run the same one-question check-in. 'On a scale of 1–10, how energized do you feel about the next 90 days?' Then ask why. Don't fix it in the moment — just listen and pattern-match across the team.",
    "If three or more land below a 6, you have data. Bring it to your leadership offsite, name what you're seeing, and resist the urge to launch a program. The fix is usually less work, not more wellness.",
    "Engagement, in our experience, doesn't recover from initiatives. It recovers from leaders who admit they've been driving too hard and adjust the cadence. That admission is hard. It's also what shifts the team back into trust.",
  ],
  "feedback-isnt-a-sandwich": [
    "The praise-critique-praise model is everywhere because it feels safe. It also doesn't work. People hear the praise as setup, the critique as the real message, and then the second praise as cleanup. The signal-to-noise ratio is brutal.",
    "What we teach instead is a four-part script: situation, behavior, impact, ask. SBIA. Each part is short. None of it is wrapped in compliment.",
    "'Yesterday's call with the client. When you cut Maya off twice. They later said the meeting felt rushed. Going forward, can we agree that you'll wait for full sentences before responding?'",
    "Notice what's missing. There's no opener about how much you appreciate the person. There's no closer about how much you believe in them. The respect lives in the directness — in trusting them to handle a real conversation.",
    "It feels uncomfortable the first three times you do it. By the tenth, you wonder how you ever did it any other way.",
  ],
  "the-org-design-question-we-keep-asking": [
    "Before redrawing org boxes, we ask one question: 'What decision is currently slow that this redesign is supposed to make fast?'",
    "If the team can't name a decision, we don't redesign yet. We sit with the discomfort. Most org redesigns are a response to vague unease, not a real bottleneck — and they create more unease than they solve.",
    "When the team can name the decision (e.g., 'pricing changes take six weeks because four people have to weigh in'), the redesign becomes obvious and small. You don't need to redraw the whole tree. You need to push that one decision down by one level.",
    "We've used this question for the last 30 OD engagements. Nine times out of ten, it shrinks the scope of the redesign by 70%.",
  ],
  "what-coaching-actually-feels-like": [
    "First-time coachees, after session three, consistently say five things. Each one is its own small revelation.",
    "One: 'I didn't expect to talk this much.' Coaching isn't advice. It's structured space — the coach asks better questions than you'd ask yourself.",
    "Two: 'I keep noticing things between sessions.' Once a question lands, it doesn't leave. Coaching extends past the hour.",
    "Three: 'I'm exhausted after the call.' Real reflection is metabolically expensive. That's a feature, not a bug.",
    "Four: 'I had to face something I'd been avoiding.' By session three, most clients hit a soft confrontation with themselves. The coach holds the space; the client does the work.",
    "Five: 'I'm seeing my team differently.' How you treat yourself is how you treat the people you lead. Coach yourself first — your team gets the dividend.",
  ],
  "we-redesigned-our-website": [
    "After eleven years, our online presence had outgrown a Linktree. Programs were scattered across email threads. Courses lived on Spotify and YouTube. Our portfolio was inside two PDFs.",
    "This site brings everything together: services, courses, scheduling, and writing — under one roof, for the first time.",
    "We're treating it as a real product, not a brochure. New courses every month. Field notes every other Friday. Booking that actually works in 30 seconds. And eventually a client portal where past engagements live as warm assets, not cold archives.",
    "Thanks for being here. Tell us what's broken. We'd rather fix it than pretend.",
  ],
  "rest-isnt-a-reward": [
    "Rest isn't a reward you earn. It's a strategy you run. We say that in nearly every wellbeing engagement, and we mean it literally.",
    "If you only rest after you've burned out, your rest is recovery, not maintenance. Recovery is more expensive than maintenance, every time.",
    "What we recommend: build the recovery into the calendar before the work pushes back. Reserve 90 minutes a week that nobody — not your team, not your boss, not your inbox — gets. Use it for whatever recharges you, including nothing.",
    "When the work pushes against that 90 minutes, it's a signal, not an exception. Move things around the rest, not the other way around. Treat recovery the way the best athletes do: as part of the training, not a break from it.",
  ],
  "the-2026-leadership-rituals": [
    "Six small leadership rituals from this year's engagements. Each takes under 15 minutes. Each compounds.",
    "1. Monday rhythm. A 10-minute solo review: what's the one thing this week that, if done well, makes everything else easier?",
    "2. The friction note. After every meeting, jot one sentence: what slowed us down? Pattern these over a quarter — the bottleneck reveals itself.",
    "3. Five-minute 1:1 prep. Before each 1:1, write down one observation, one question, one ask. Stop preparing in the meeting.",
    "4. Friday gratitude DM. One specific thank-you, one specific colleague, every Friday. Cheap, sincere, weirdly effective.",
    "5. Quarterly stop-doing list. As long as your start-doing list. Most leaders have an addition problem.",
    "6. Annual review of energy, not output. Look back at the year and ask: what energized me, what depleted me? Plan next year accordingly.",
  ],
  "culture-isnt-a-poster": [
    "Culture isn't what's on the poster. Culture is what your team actually believes about how to succeed here.",
    "Three diagnostic questions to surface that:",
    "First: 'When two of our values conflict, which one wins?' Most companies have values that look mutually compatible on the wall. They aren't, in practice. The lived hierarchy is the real culture.",
    "Second: 'What does someone do here to get promoted that nobody would write down?' Behavior over speeches. The unspoken rules are the loudest.",
    "Third: 'What's an opinion you'd never say in the all-hands?' If your team has a long answer, your culture is performing safety, not practicing it.",
    "Run all three with five people privately. Compare answers. The pattern is your culture diagnostic — and your roadmap for what to change.",
  ],
};

export function getPost(slug: string): PostWithBody | undefined {
  const meta = posts.find((p) => p.slug === slug);
  if (!meta) return undefined;
  return { ...meta, body: postBodies[slug] ?? [] };
}
