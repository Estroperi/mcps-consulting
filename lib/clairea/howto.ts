/**
 * Clairéa's "how do I…" answers and casual chat (9 December 2026).
 *
 * The keyword scorer in engine.ts is good at topics ("tell me about
 * coaching") and poor at tasks ("I can't log in", "paano mag register").
 * This layer runs first: each intent is a pattern over a normalised
 * question, and each answer depends on who is asking. A guest is told
 * how to get an account; a logged-in customer is sent straight to the
 * page, by name.
 *
 * Every fact here is checked against the site itself. Where the site
 * has no answer (refunds, prices, jobs), Clairéa says so and offers to
 * pass the question to the team instead of making one up.
 */
import type { ClaireaReply, ReplyContext } from "@/lib/clairea/engine";

/* ─── Normalising: Taglish and common typos → plain English ─────────── */

const SWAPS: Array<[RegExp, string]> = [
  // Typos seen in real chats, longest first.
  [/\b(regsiter|resigter|registr|regester|regiter|rehister|registar)\b/g, "register"],
  [/\b(signup)\b/g, "sign up"],
  [/\b(loign|lgoin|logn|loggin|lohin|loginn)\b/g, "login"],
  [/\b(pasword|passwrod|passowrd|pasword|passwd|pw)\b/g, "password"],
  [/\b(acount|accnt|acct|accout)\b/g, "account"],
  [/\b(apointment|appoinment|appointmnet|apppointment)\b/g, "appointment"],
  [/\b(certficate|certifcate|certificat|cert)\b/g, "certificate"],
  [/\b(recipt|reciept|resibo)\b/g, "receipt"],
  [/\b(invioce|invoce|invoise)\b/g, "invoice"],
  [/\b(sched)\b/g, "schedule"],
  // Taglish.
  [/\b(di|hindi)\s+(ako\s+)?(maka|makapag|makapa)[- ]?(log\s?in|login|pasok|sign\s?in)\b/g, "cannot log in"],
  [/\b(nakalimutan|nalimutan|limot)\s+(ko\s+)?(ang\s+|yung\s+)?/g, "forgot "],
  [/\b(papaano|paano|pano|panu|pa'no)\b/g, "how"],
  [/\bmag[- ]?(register|regsiter)\b/g, "register"],
  [/\bmag[- ]?(log\s?in|login)\b/g, "log in"],
  [/\bmag[- ]?(log\s?out|logout)\b/g, "log out"],
  [/\bmag[- ]?sign\s?up\b/g, "sign up"],
  [/\b(magpa[- ]?book|mag[- ]?book|magpa[- ]?schedule|mag[- ]?schedule)\b/g, "book"],
  [/\bmag[- ]?bayad\b|\bbayaran\b|\bbayad\b/g, "pay"],
  [/\bmagkano\b/g, "how much"],
  [/\b(saan|san)\b/g, "where"],
  [/\bkailan\b/g, "when"],
  [/\b(pwede|puwede|pede|pwd)\b/g, "can"],
  [/\b(libre|gratis)\b/g, "free"],
  [/\bsertipiko\b/g, "certificate"],
  [/\btulong\b/g, "help"],
  [/\bmakapasok\b/g, "log in"],
  [/\b(gumawa|gawa)\s+(ng\s+)?account\b/g, "create account"],
];

export function normalise(input: string): string {
  let s = ` ${input.toLowerCase().replace(/[’`]/g, "'")} `;
  for (const [re, to] of SWAPS) s = s.replace(re, to);
  return s.replace(/\s+/g, " ").trim();
}

/* ─── Who is asking ──────────────────────────────────────────────────── */

type Who = "guest" | "customer" | "staff";

function who(ctx: ReplyContext): Who {
  const role = ctx.user?.role;
  if (!role) return "guest";
  return role === "client" ? "customer" : "staff";
}

function firstName(ctx: ReplyContext): string {
  return (ctx.user?.name ?? "").trim().split(/\s+/)[0] ?? "";
}

/** The chips under an answer, for the person asking. */
export function promptsFor(ctx: ReplyContext): string[] {
  return who(ctx) === "guest"
    ? ["What does MCPS do?", "How do I sign up?", "How do I book a call?", "Upcoming events"]
    : ["How do I book a call?", "Where are my courses?", "Where is my invoice?", "Upcoming events"];
}

const LOGIN = { label: "Log in", href: "/login" };
const SIGNUP = { label: "Sign up", href: "/register" };

function reply(
  text: string,
  followups: string[],
  cta?: { label: string; href: string },
  extra: Partial<ClaireaReply> = {},
): ClaireaReply {
  return { text, followups, cta, confidence: "high", source: "knowledge", ...extra };
}

/** For a guest: what needs an account, with the way in. */
function needsAccount(what: string, explain = ""): ClaireaReply {
  return reply(
    `${explain ? `${explain} ` : ""}${what} needs an account. Sign up with your name, email, country and a password (your company is optional), confirm your email, then log in. Already have one? Just log in.`,
    ["How do I sign up?", "I forgot my password", "What does MCPS do?"],
    SIGNUP,
  );
}

/* ─── Intents ────────────────────────────────────────────────────────── */

type Intent = { test: (q: string) => boolean; reply: (ctx: ReplyContext, q: string) => ClaireaReply };

const has = (re: RegExp) => (q: string) => re.test(q);

const EVENTISH = /(event|webinar|seat|workshop|session\b)/;
const NEWSLETTERISH = /(newsletter|subscribe)/;

const INTENTS: Intent[] = [
  /* Account problems first: "can't log in" must not read as "how do I log in". */
  {
    test: has(/((can'?t|cannot|unable|not able|won'?t|doesn'?t|did not|didn'?t|hindi).{0,25}(log ?in|login|sign ?in|access|enter))|((log ?in|login|sign ?in).{0,25}(not working|problem|error|fail|issue|trouble|invalid|wrong))/),
    reply: (ctx) =>
      who(ctx) !== "guest"
        ? reply(`You're logged in right now${firstName(ctx) ? `, ${firstName(ctx)}` : ""}, so that worked. If it fails on another device, check the email has no typo and Caps Lock is off, or use "Forgot password?" on the log-in page.`, promptsFor(ctx))
        : reply(
            "Sorry about that. Check these in order: 1) the email has no typo; 2) Caps Lock is off, since passwords are case-sensitive; 3) you clicked the link in the confirmation email after signing up; 4) still stuck, use \"Forgot password?\" on the log-in page to set a new one. If it says your account is blocked or deactivated, contact MCPS so the team can check.",
            ["I forgot my password", "I didn't get the confirmation email", "Talk to a person"],
            { label: "Reset my password", href: "/forgot-password" },
          ),
  },
  {
    test: has(/((forgot|forget|lost|don'?t remember|reset|recover).{0,20}password)|(password.{0,20}(reset|forgot|recover))/),
    reply: (ctx) =>
      reply(
        "Open the log-in page and press \"Forgot password?\". Type the email you registered with and press Send reset link. Open the link in that email and choose a new password of at least 8 characters. The link expires, so use it soon; if it has expired, just ask for a new one.",
        who(ctx) === "guest" ? ["I can't log in", "How do I sign up?"] : promptsFor(ctx),
        { label: "Reset my password", href: "/forgot-password" },
      ),
  },
  {
    test: has(/(change|update|new|edit).{0,15}password/),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? reply("Log in first, then open My profile → Manage Profile → Change password. If you can't remember the current one, use \"Forgot password?\" on the log-in page instead.", ["I forgot my password", "How do I log in?"], LOGIN)
        : reply("Open My profile → Manage Profile → Change password. You'll type your current password first, so a laptop left open isn't enough to change it, then the new one.", promptsFor(ctx), { label: "Manage profile", href: "/dashboard/manage-profile" }),
  },
  {
    test: has(/((confirm|confirmation|verification|verify|activation|activate).{0,20}(email|link|account|mail))|((didn'?t|did not|never|haven'?t|no) (get|got|receive|received).{0,20}(email|link|mail))|(no (confirmation )?email)/),
    reply: () =>
      reply(
        "After signing up, MCPS sends a confirmation email; the account works only once you click the link in it. Not there? Check Spam or Promotions, and make sure the email you typed was right. If it still hasn't come after a few minutes, sign up again with the correct address or contact MCPS.",
        ["I can't log in", "Talk to a person"],
      ),
  },
  {
    test: has(/(blocked|deactivated|suspended|banned|disabled account|account (is )?locked)/),
    reply: () =>
      reply(
        "An account can be blocked or deactivated by MCPS, and then it can't log in or book. I can't change that from here, but the team can check it for you.",
        ["Talk to a person"],
        undefined,
        { escalate: true },
      ),
  },
  {
    test: has(/(delete|remove|close|deactivate|cancel).{0,15}(my )?account/),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? reply("Log in first, then open My profile → Manage Profile → Delete account and confirm. Your payment records stay on file for MCPS.", ["How do I log in?"], LOGIN)
        : reply("Open My profile → Manage Profile → Delete account, then confirm in the pop-up. You'll be logged out, and your payment records stay on file for MCPS. You can't undo it yourself.", promptsFor(ctx), { label: "Manage profile", href: "/dashboard/manage-profile" }),
  },
  {
    test: (q) => /(log ?out|logout|sign ?out|signout)/.test(q),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? reply("You're not logged in right now, so there's nothing to log out of.", promptsFor(ctx))
        : reply("Open the menu with your name at the top right and press Log out. It only logs out this browser; your other devices stay logged in.", promptsFor(ctx)),
  },
  {
    test: (q) => /(sign ?up|register|create (an |my )?account|make (an |my )?account|new account|open (an )?account|get an account|create account)/.test(q) && !EVENTISH.test(q) && !NEWSLETTERISH.test(q),
    reply: (ctx) =>
      who(ctx) !== "guest"
        ? reply(`You already have an account${firstName(ctx) ? `, ${firstName(ctx)}` : ""}: you're logged in now. Everything is under My profile.`, promptsFor(ctx), { label: "Open My profile", href: "/dashboard" })
        : reply(
            "Press Sign up at the top right. Fill in your first and last name, email, country, your company (optional, individuals are welcome) and a password typed twice, then press the button under the form. MCPS emails you a confirmation link; click it, and you can log in. It's free.",
            ["How do I log in?", "I didn't get the confirmation email", "How do I book a call?"],
            SIGNUP,
          ),
  },
  {
    test: (q) => /(log ?in|login|sign ?in|signin|access my account)/.test(q),
    reply: (ctx) =>
      who(ctx) !== "guest"
        ? reply(`You're already logged in${firstName(ctx) ? `, ${firstName(ctx)}` : ""}. To use a different account, log out from the menu at the top right first.`, promptsFor(ctx))
        : reply(
            "Press Log in at the top right and enter your email and password. Customers then see the Terms and Conditions; press \"I accept\" and you're in. No account yet? Press Sign up.",
            ["How do I sign up?", "I forgot my password", "I can't log in"],
            LOGIN,
          ),
  },
  {
    test: has(/(terms|conditions|i accept|why.{0,20}accept)/),
    reply: () =>
      reply(
        "The Terms and Conditions appear every time a customer logs in, and the site opens once you press \"I accept\". They explain what MCPS collects, how it's used and protected, and the few rules for using the site. You can read them any time on the Terms page.",
        ["Is my data safe?", "How do I book a call?"],
        { label: "Read the terms", href: "/terms" },
      ),
  },
  {
    test: has(/(privacy|my data|personal (info|information|data|details)|data (safe|secure|privacy)|is (it|my data|my information|the site|the website|this site) (safe|secure)|security)/),
    reply: () =>
      reply(
        "MCPS keeps only what it needs to serve you: your name, email, country and company, your bookings, course progress and invoices. Your password is stored scrambled, so no one at MCPS can read it, and the site never sends your details to payment apps. The full details are in the Terms and Conditions.",
        ["What are the terms?", "How do I delete my account?"],
        { label: "Read the terms", href: "/terms" },
      ),
  },
  {
    test: has(/(edit|update|change).{0,20}(profile|name|company|details|info|contact)/),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? needsAccount("Editing a profile")
        : reply("Open My profile → Manage Profile. You can edit your company and contact details, change your password, and subscribe to or leave the newsletter.", promptsFor(ctx), { label: "Manage profile", href: "/dashboard/manage-profile" }),
  },

  /* Booking. */
  {
    test: has(/((three|3).{0,12}(time|slot|choice|option))|(why.{0,25}(three|3))/),
    reply: () =>
      reply(
        "You pick exactly three times so Coach Tina's team has a choice and can confirm one quickly without going back and forth. They choose one of your three and send the meeting link.",
        ["How do I book a call?", "Why are some dates greyed out?"],
      ),
  },
  {
    test: has(/((grey|gray|greyed|grayed|disabled|blocked|unavailable|can'?t (pick|select|choose|click)).{0,30}(date|day|time|slot))|((date|day|time|slot).{0,20}(grey|gray|greyed|grayed|unavailable|disabled|blocked))/),
    reply: () =>
      reply(
        "Greyed-out days are either already past or closed by the team (a day off or a full schedule). Pick any day that isn't greyed; times run from 8:00 AM to 5:00 PM Philippine time, every 30 minutes, skipping the lunch hour.",
        ["How do I book a call?", "Why three times?"],
      ),
  },
  {
    test: has(/((cancel|reschedule|move|change|resched).{0,25}(booking|appointment|call|schedule|meeting|request))|\b(reschedule|resched)\b/),
    reply: (ctx) =>
      reply(
        who(ctx) === "guest"
          ? "Log in and open My profile → Bookings to see your requests. There isn't a cancel button yet, so to cancel or move a call, tell the team and they'll update it. For a different time, you can also send a new request."
          : "There isn't a cancel button yet. To cancel or move a call, tell the team and they'll update it; I can pass the message on. For a different time, you can also press Book again in My profile → Bookings.",
        ["Talk to a person", "How do I book a call?"],
        who(ctx) === "guest" ? LOGIN : { label: "My bookings", href: "/dashboard/appointments" },
      ),
  },
  {
    test: (q) => /(status|approved|rejected|declined|pending|expired|confirmed|accepted|answer).{0,30}(booking|appointment|request|call)|(booking|appointment|request|call).{0,30}(status|approved|rejected|declined|pending|expired|confirmed|accepted)/.test(q),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? reply("Log in and open My profile → Bookings. Each request shows as pending, approved (with the time and meeting link), rejected (with the reason) or expired if it wasn't answered in time.", ["How do I log in?"], LOGIN)
        : reply("Open My profile → Bookings. Pending means the team hasn't answered yet; approved shows the chosen time and the meeting link; rejected shows the reason; expired means it wasn't answered in time. You can press Book again on any of them.", promptsFor(ctx), { label: "My bookings", href: "/dashboard/appointments" }),
  },
  {
    test: has(/(meeting link|zoom|google meet|gmeet|meet link|teams link|where.{0,15}link|join (the |my )?(call|meeting))/),
    reply: (ctx) =>
      reply(
        "Once the team approves your request, the meeting link (Google Meet, Zoom or Teams) appears in My profile → Bookings, next to the chosen time. Open it at the time of the call.",
        promptsFor(ctx),
        who(ctx) === "guest" ? LOGIN : { label: "My bookings", href: "/dashboard/appointments" },
      ),
  },
  {
    test: has(/(office hours|business hours|opening hours|what time.{0,20}(open|available|book)|available (time|hours)|operating hours)/),
    reply: () =>
      reply("Calls can be booked from 8:00 AM to 5:00 PM Philippine time, in 30-minute slots, skipping the lunch hour. Days the team has closed are greyed out on the calendar.", ["How do I book a call?"]),
  },
  {
    test: (q) => /(how.{0,20}\b(book|schedule)\b)|(how.{0,20}(set up|make).{0,20}(call|appointment|meeting|consult))|(book (a |an )?(call|appointment|consultation|meeting|consult))|(i want to book)|(what happens after i book)|(^|\s)book(ing)?(\s|$)/.test(q) && !EVENTISH.test(q),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? needsAccount("Booking a call", "To book, you pick a day and exactly three times that suit you, plus your topics; the team confirms one of them and sends the meeting link.")
        : reply(
            `${firstName(ctx) ? `Sure, ${firstName(ctx)}. ` : ""}Open Appointment in the menu, pick a day, choose exactly three times that suit you and the topics you'd like to discuss, then press Submit booking. The team picks one of your times and sends the meeting link to My profile → Bookings.`,
            ["Why three times?", "Why are some dates greyed out?", "Where do I see the meeting link?"],
            { label: "Book an appointment", href: "/schedule" },
          ),
  },

  /* Learning. */
  {
    test: has(/(session code|course code|attendance code|enter (the |a )?code|code to open|have a code|the code)/),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? needsAccount("Opening a course with a session code", "A session code is a short code the Consultant gives out at a live session; learners type it in the Learning Hub to open that day's course, and it counts as attendance.")
        : reply("The session code is given out by the Consultant at a live session. Open My profile → Learning Hub, press \"Enter code to open\" on the course and type it. It opens the course and counts as your attendance.", promptsFor(ctx), { label: "Learning Hub", href: "/dashboard/courses" }),
  },
  {
    test: has(/(certificate|e-?cert)/),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? needsAccount("Getting an e-certificate", "Finishing every lesson of a Learning Hub course earns an e-certificate you can download as a PDF.")
        : reply("Finish every lesson of a course (press Mark lesson done on each). The e-certificate then appears in My profile → Learning Hub: press View your e-cert, then Download PDF.", promptsFor(ctx), { label: "Learning Hub", href: "/dashboard/courses" }),
  },
  {
    test: has(/((mark|finish|complete|done).{0,20}(lesson|course|module))|(my progress)|(track.{0,10}progress)/),
    reply: (ctx) =>
      reply(
        "Inside a course, press Mark lesson done at the end of each lesson; ticks show in the lesson list and your progress goes up. Finishing every lesson earns the e-certificate.",
        promptsFor(ctx),
        who(ctx) === "guest" ? LOGIN : { label: "Learning Hub", href: "/dashboard/courses" },
      ),
  },
  {
    test: has(/((my|where|see|open|find|access).{0,20}(course|courses|lesson|learning hub|training))/),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? reply("Courses are shared with the teams of companies that have a project with MCPS. Once your company does, log in with the email it registered and open My profile → Learning Hub.", ["Who is the Learning Hub for?", "How do I log in?"], LOGIN)
        : reply("Open My profile → Learning Hub. You'll see the courses your company's project shares with you: self-paced ones open any time, live ones open with the session code. Nothing there yet? Your company's project may not have shared a course.", promptsFor(ctx), { label: "Learning Hub", href: "/dashboard/courses" }),
  },

  /* Billing. */
  {
    test: has(/(receipt|official receipt|\bor number\b|proof of payment)/),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? needsAccount("Seeing your receipts", "Every recorded payment gets an official receipt with its own OR number, which the customer can print or download.")
        : reply("When a payment is recorded, the system issues an official receipt. Open My profile → Project and Billing and press RECEIPT beside the payment; you can print it or download a PDF.", promptsFor(ctx), { label: "Project and Billing", href: "/dashboard/project" }),
  },
  {
    test: (q) => /(invoice|billing|my bill|statement of account|balance|how much do i owe)/.test(q) && !/\bpay\b/.test(q),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? needsAccount("Seeing invoices", "Client projects are billed by invoice, sometimes split into instalments, and each one shows what's paid and what's still due.")
        : reply("Your invoices are in My profile → Project and Billing. Press View / print invoice to open one; it shows the instalments and what's still due.", ["How do I pay?", "Where is my receipt?"], { label: "Project and Billing", href: "/dashboard/project" }),
  },
  {
    test: has(/((how|where|can|ways?).{0,15}pay)|(pay(ment)? (method|option|channel)s?)|gcash|paymaya|\bmaya\b|credit card|debit card|bank (transfer|deposit)|pay online|\bcash\b/),
    reply: (ctx) => {
      const online = ctx.onlinePay
        ? " You can also pay online: open the invoice and press Pay online (GCash, Maya, online banking such as BPI or UnionBank, or card)."
        : " Online payment isn't switched on yet.";
      return who(ctx) === "guest"
        ? reply(`Projects are billed by invoice, which customers see after logging in. Payment is in cash or by bank deposit to MCPS's accountant, who records it and issues an official receipt.${online}`, ["How do I sign up?", "How much does it cost?"], LOGIN)
        : reply(`Open the invoice in My profile → Project and Billing. Pay in cash or by bank deposit to MCPS's accountant; once it's recorded, the official receipt appears beside the payment.${online}`, ["Where is my receipt?", "Where is my invoice?"], { label: "Project and Billing", href: "/dashboard/project" });
    },
  },

  {
    test: has(/\binstal(l)?ments?\b|\bpay(ing)? in parts\b|\bpartial payment/),
    reply: (ctx) =>
      reply(
        "An invoice can be split into instalments: parts paid on different dates instead of all at once. Each payment is recorded against its instalment and gets its own official receipt, and the invoice shows PART PAID until the last one is in.",
        who(ctx) === "guest" ? ["How do I pay?", "How does a project work?"] : ["Where is my invoice?", "Where is my receipt?"],
        who(ctx) === "guest" ? undefined : { label: "Project and Billing", href: "/dashboard/project" },
      ),
  },
  {
    test: has(/((how|what).{0,20}(does |is )?(a |the |my )?project\b)|(project (work|process|flow|steps))|(after (the )?(discovery )?call)/),
    reply: (ctx) =>
      reply(
        "After a discovery call, MCPS sends a proposal letter. Once the client signs it, the Consultant creates the project from that signed contract, schedules and tracks the sessions, shares courses with the client's team, and the accountant sends invoices you'll find in My profile → Project and Billing.",
        who(ctx) === "guest" ? ["How do I book a call?", "How much does it cost?"] : promptsFor(ctx),
        who(ctx) === "guest" ? undefined : { label: "Project and Billing", href: "/dashboard/project" },
      ),
  },
  {
    test: (q) => /^(how much|price|prices|pricing|rates?|cost)\??$/.test(q),
    reply: () =>
      reply(
        "Coaching and consulting are quoted per engagement after a discovery call, since it depends on the scope and size of the work. The webinars are free, and Learning Hub courses come with a company's project.",
        ["How do I book a call?", "Are the webinars free?"],
        { label: "Book a discovery call", href: "/schedule" },
      ),
  },

  /* Events and newsletter, by role. */
  {
    test: has(/(my events|events i (registered|reserved|signed up)|registered events|my (webinar|seat)s?|where.{0,20}(my )?(reserved|registered).{0,10}(event|webinar|seat))/),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? needsAccount("Seeing your webinars", "Webinars you reserve are listed in My profile → Events, coming up and past.")
        : reply("Open My profile → Events. It lists the webinars you reserved, coming up and past; ENDED marks those that have already happened.", promptsFor(ctx), { label: "My events", href: "/dashboard/events" }),
  },
  {
    test: (q) => /(reserve|register|sign ?up|join|attend|rsvp).{0,20}(event|webinar|seat|workshop)/.test(q),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? reply("Every webinar is free. Log in (or sign up), open Events, pick a webinar and press \"Reserve my seat\". It then shows in My profile → Events. Registration closes when the seats are full.", ["Upcoming events", "How do I sign up?"], LOGIN)
        : reply("Open Events, pick a webinar and press \"Reserve my seat\". It's free, and it shows in My profile → Events. Registration closes when the seats are full.", ["Upcoming events", ...promptsFor(ctx).slice(0, 2)], { label: "Browse events", href: "/events" }),
  },
  {
    test: (q) => /(subscribe|unsubscribe)/.test(q),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? reply("Log in, then press Subscribe on the home page or the Newsletter page. You can unsubscribe any time in My profile → Manage Profile.", ["How do I sign up?", "Show me the latest article"], LOGIN)
        : reply("Press Subscribe on the home page or the Newsletter page. To stop, open My profile → Manage Profile and turn the newsletter off.", promptsFor(ctx), { label: "Go subscribe", href: "/#newsletter" }),
  },

  /* Where things are, by role. */
  {
    test: has(/(my profile|my account|dashboard|what can i do here|where (do|can) i (start|begin))/),
    reply: (ctx) =>
      who(ctx) === "guest"
        ? reply("Without an account you can read about MCPS, its services, events and newsletter, and ask me anything. With a free account you can book calls, reserve webinar seats and, if your company works with MCPS, take its courses and see invoices.", ["How do I sign up?", "What does MCPS do?"], SIGNUP)
        : reply(`${firstName(ctx) ? `${firstName(ctx)}, your` : "Your"} My profile has five tabs: Bookings, Learning Hub, Events, Project and Billing, and Manage Profile. Open it from your name at the top right.`, promptsFor(ctx), { label: "Open My profile", href: "/dashboard" }),
  },

  /* Things the site doesn't decide: send them to a person. */
  {
    test: has(/(refund|money back|discount|promo|voucher|coupon)/),
    reply: () =>
      reply("That's for the team to decide case by case, so I won't guess. I can pass your question to them with our chat attached.", ["Talk to a person"], undefined, { escalate: true }),
  },
  {
    test: has(/(job|hiring|vacancy|vacancies|career opening|work for (you|mcps)|internship|ojt|apply (for|as) (a )?(job|work|position))/),
    reply: () =>
      reply("I don't have job openings listed. If you'd like to work with MCPS, I can pass your message to the team.", ["Talk to a person"], undefined, { escalate: true }),
  },
  {
    test: has(/(portfolio|testimonial|past (work|projects|engagements)|case stud|sample work|previous clients' work)/),
    reply: () =>
      reply(
        "The Portfolio page shows a selection of MCPS's past engagements, with photos, across banking, telecom, real estate, pharmaceuticals and education in the Philippines.",
        ["Who are your clients?", "What services do you offer?"],
        { label: "See the portfolio", href: "/portfolio" },
      ),
  },
  {
    test: has(/(feedback|suggestion|complain|complaint|rate (a |the )?course|review)/),
    reply: (ctx) =>
      reply(
        who(ctx) === "guest"
          ? "We'd love to hear it. Send it through the Contact page, or tell me and I'll pass it to the team. Learners can also rate a course at the end of it, and readers can comment on newsletter articles."
          : "We'd love to hear it. You can rate a course at the end of it (Submit rating), comment on a newsletter article, or send anything else through the Contact page. Or tell me and I'll pass it to the team.",
        ["Talk to a person"],
        { label: "Contact page", href: "/contact" },
      ),
  },
  {
    test: has(/(talk|speak|chat|meet).{0,15}(person|human|someone|agent|staff|team|real|coach tina|tina)|(real person)|(customer service)|(contact (the )?team)/),
    reply: () =>
      reply("Of course. I'll pass your question to the team along with our chat, so you don't have to explain it twice.", [], undefined, { escalate: true, confidence: "high" }),
  },
];

export function matchHowTo(input: string, ctx: ReplyContext): ClaireaReply | null {
  const q = normalise(input);
  for (const i of INTENTS) if (i.test(q)) return i.reply(ctx, q);
  return null;
}

/* ─── Casual chat ────────────────────────────────────────────────────── */

const JOKES = [
  "Why did the manager bring a ladder to work? Because she heard the team needed to reach the next level.",
  "I asked a coach how to stop procrastinating. She said, \"Let's schedule a session about it.\" We're still picking a date.",
  "What do you call a meeting that could have been an email? A Tuesday.",
];

function manilaNow(opts: Intl.DateTimeFormatOptions): string {
  return new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila", ...opts });
}

type Casual = { test: RegExp; reply: (ctx: ReplyContext) => ClaireaReply };

const CASUAL: Casual[] = [
  { test: /^(what'?s|what is) your name|^(your name)\b|^name\?*$/, reply: (c) => reply("I'm Clairéa, MCPS Consulting's virtual assistant. How can I help?", promptsFor(c)) },
  { test: /how old are you|your age\b|ilang taon ka/, reply: (c) => reply("I'm as new as this website, so still quite young! Ask me anything about MCPS.", promptsFor(c)) },
  { test: /where (are you from|do you live)|taga saan ka/, reply: (c) => reply("I live right here on the MCPS Consulting website. MCPS itself is based in Manila.", promptsFor(c)) },
  { test: /who (made|built|created|programmed) you/, reply: (c) => reply("I was built for MCPS Consulting as part of its website, to answer common questions any time of day.", promptsFor(c)) },
  { test: /(tell me a joke|\bjoke\b|make me laugh|patawa|banat)/, reply: (c) => reply(JOKES[Math.floor(Math.random() * JOKES.length)]!, ["Another one", ...promptsFor(c).slice(0, 2)]) },
  { test: /^another one\b/, reply: (c) => reply(JOKES[Math.floor(Math.random() * JOKES.length)]!, promptsFor(c)) },
  { test: /^(ha){2,}|^(he){2,}|^lol+\b|^lmao|^hihi|^xd\b/, reply: (c) => reply("Glad that made you smile! Anything else I can help with?", promptsFor(c)) },
  { test: /^(are you (still )?there|anyone there|hello\?+|you there)/, reply: (c) => reply("I'm here! What would you like to know?", promptsFor(c)) },
  { test: /(i love you|you'?re (so )?(cute|smart|great|amazing|the best|helpful)|good job|well done|galing|ang galing|nice one)/, reply: (c) => reply("That's kind of you, thank you! I'm happy to help any time.", promptsFor(c)) },
  { test: /(you'?re (so )?(dumb|stupid|useless|bad|wrong)|bobo|tanga|not helpful|useless)/, reply: () => reply("I'm sorry I didn't get that right. I can pass your question to the team so a person can answer it properly.", ["Talk to a person"], undefined, { escalate: true }) },
  { test: /^(sorry|my bad|pasensya|sori)\b/, reply: (c) => reply("No worries at all. What can I help you with?", promptsFor(c)) },
  { test: /^(test|testing|test test)\b/, reply: (c) => reply("I'm working fine. Ask me anything about MCPS.", promptsFor(c)) },
  { test: /(what time is it|what'?s the time|anong oras na|current time)/, reply: (c) => reply(`It's ${manilaNow({ hour: "numeric", minute: "2-digit" })} in the Philippines.`, promptsFor(c)) },
  { test: /(what day is it|what'?s the date|today'?s date|what is the date|anong araw)/, reply: (c) => reply(`Today is ${manilaNow({ weekday: "long", month: "long", day: "numeric", year: "numeric" })} (Philippine time).`, promptsFor(c)) },
  { test: /(i'?m|i am|feeling) (so )?(bored|sad|stressed|tired|burn(ed|t) out|overwhelmed|pagod|malungkot)/, reply: () => reply("I'm sorry to hear that. A short break can help. When you're ready, I can show you MCPS's free webinars or the latest article.", ["Upcoming events", "Show me the latest article"]) },
  { test: /(can you speak|do you speak|marunong ka).{0,15}(tagalog|filipino)|tagalog ka/, reply: (c) => reply("I understand simple Taglish, like \"paano mag book?\", but I answer in English. MCPS's programs can run in Filipino or Taglish on request.", promptsFor(c)) },
  { test: /^(yes|yeah|yep|sure|oo|opo|sige na|okay sure)[\s.!]*$/, reply: (c) => c.prevEscalated ? reply("Great, I'll pass it on. Press the button below to send your inquiry with our chat attached.", [], undefined, { escalate: true }) : reply("Sure! What would you like to know?", promptsFor(c)) },
  { test: /^(no|nope|nah|hindi|wala|none|no thanks|no thank you)[\s.!]*$/, reply: (c) => reply("Alright. If anything comes up, I'm right here.", promptsFor(c)) },
  { test: /^(good ?night|gnight|night)\b/, reply: () => reply("Good night! Thank you for visiting MCPS Consulting.", []) },
];

export function matchCasual(input: string, ctx: ReplyContext): ClaireaReply | null {
  const q = normalise(input);
  for (const c of CASUAL) if (c.test.test(q)) return c.reply(ctx);
  return null;
}
