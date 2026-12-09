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
    triggers: ["credentials", "certifications", "qualifications", "certified"],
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
    triggers: ["leadership development", "leadership training", "leadership program", "training", "succession", "successor", "next generation"],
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
      "The Learning Hub holds Coach Tina's courses across Leadership, Coaching, Communication, Wellbeing, Career, and Culture & Change. It's for the teams of companies working with MCPS Consulting: courses are shared through your company's project, and you open them by logging in with the email your company registered and going to My profile → Learning Hub.",
    followups: ["Who is the Learning Hub for?", "How do I book a call?", "Tell me about Coach Tina"],
    cta: { label: "Open the Learning Hub", href: "/dashboard/courses" },
  },
  {
    id: "learning-hub-access",
    topic: "Who the Learning Hub is for",
    triggers: [
      "free course", "free courses", "premium", "paid course", "buy a course",
      "course price", "course access", "who is the learning hub for", "join the learning hub",
    ],
    answer:
      "The Learning Hub isn't sold course by course. It's for the teams of companies working with Coach Tina: when your company has a project with MCPS Consulting, her team shares courses with everyone on the project's roster.",
    cta: { label: "Open the Learning Hub", href: "/dashboard/courses" },
  },
  {
    id: "scheduling",
    topic: "Booking a call",
    triggers: [
      "book", "schedule", "appointment", "call", "consultation", "discovery",
      "meeting", "reserve",
    ],
    answer:
      "Log in, then open Appointment. Pick a date and three times that work for you, add your topic, and send the request. Coach Tina's team confirms one of the times and sends the meeting link to My profile → Bookings.",
    cta: { label: "Book an appointment", href: "/schedule" },
  },
  {
    id: "newsletter",
    topic: "Newsletter",
    triggers: ["newsletter", "blog", "writing", "articles", "field notes", "subscribe"],
    answer:
      "The Newsletter page has Coach Tina's field notes on coaching, leadership, culture and wellbeing, all written from real engagements. Logged-in readers can subscribe with one click and leave feedback on each post.",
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
      "Our events are live webinars with Coach Tina, all free and online. Log in, open the event and reserve your seat. A few have limited seats, so register early.",
    followups: [
      "When's the next webinar?",
      "Show me upcoming webinars",
      "How does registration work?",
    ],
    cta: { label: "See all events", href: "/events" },
  },
  {
    id: "register-event",
    topic: "Event registration",
    triggers: ["how do i register", "sign up event", "rsvp", "reserve seat", "join webinar"],
    answer:
      "Log in, open Events, pick the webinar and click 'Reserve my seat'. It then shows on My profile → Events.",
    cta: { label: "Browse events", href: "/events" },
  },
  {
    id: "subscribe-newsletter",
    topic: "Subscribe",
    triggers: ["how do i subscribe", "sign up newsletter", "subscribe newsletter"],
    answer:
      "Log in and press Subscribe on the home page or the Newsletter page. You can unsubscribe any time in My profile → Manage Profile.",
    cta: { label: "Go subscribe", href: "/#newsletter" },
  },
  {
    id: "pricing",
    topic: "Pricing",
    triggers: ["price", "pricing", "cost", "fees", "rate", "how much"],
    answer:
      "Coaching and consulting are quoted per engagement after a discovery call — pricing varies by scope, scale, and stakes. Courses aren't sold separately: they come with your company's project.",
    cta: { label: "Talk pricing on a call", href: "/schedule" },
  },
  {
    id: "payment",
    topic: "Payment methods",
    triggers: ["payment", "gcash", "paymaya", "maya", "credit card", "bank", "pay", "invoice", "cash", "receipt", "bayad"],
    answer:
      "Projects are billed by invoice, shown in My profile → Project and Billing. Pay in cash or by bank deposit to MCPS's accountant, who records it and issues an official receipt.",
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
    triggers: ["who are you bot", "your name", "what's your name", "claire", "clairea", "ai", "chatbot", "are you a bot", "are you human", "are you real"],
    answer:
      "I'm Clairéa, MCPS Consulting's virtual assistant. I answer common questions about MCPS, Coach Tina, our services, events and the Learning Hub. Anything I can't answer, I can pass to the team.",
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
  "Who is the Learning Hub for?",
  "Tell me about Coach Tina",
];
