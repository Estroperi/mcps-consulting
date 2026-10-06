/**
 * Clairéa intent engine.
 *
 * Two layers, in priority order:
 *
 *   1. Dynamic intent matchers — recognize specific kinds of queries and
 *      ground answers in the current site state (courses, posts). These
 *      handle "who is the Learning Hub for", "what's the latest article",
 *      "any course on feedback?", etc., without needing an LLM.
 *
 *   2. Static knowledge base (knowledge.ts) — keyword/topic matching
 *      for the long tail of FAQ-style questions.
 *
 * When `ANTHROPIC_API_KEY` is set, the route handler can layer an LLM
 * call on top, but the rules below are always the safety net.
 */

import { knowledge, type KnowledgeEntry } from "./knowledge";
import { courses, type Course } from "@/data/courses";
import { posts } from "@/data/newsletter";
import { upcomingEvents, formatEventDate, type Event } from "@/data/events";

/* ─── Tokenization ───────────────────────────────────────────────────── */

const STOPWORDS = new Set([
  "a", "an", "the", "is", "am", "are", "was", "were", "be", "been", "being",
  "to", "of", "in", "on", "for", "with", "and", "or", "but", "as", "at",
  "by", "from", "do", "does", "did", "have", "has", "had", "i", "me", "my",
  "you", "your", "we", "us", "our", "it", "this", "that", "these", "those",
  "what", "how", "why", "when", "where", "tell", "say", "explain", "give",
  "show", "please", "can", "could", "would", "should", "will", "shall",
  "about", "more", "some", "any", "thing", "things",
]);

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/* ─── Reply shape ────────────────────────────────────────────────────── */

export type ClaireaReply = {
  text: string;
  followups: string[];
  cta?: { label: string; href: string };
  /** Optional richer cards Clairéa can render in the widget. */
  recommendations?: Array<{
    kind: "course" | "post" | "page";
    title: string;
    href: string;
    sub?: string;
    badge?: string;
  }>;
  confidence: "high" | "medium" | "low";
  source: "dynamic" | "knowledge" | "fallback";
  /**
   * Set when Clairéa has run out of answer and the question should go to
   * a person. The widget turns this into the offer to file an inquiry,
   * carrying the conversation with it.
   *
   * Only the fallback sets it. A low-confidence *answer* is still an
   * answer, and offering to escalate on top of one reads as though the
   * bot doesn't trust what it just said.
   */
  escalate?: boolean;
};

/* ─── Dynamic matchers ───────────────────────────────────────────────── */

/**
 * What a reply can be grounded in beyond the static catalog. The route
 * fills it from the store — the events that are open right now, posted
 * from the console included — and anything left out falls back to the
 * seeded data.
 */
export type ReplyContext = { events?: Event[] };

type Matcher = (input: string, tokens: Set<string>, ctx: ReplyContext) => ClaireaReply | null;

/**
 * Free courses, premium prices, buying a course: the Learning Hub stopped
 * selling courses in the client's review of 3 October 2026. A course is
 * shared with the teams of companies Coach Tina has a project with, so any
 * question about price or access gets that answer.
 */
const matchHubAccess: Matcher = (input) => {
  const aboutAccess =
    /(free|premium|paid|price|cost|how much|buy|purchase|enrol|enroll|access|join|sign up for|gratis|libreng)/i.test(input);
  if (!aboutAccess || !mentions(input, ["course", "lesson", "learn", "masterclass", "learning hub"])) return null;
  return {
    text: "The Learning Hub isn't sold course by course: it's for the teams of companies working with Coach Tina. When your company has a project with MCPS Consulting, her team shares courses with everyone on the project's roster. Log in with the email your company registered, then open My profile → Learning Hub to see yours.",
    followups: ["How do I book a call?", "What does MCPS do?", "Tell me about Coach Tina"],
    cta: { label: "Open the Learning Hub", href: "/dashboard/courses" },
    confidence: "high",
    source: "dynamic",
  };
};

const matchNextEvent: Matcher = (input, _tokens, ctx) => {
  if (!/(next event|upcoming event|free event|free webinar|next webinar|when.*webinar|when.*workshop)/i.test(input)) {
    return null;
  }
  const list = ctx.events ?? upcomingEvents();
  if (!list.length) return null;

  const headline = list[0];

  return {
    text: `The next webinar is "${headline.title}" on ${formatEventDate(headline.starts_at)}. It's free — every one of them is.`,
    followups: [
      "Show me all events",
      "How does registration work?",
      "Who is the Learning Hub for?",
    ],
    cta: { label: "See the event", href: `/events/${headline.slug}` },
    recommendations: list.slice(0, 4).map((e) => eventToRec(e)),
    confidence: "high",
    source: "dynamic",
  };
};

const matchAllEvents: Matcher = (input, _tokens, ctx) => {
  if (!/(events|webinar|workshop|training|panel|register|rsvp)/i.test(input)) {
    return null;
  }
  // Avoid clobbering more specific matchers — return only if no course/post hint.
  if (/(course|masterclass|article|field note)/i.test(input)) return null;

  const list = ctx.events ?? upcomingEvents();
  if (!list.length) return null;

  return {
    text: `We've got ${list.length} upcoming session${list.length === 1 ? "" : "s"}. One-click registration, automated email confirmations, and a 24h reminder before each.`,
    followups: [
      "Who is the Learning Hub for?",
      "When's the next one?",
      "How do I register?",
    ],
    cta: { label: "Browse events", href: "/events" },
    recommendations: list.slice(0, 4).map((e) => eventToRec(e)),
    confidence: "high",
    source: "dynamic",
  };
};

function eventToRec(e: Event) {
  return {
    kind: "page" as const,
    title: e.title,
    href: `/events/${e.slug}`,
    sub: `${formatEventDate(e.starts_at)} · ${e.location}`,
    badge: "Free webinar",
  };
}

const matchTopicalCourse: Matcher = (input) => {
  // Don't try to match courses for queries that are clearly about people /
  // company facts — let the static knowledge layer handle those.
  if (/(coach tina|tina sioson|founder|who is|her bio|credentials|cert|her email|phone|mission|vision|core values|values)/i.test(input)) {
    return null;
  }
  // Need an explicit course-y intent to fire (otherwise "feedback" or "leadership"
  // alone would always recommend courses, even when the user is asking about
  // services or about Coach Tina).
  if (!/(course|masterclass|lesson|learn|study|video|free|premium|enroll)/i.test(input)) {
    return null;
  }

  const list = rankCourses(input);
  if (list.length === 0) return null;

  const top = list.slice(0, 3);
  return courseRecsReply(
    `Here's what I'd point you at — ranked by how well it matches what you asked.`,
    top,
    ["Browse all courses", "Who is the Learning Hub for?", "Tell me about Coach Tina"],
  );
};

const matchLatestPost: Matcher = (input) => {
  if (!/(latest|new|recent|just published|newsletter|article|essay|field note)/i.test(input)) {
    return null;
  }

  const list = [...posts].sort(
    (a, b) =>
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime(),
  );
  const featured = list.find((p) => p.featured) ?? list[0];

  return {
    text: `The latest field note is "${featured.title}". ${featured.excerpt}`,
    followups: ["Show me more articles", "What categories do you write on?", "How do I subscribe?"],
    cta: { label: "Read the article", href: `/newsletter/${featured.slug}` },
    recommendations: list.slice(0, 3).map((p) => ({
      kind: "post" as const,
      title: p.title,
      href: `/newsletter/${p.slug}`,
      sub: `${p.category} · ${p.readMinutes} min read`,
    })),
    confidence: "high",
    source: "dynamic",
  };
};

const matchTopicalPost: Matcher = (input) => {
  // Skip when the query is clearly about people / company facts.
  if (/(coach tina|tina sioson|founder|who is|her bio|credentials|certif|her email|phone|mission|vision|core values|values|location|where are you)/i.test(input)) {
    return null;
  }
  // Need a writing-y intent to fire; otherwise generic words like "feedback"
  // would always recommend articles.
  if (!/(article|read|essay|post|blog|newsletter|field note)/i.test(input)) {
    return null;
  }

  const list = rankPosts(input);
  if (list.length === 0) return null;

  const top = list.slice(0, 3);
  return {
    text: `Here are the field notes that match closest to that.`,
    followups: ["Show me the latest", "How do I subscribe?", "Browse by topic"],
    recommendations: top.map((p) => ({
      kind: "post" as const,
      title: p.title,
      href: `/newsletter/${p.slug}`,
      sub: `${p.category} · ${p.readMinutes} min read`,
    })),
    confidence: top[0] ? "high" : "medium",
    source: "dynamic",
  };
};

const dynamicMatchers: Matcher[] = [
  matchNextEvent,
  matchHubAccess,
  matchLatestPost,
  matchAllEvents,
  matchTopicalCourse,
  matchTopicalPost,
];

/* ─── Static knowledge matcher ──────────────────────────────────────── */

function score(input: string, entry: KnowledgeEntry): number {
  const inputTokens = tokenize(input);
  if (!inputTokens.length) return 0;

  let s = 0;
  for (const t of entry.triggers) {
    if (input.toLowerCase().includes(t)) s += 4;
  }
  const triggerTokens = entry.triggers.flatMap(tokenize);
  for (const tok of inputTokens) {
    if (triggerTokens.includes(tok)) s += 1.5;
  }
  if (input.toLowerCase().includes(entry.topic.toLowerCase())) s += 2;
  return s;
}

function matchKnowledge(input: string): ClaireaReply | null {
  const ranked = knowledge
    .filter((k) => k.id !== "fallback")
    .map((entry) => ({ entry, s: score(input, entry) }))
    .sort((a, b) => b.s - a.s);

  const top = ranked[0];
  if (!top || top.s < 1.5) return null;

  return {
    text: top.entry.answer,
    followups: top.entry.followups ?? [],
    cta: top.entry.cta,
    confidence: top.s >= 5 ? "high" : top.s >= 3 ? "medium" : "low",
    source: "knowledge",
  };
}

/* ─── Public API ─────────────────────────────────────────────────────── */

export function composeReply(input: string, ctx: ReplyContext = {}): ClaireaReply {
  const cleaned = input.trim();
  if (!cleaned) return fallbackReply();

  const tokens = new Set(tokenize(cleaned));

  // 1) Dynamic: anything grounded in current site state.
  for (const m of dynamicMatchers) {
    const r = m(cleaned, tokens, ctx);
    if (r) return r;
  }

  // 2) Static knowledge.
  const k = matchKnowledge(cleaned);
  if (k) return k;

  // 3) Fallback.
  return fallbackReply();
}

function fallbackReply(): ClaireaReply {
  const fb =
    knowledge.find((k) => k.id === "fallback") ?? knowledge[knowledge.length - 1];
  return {
    text: fb.answer,
    followups: fb.followups ?? [],
    cta: fb.cta,
    confidence: "low",
    source: "fallback",
    escalate: true,
  };
}

/* ─── helpers ────────────────────────────────────────────────────────── */

function mentions(input: string, words: string[]): boolean {
  const lower = input.toLowerCase();
  return words.some((w) => lower.includes(w));
}

function rankCourses(input: string): Course[] {
  const tokens = tokenize(input);
  if (!tokens.length) return [];
  const scored = courses.map((c) => {
    const hay = [
      c.title,
      c.tagline,
      c.category,
      c.level,
      ...c.highlights,
    ]
      .join(" ")
      .toLowerCase();
    let s = 0;
    for (const t of tokens) if (hay.includes(t)) s += 1;
    if (hay.includes(input.toLowerCase())) s += 3;
    return { c, s };
  });
  return scored
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.c);
}

function rankPosts(input: string) {
  const tokens = tokenize(input);
  if (!tokens.length) return [];
  const scored = posts.map((p) => {
    const hay = [p.title, p.excerpt, p.category, ...p.tags]
      .join(" ")
      .toLowerCase();
    let s = 0;
    for (const t of tokens) if (hay.includes(t)) s += 1;
    return { p, s };
  });
  return scored
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.p);
}

function courseRecsReply(
  text: string,
  list: Course[],
  followups: string[],
): ClaireaReply {
  return {
    text,
    followups,
    recommendations: list.slice(0, 4).map((c) => ({
      kind: "course" as const,
      title: c.title,
      href: `/learning-hub/${c.id}`,
      // No price or tier: courses are shared through client projects.
      sub: `${c.category} · ${c.duration}`,
    })),
    confidence: list.length > 0 ? "high" : "low",
    source: "dynamic",
  };
}

/* ─── Backwards-compat shim (older imports) ─────────────────────────── */

export type ClaireaMatch = {
  entry: KnowledgeEntry;
  confidence: ClaireaReply["confidence"];
  matchedScore: number;
};

export function matchIntent(input: string): ClaireaMatch {
  const reply = composeReply(input);
  // Best effort: pick the first knowledge entry whose answer matches.
  const entry =
    knowledge.find((k) => k.answer === reply.text) ??
    knowledge[knowledge.length - 1];
  return { entry, confidence: reply.confidence, matchedScore: 0 };
}
