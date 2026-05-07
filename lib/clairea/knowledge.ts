/**
 * Clairéa's training corpus.
 *
 * This file is the single source of truth Clairéa uses to answer visitor
 * questions. Keep entries short, voice-on-brand (warm, candid, no hype),
 * and grounded in the project documentation. Anything you don't want
 * Clairéa to invent should live here as fact.
 *
 * When we move to a managed LLM later, this same array gets serialized
 * into the system prompt — so writing high-quality facts here is the most
 * important investment in chatbot quality.
 */

export type KnowledgeEntry = {
  id: string;
  topic: string;
  /** Short keywords used by the lightweight intent matcher. */
  triggers: string[];
  /** Authoritative answer. Markdown-lite supported (paragraphs, links). */
  answer: string;
  /** Optional follow-up suggestions Clairéa can offer. */
  followups?: string[];
  /** Optional related navigation target. */
  cta?: { label: string; href: string };
};

export const knowledge: KnowledgeEntry[] = [
  {
    id: "what-is-mcps",
    topic: "About MCPS",
    triggers: [
      "what is mcps", "who are you", "about mcps", "tell me about", "company",
      "mcps consulting", "what do you do", "who is mcps",
    ],
    answer:
      "MCPS Consulting is a small HR & Organizational Development firm based in Antipolo, Philippines. We do executive coaching, corporate training, and OD programs — founded by Coach Tina Sioson. We're deliberately small so the depth of every engagement stays high.",
    followups: ["What services do you offer?", "Who is Coach Tina?", "Where are you based?"],
    cta: { label: "Read our story", href: "/about" },
  },
  {
    id: "founder",
    topic: "Coach Tina",
    triggers: [
      "coach tina", "tina sioson", "founder", "who is the coach", "tina", "sioson",
    ],
    answer:
      "Coach Tina Sioson is the founder of MCPS. She's an ICF Professional Certified Coach (PCC), Hogan-certified assessor, and has spent 20+ years inside HR and OD before going independent. She's also the voice you'll hear across our YouTube, Spotify, and TikTok.",
    followups: ["What credentials does she hold?", "Can I book her?", "Does she speak at events?"],
    cta: { label: "Meet Coach Tina", href: "/about" },
  },
  {
    id: "services-overview",
    topic: "Services",
    triggers: [
      "services", "offerings", "what do you offer", "programs", "what can you do",
      "engagements",
    ],
    answer:
      "We have six service lines: Executive & Leadership Coaching, Corporate Training & Workshops, Organizational Development, Wellbeing & Resilience, Performance Systems, and Keynotes & Speaking. Every program is custom-shaped — never off-the-shelf.",
    followups: ["Tell me about coaching", "What about training?", "How do you scope a project?"],
    cta: { label: "See all services", href: "/services" },
  },
  {
    id: "coaching",
    topic: "Executive coaching",
    triggers: ["coaching", "1:1", "one on one", "executive coaching", "leadership coaching"],
    answer:
      "Our 1:1 coaching is for senior leaders navigating transition, complexity, or growth. Engagements typically run 6–10 sessions over 3–6 months. ICF-credentialed, results-anchored, and confidential.",
    followups: ["How much does coaching cost?", "How do I get started?"],
    cta: { label: "Book a discovery call", href: "/schedule" },
  },
  {
    id: "training",
    topic: "Corporate training",
    triggers: ["training", "workshop", "facilitation", "session", "team training"],
    answer:
      "We design custom training around leadership, communication, change, and team dynamics. Every program is built around your context — we'll diagnose first, then design. Sessions can run virtually or face-to-face across the Philippines.",
    followups: ["Do you do leadership workshops?", "How long is a typical engagement?"],
    cta: { label: "Discuss a program", href: "/schedule" },
  },
  {
    id: "od",
    topic: "Organizational development",
    triggers: ["org", "organizational", "od", "culture", "redesign", "change management"],
    answer:
      "Our OD work covers diagnostics, culture design, org structure, and change management. We're known for asking the question your team has been dancing around — usually within the first session.",
    cta: { label: "Talk OD with us", href: "/services#organizational-development" },
  },
  {
    id: "learning-hub",
    topic: "Learning Hub",
    triggers: [
      "learning hub", "courses", "masterclass", "online course", "lessons", "videos",
      "study", "learn",
    ],
    answer:
      "The Learning Hub has eight courses across Leadership, Coaching, Communication, Wellbeing, Career, and Culture & Change — some free, some premium. Every course is built to be done in 1–6 hours so working leaders can actually finish them.",
    followups: ["What's free?", "Show me leadership courses", "How does the AI search work?"],
    cta: { label: "Browse the catalog", href: "/learning-hub" },
  },
  {
    id: "free-courses",
    topic: "Free courses",
    triggers: ["free", "freebie", "free course", "no charge", "trial"],
    answer:
      "We have three free starting points right now: 'Rest as Strategy', 'First-Time Manager', and 'High-Trust Conversations'. They're full courses, not teasers — start anywhere.",
    cta: { label: "Open free courses", href: "/learning-hub?tier=free" },
  },
  {
    id: "premium-courses",
    topic: "Premium masterclasses",
    triggers: ["premium", "paid", "masterclass", "subscription", "buy a course"],
    answer:
      "Premium masterclasses run between ₱1,999 and ₱3,999. They're deeper, multi-hour programs with applied exercises. Lifetime access once you enroll. We accept GCash and PayMaya at checkout.",
    cta: { label: "Browse masterclasses", href: "/learning-hub?tier=premium" },
  },
  {
    id: "scheduling",
    topic: "Booking a call",
    triggers: [
      "book", "schedule", "appointment", "call", "consultation", "discovery",
      "meeting", "reserve",
    ],
    answer:
      "Pick any weekday on the schedule page — slots are 30 minutes, free, and there's no pitch. We'll listen first and point you to the right next step. The full calendar lives at /schedule.",
    cta: { label: "Open the calendar", href: "/schedule" },
  },
  {
    id: "newsletter",
    topic: "Newsletter",
    triggers: ["newsletter", "blog", "writing", "articles", "field notes", "subscribe"],
    answer:
      "We publish every other Friday. Short, useful, no fluff. You'll find essays on coaching, leadership, culture, and wellbeing — all written from real engagements.",
    followups: ["How do I subscribe?", "What categories do you write on?"],
    cta: { label: "Read the latest", href: "/newsletter" },
  },
  {
    id: "events",
    topic: "Events",
    triggers: [
      "event", "events", "webinar", "webinars", "workshop", "workshops",
      "training", "panel", "register", "rsvp", "session live",
    ],
    answer:
      "We run live webinars, workshops, training cohorts, and panel discussions. One-click registration, automated email confirmations, and a 24-hour reminder before the session. Some are free, some are paid — and a few have limited seats.",
    followups: [
      "What's the next free event?",
      "Show me upcoming workshops",
      "How does registration work?",
    ],
    cta: { label: "See all events", href: "/events" },
  },
  {
    id: "register-event",
    topic: "Event registration",
    triggers: ["how do i register", "sign up event", "rsvp", "reserve seat", "join webinar"],
    answer:
      "Pick the event you want on the events page, click 'Reserve my seat,' and we'll email a confirmation right away. We send the join link 24 hours before, plus a 30-minute reminder.",
    cta: { label: "Browse events", href: "/events" },
  },
  {
    id: "subscribe-newsletter",
    topic: "Subscribe",
    triggers: ["how do i subscribe", "sign up newsletter", "subscribe newsletter"],
    answer:
      "Drop your email at the bottom of the home page (or any newsletter section). One-click unsubscribe whenever you like.",
    cta: { label: "Go subscribe", href: "/#newsletter" },
  },
  {
    id: "pricing",
    topic: "Pricing",
    triggers: ["price", "pricing", "cost", "fees", "rate", "how much"],
    answer:
      "Coaching and consulting are quoted per engagement after a discovery call — pricing varies by scope, scale, and stakes. Premium courses are listed openly: ₱1,999–₱3,999 per masterclass.",
    cta: { label: "Talk pricing on a call", href: "/schedule" },
  },
  {
    id: "payment",
    topic: "Payment methods",
    triggers: ["payment", "gcash", "paymaya", "credit card", "bank", "pay"],
    answer:
      "For courses we accept GCash and PayMaya. For consulting and corporate training we issue invoices and accept bank transfer.",
  },
  {
    id: "location",
    topic: "Where we are",
    triggers: ["location", "where", "based", "office", "city", "manila", "antipolo"],
    answer:
      "We're based in Antipolo, Rizal — but we work across the Philippines (and online, globally). Most discovery calls happen on Zoom or Google Meet.",
  },
  {
    id: "languages",
    topic: "Languages",
    triggers: ["language", "tagalog", "filipino", "english"],
    answer:
      "Programs run in English by default; we facilitate in Filipino and Taglish on request — many of our most-requested workshops are bilingual.",
  },
  {
    id: "contact",
    topic: "Contact",
    triggers: ["contact", "email", "reach you", "phone", "get in touch"],
    answer:
      "Email is fastest: hello@mcpsconsulting.com. We reply within one working day. The contact form at /contact lands in the same inbox.",
    cta: { label: "Open the contact form", href: "/contact" },
  },
  {
    id: "speaking",
    topic: "Speaking",
    triggers: ["keynote", "speak", "speaking", "panel", "host", "facilitator"],
    answer:
      "Coach Tina takes a limited number of speaking engagements per year on leadership, women in the workplace, and human-first transformation. Tell us your audience, date, and outcome — we'll respond within a working day.",
    cta: { label: "Send a speaking inquiry", href: "/contact?reason=speaking" },
  },
  {
    id: "about-clairea",
    topic: "About me",
    triggers: ["who are you bot", "your name", "what's your name", "claire", "clairea", "ai", "chatbot"],
    answer:
      "I'm Clairéa — named after 'clarity'. I help visitors find the right page, answer common questions about MCPS, and surface the right course or article. If your question needs a human, I'll point you to Coach Tina or the team.",
  },
  {
    id: "fallback",
    topic: "Default",
    triggers: ["__fallback__"],
    answer:
      "I don't have a confident answer for that yet — but a real human reply is one form away. Want me to point you to the contact page, or shall I list the things I do know about?",
    followups: ["What can you help with?", "Open the contact form"],
    cta: { label: "Contact a human", href: "/contact" },
  },
];

/** Quick suggestions surfaced when a session opens. */
export const quickPrompts = [
  "What does MCPS do?",
  "How do I book a call?",
  "Show me free courses",
  "Tell me about Coach Tina",
];
