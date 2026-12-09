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

import { knowledge, quickPrompts, type KnowledgeEntry } from "./knowledge";
import { courses, type Course } from "@/data/courses";
import { posts } from "@/data/newsletter";
import { upcomingEvents, formatEventDate, type Event } from "@/data/events";
import { matchCasual, matchHowTo, promptsFor } from "@/lib/clairea/howto";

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
  source: "dynamic" | "knowledge" | "fallback" | "ai";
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
export type ReplyContext = {
  events?: Event[];
  /** Who is asking: null for a visitor who isn't logged in. */
  user?: { role: string; name?: string } | null;
  /** Whether online payment (Xendit) is switched on. */
  onlinePay?: boolean;
  /** Clairéa's last answer offered to pass the question to the team. */
  prevEscalated?: boolean;
};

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
  if (!/(events|webinar|workshop|panel|rsvp)/i.test(input)) {
    return null;
  }
  // Avoid clobbering more specific matchers — return only if no course/post hint.
  if (/(course|masterclass|article|field note)/i.test(input)) return null;

  const list = ctx.events ?? upcomingEvents();
  if (!list.length) return null;

  return {
    text: `There ${list.length === 1 ? "is 1 upcoming webinar" : `are ${list.length} upcoming webinars`}, and every one is free. Log in, open the one you want and press "Reserve my seat"; it then shows in My profile → Events.`,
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

/* ─── Small talk ─────────────────────────────────────────────────────── */

/**
 * Greetings, thanks, goodbyes and "what can you do" (Sya, December 2026:
 * "hello" went to the hand-it-to-the-team answer). English and Taglish.
 * A greeting in front of a real question is dropped and the question is
 * answered: "hi, how do I book a call?" gets the booking answer.
 */
const GREETING =
  /^(?:hi+|hello+|helo|hallo|hey+|hiya|yo|hola|greetings|good\s+(?:morning|afternoon|evening|day)|magandang\s+(?:umaga|tanghali|hapon|gabi|araw)|kumusta|kamusta|musta|uy|oi|hoy)\b(?:\s+(?:there|po|clairea|clairéa|everyone|ma'?am|sir))*[\s,.!?~]*/i;

type Small = { test: RegExp; reply: () => ClaireaReply };

const small = (text: string, followups: string[] = quickPrompts): ClaireaReply => ({
  text,
  followups,
  confidence: "high",
  source: "knowledge",
});

const HELP_TEXT =
  "I can tell you about MCPS Consulting and Coach Tina, our services, upcoming events, the Learning Hub, booking an appointment, and paying an invoice. What would you like to know?";

const SMALL_TALK: Small[] = [
  {
    test: /^(?:how\s+are\s+you|how\s+are\s+u|how'?s\s+it\s+going|how\s+do\s+you\s+do|kumusta\s+ka|kamusta\s+ka|musta\s+ka)\b/i,
    reply: () => small("I'm doing well, thank you for asking. How can I help you today?"),
  },
  {
    test: /^(?:thanks?|thank\s+you|thank\s+u|thx|ty|tysm|salamat|maraming\s+salamat|thanks\s+a\s+lot)\b/i,
    reply: () => small("You're welcome! Is there anything else I can help with?"),
  },
  {
    test: /^(?:bye+|goodbye|good\s+bye|see\s+you|see\s+ya|take\s+care|paalam|ingat)\b/i,
    reply: () => small("Thank you for visiting MCPS Consulting. Have a great day!", []),
  },
  {
    test: /^(?:help|help\s+me|what\s+can\s+you\s+(?:help|do)|what\s+do\s+you\s+do\b(?!.*mcps)|how\s+can\s+you\s+help|ano\s+(?:ang\s+)?kaya\s+mo|pa\s*help)/i,
    reply: () => small(HELP_TEXT),
  },
  {
    test: /^(?:who\s+are\s+you|what\s+are\s+you|are\s+you\s+(?:a\s+)?(?:bot|robot|human|real|ai)|sino\s+ka)\b/i,
    reply: () => small(knowledge.find((k) => k.id === "about-clairea")!.answer),
  },
  {
    test: /^(?:ok(?:ay)?|k|cool|nice|great|got\s+it|alright|noted|sige|ayos|good|perfect|awesome)[\s.!]*$/i,
    reply: () => small("Glad to help. Anything else you'd like to know?"),
  },
];

function matchSmallTalk(input: string, ctx: ReplyContext = {}): { reply: ClaireaReply | null; rest: string } {
  const rest = input.replace(GREETING, "").trim();
  const greeted = rest.length < input.trim().length;
  for (const s of SMALL_TALK) {
    if (s.test.test(input.trim()) || s.test.test(rest)) return { reply: s.reply(), rest };
  }
  if (greeted && rest.length === 0) {
    return {
      reply: ctx.user
        ? small(
            `Hello${ctx.user.name ? `, ${ctx.user.name.trim().split(/\s+/)[0]}` : ""}! Welcome back. I can help with booking a call, your courses and certificates, your invoices and receipts, or anything about MCPS.`,
            promptsFor(ctx),
          )
        : small(
            "Hello! I'm Clairéa, MCPS Consulting's virtual assistant. Ask me about our services, Coach Tina, events, signing up or booking an appointment.",
            promptsFor(ctx),
          ),
      rest,
    };
  }
  return { reply: null, rest: rest || input };
}

/* ─── Public API ─────────────────────────────────────────────────────── */

export function composeReply(input: string, ctx: ReplyContext = {}): ClaireaReply {
  const said = input.trim();
  if (!said) return fallbackReply();

  // 0) Greetings and small talk; a greeting before a question is dropped.
  const smallTalk = matchSmallTalk(said, ctx);
  if (smallTalk.reply) return smallTalk.reply;
  const cleaned = smallTalk.rest;

  // 0b) Casual chat, then "how do I…" tasks, answered for who is asking.
  const casual = matchCasual(cleaned, ctx);
  if (casual) return casual;
  const howTo = matchHowTo(cleaned, ctx);
  if (howTo) return howTo;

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
  return fallbackReply(ctx);
}

function fallbackReply(ctx: ReplyContext = {}): ClaireaReply {
  const fb =
    knowledge.find((k) => k.id === "fallback") ?? knowledge[knowledge.length - 1];
  return {
    text: fb.answer,
    // Suggestions for this person, so a miss still leads somewhere.
    followups: promptsFor(ctx),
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
