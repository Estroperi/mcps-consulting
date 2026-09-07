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
      "mcps consulting", "what do you do", "who is mcps", "courageous",
    ],
    answer:
      "MCPS Human Resource Consulting Services is a trusted partner in Human Capital Transformation, founded and led by Coach Tina Sioson. Our tagline is 'Made for Courageous and Purposeful Solutions' — and we help organizations and leaders thrive amid change through coaching, leadership development, change readiness, and culture transformation.",
    followups: ["What services do you offer?", "Who is Coach Tina?", "What's your vision?"],
    cta: { label: "Read our story", href: "/about" },
  },
  {
    id: "vision-mission",
    topic: "Vision & Mission",
    triggers: ["vision", "mission", "purpose", "what do you stand for", "why do you exist"],
    answer:
      "Our vision: Better Leaders for a More Empowered World. Our mission: to partner with organizations that choose to be active catalysts and positive influencers of goodness — driving global sustainability, people empowerment, and purposeful leadership.",
    cta: { label: "Read our story", href: "/about" },
  },
  {
    id: "core-values",
    topic: "Core Values",
    triggers: ["values", "core values", "principles", "what do you believe"],
    answer:
      "Four convictions: Integrity (honesty + accountability), Partnership (deep collaboration), Agility & Adaptability (we thrive in change), and Progress (continuous growth and innovation). They shape every engagement.",
    cta: { label: "See our values", href: "/about" },
  },
  {
    id: "founder",
    topic: "Coach Tina",
    triggers: [
      "coach tina", "tina sioson", "founder", "who is the coach", "tina", "sioson",
      "her bio", "her credentials",
    ],
    answer:
      "Coach Tina Sioson is the Founder & Lead Consultant of MCPS — a respected Leadership Coach, Speaker, and Human Capital Strategist. She's the current President of the Philippines Chapter of the International Coaching Federation (ICF), Board of Trustee at ECPay, recipient of the Fr. Angel de Blas Award from UST, and recognized as one of the Top 15 Motivational Content Creators in the Philippines. Former VP of Business HR & Talent Management at Globe.",
    followups: ["What credentials does she hold?", "Can I book her?", "Does she speak at events?"],
    cta: { label: "Meet Coach Tina", href: "/about" },
  },
  {
    id: "credentials",
    topic: "Credentials",
    triggers: ["credentials", "certifications", "qualifications", "training", "certified"],
    answer:
      "Coach Tina is an ICF Credentialed Coach and HSD Practitioner. Certifications include Leadership in International Management (PH), The Leadership Circle (APAC), Clifton StrengthsFinder (SG), Human Systems Dynamics (USA), Prosci ADKAR Change Management (SG), OD Graduate School Courses at Ateneo, and a Masters in Human Resource Management from UST.",
    cta: { label: "Full credentials", href: "/about" },
  },
  {
    id: "services-overview",
    topic: "Services",
    triggers: [
      "services", "offerings", "what do you offer", "programs", "what can you do",
      "engagements", "areas of expertise",
    ],
    answer:
      "Five Areas of Expertise: Executive & Team Coaching · Leadership Development & Succession Management · Change Readiness & Transition Management · Culture Transformation & Organization Design · Keynote Speakership & Learning Facilitation. Every solution is fit-for-purpose, co-created with the client.",
    followups: ["Tell me about coaching", "What about culture work?", "How do you scope a project?"],
    cta: { label: "See all services", href: "/services" },
  },
  {
    id: "coaching",
    topic: "Executive & Team Coaching",
    triggers: ["coaching", "1:1", "one on one", "executive coaching", "leadership coaching", "team coaching"],
    answer:
      "Executive & Team Coaching enables leaders and teams to collaborate and perform with authenticity, alignment, and agility. ICF-credentialed, results-anchored, confidential. Coach Tina has worked with leaders from first-line managers to CEOs and board members.",
    followups: ["How do I get started?", "How long is a typical engagement?"],
    cta: { label: "Book a discovery call", href: "/schedule" },
  },
  {
    id: "leadership-development",
    topic: "Leadership Development",
    triggers: ["leadership development", "succession", "successor", "next generation"],
    answer:
      "Leadership Development & Succession Management designs and delivers interventions that build the next generation of purposeful leaders. We work across the pipeline — from first-line manager programs to CEO successor development.",
    cta: { label: "Talk to us", href: "/schedule" },
  },
  {
    id: "change-readiness",
    topic: "Change Readiness",
    triggers: ["change", "transition", "transformation", "change management", "adkar"],
    answer:
      "Change Readiness & Transition Management guides organizations through adaptive change with empathy and strategic focus. Coach Tina is Prosci ADKAR-certified, and we apply the practice to your reality — not the textbook version.",
    cta: { label: "Discuss change with us", href: "/schedule" },
  },
  {
    id: "culture",
    topic: "Culture Transformation",
    triggers: ["culture", "org design", "redesign", "values", "behaviors"],
    answer:
      "Culture Transformation & Organization Design shapes the systems, behaviors, and mindsets that sustain performance and engagement. We make values lived, not just printed — usually starting with three diagnostic questions that surface what your team actually believes.",
    cta: { label: "Read more", href: "/services" },
  },
  {
    id: "keynote",
    topic: "Keynote Speaking",
    triggers: ["keynote", "speak", "speaking", "panel", "host", "facilitator"],
    answer:
      "Coach Tina delivers thought-provoking, practical, heart-centered talks on leadership, empowerment, change & transformation, and managing the multigenerational workforce. Tell us your audience, date, and outcome — we'll respond within a working day.",
    cta: { label: "Send a speaking inquiry", href: "/contact?reason=speaking" },
  },
  {
    id: "clientele",
    topic: "Clients",
    triggers: ["clients", "clientele", "who has she worked with", "past clients", "case studies"],
    answer:
      "Coach Tina has worked with Globe, Ayala, Shell, Asian Development Bank, Toyota, Manulife, Sun Life, AIA, Baker McKenzie, Boehringer Ingelheim, Department of Transportation, Tourism Promotions Board, De La Salle University, UST, Lyceum, PMAP, ECPay, the UN Global Compact PH, and many more.",
    cta: { label: "See the full clientele", href: "/portfolio" },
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
    topic: "Field Notes",
    triggers: ["how do i subscribe", "sign up newsletter", "subscribe newsletter"],
    answer:
      "There's no mailing list — Field Notes is published straight to the site, free to read, no email needed. New pieces land every other Friday.",
    cta: { label: "Read Field Notes", href: "/newsletter" },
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
    triggers: ["location", "where", "based", "office", "city", "manila", "philippines"],
    answer:
      "We're based in Manila, Philippines — and we work across the country (and online, globally). Most discovery calls happen on Zoom or Google Meet.",
  },
  {
    id: "contact-direct",
    topic: "Direct contact",
    triggers: ["phone", "call her", "her number", "contact tina"],
    answer:
      "Reach the team at +63 917 818 0802 or macristinasioson@gmail.com. The fastest path for new inquiries is the contact form — we reply within one working day.",
    cta: { label: "Open the contact form", href: "/contact" },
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
    triggers: ["contact", "email", "reach you", "get in touch"],
    answer:
      "Email Coach Tina at macristinasioson@gmail.com or call +63 917 818 0802. We reply within one working day. The contact form at /contact lands in the same inbox.",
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
      "I don't have enough to answer that one properly. I can hand it to the team along with everything we've discussed, so you don't have to explain it twice. Would you like to submit an inquiry?",
    // No `cta` here on purpose. A plain link to /contact would open an
    // empty form and drop the conversation on the floor — the escalation
    // button in the widget is the path that carries it. Two routes where
    // one quietly loses context is worse than one route.
    followups: ["What can you help with?"],
  },
];

/** Quick suggestions surfaced when a session opens. */
export const quickPrompts = [
  "What does MCPS do?",
  "How do I book a call?",
  "Show me free courses",
  "Tell me about Coach Tina",
];
