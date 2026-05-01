import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import {
  IconArrowRight,
  IconHeart,
  IconCompass,
  IconStar,
  IconSparkle,
  IconUsers,
} from "@/components/icons/Icon";

export const metadata: Metadata = {
  title: "About",
  description:
    "MCPS Consulting is a small, human-first HR & Organizational Development firm in Antipolo, Philippines, founded by Coach Tina Sioson.",
};

const credentials = [
  "ICF — Professional Certified Coach (PCC)",
  "MA, Industrial-Organizational Psychology",
  "Certified Hogan Assessment Practitioner",
  "Certified Marshall Goldsmith Stakeholder Coach",
  "Lego® Serious Play® Facilitator",
  "Certified Compassion-Focused Coach",
];

const values = [
  {
    Icon: IconHeart,
    title: "Humanity over hustle",
    body: "We refuse to treat people as resources. Every framework we use must respect the human first.",
  },
  {
    Icon: IconCompass,
    title: "Clarity over jargon",
    body: "If a model needs translation, we rewrite it. Plain language is a leadership skill.",
  },
  {
    Icon: IconStar,
    title: "Mastery over hype",
    body: "We invest in our craft, season after season — long after the certifications collect dust.",
  },
  {
    Icon: IconUsers,
    title: "Local before global",
    body: "Filipino context isn't a footnote. We design for it first, then translate up.",
  },
];

const team = [
  {
    name: "Coach Tina Sioson",
    role: "Founder & Lead Consultant",
    bio: "ICF-certified executive coach, OD practitioner, and keynote speaker. Coach Tina has worked with senior leaders across banking, telecom, retail, and education in the Philippines, building programs that make humanity a strategic advantage.",
  },
  {
    name: "Wesly Owenz Dela Cruz",
    role: "Associate Consultant",
    bio: "Operations and digital lead at MCPS. Designs the systems and platforms that let the practice scale without losing its personal touch.",
  },
];

const milestones = [
  { year: "2014", note: "Coach Tina founds MCPS Consulting after 15+ years in corporate HR." },
  { year: "2017", note: "First multi-year engagement with a Top-10 Philippine conglomerate." },
  { year: "2020", note: "Pivots to virtual programs during the pandemic. Reaches 5,000+ leaders." },
  { year: "2023", note: "Launches the digital Learning Hub initiative." },
  { year: "2026", note: "MCPS goes fully digital — this platform is part of that move." },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Our story"
        title={
          <>
            We built MCPS for the leaders we wanted to <span className="italic font-light gradient-text">work for</span>.
          </>
        }
        description="MCPS Consulting is a boutique HR & Organizational Development firm based in Antipolo, Philippines. Small on purpose — so the depth of every engagement stays uncompromised."
      >
        <Link href="/schedule" className="btn-primary">
          Talk to us <IconArrowRight />
        </Link>
        <Link href="/services" className="btn-ghost">See what we do</Link>
      </PageHero>

      {/* ─── Founder feature ──────────────────────────────────────────── */}
      <section className="container-x py-20 md:py-28">
        <div className="grid items-center gap-14 lg:grid-cols-12">
          <Reveal direction="left" className="lg:col-span-5">
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-gradient-to-br from-maroon-900 via-maroon-800 to-maroon-700 ring-1 ring-ink-900/5">
              <div aria-hidden className="absolute inset-0 bg-grain opacity-30" />
              <svg
                aria-hidden
                viewBox="0 0 200 200"
                className="absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient id="founderGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fbf3e6" stopOpacity="0.22" />
                    <stop offset="1" stopColor="#fbf3e6" stopOpacity="0.04" />
                  </linearGradient>
                </defs>
                <circle cx="100" cy="80" r="34" fill="url(#founderGrad)" />
                <path
                  d="M40 200v-22c0-22 18-40 40-40h40c22 0 40 18 40 40v22z"
                  fill="url(#founderGrad)"
                />
              </svg>
              <div className="absolute inset-x-6 bottom-6 text-cream-50">
                <p className="text-xs uppercase tracking-[0.3em] text-cream-100/70">Founder</p>
                <p className="font-display text-3xl">Coach Tina Sioson</p>
              </div>
            </div>
          </Reveal>

          <Reveal direction="right" className="lg:col-span-7">
            <span className="chip"><IconSparkle className="h-3 w-3" /> Founder</span>
            <h2 className="mt-4 text-display-md text-balance text-ink-900">
              A coach for leaders who refuse to choose between performance and humanity.
            </h2>
            <div className="mt-6 space-y-5 text-pretty text-ink-400">
              <p>
                Coach Tina spent over fifteen years inside HR and OD roles across
                Philippine financial services, retail, and education before
                stepping out to build MCPS Consulting in 2014.
              </p>
              <p>
                Her work sits at the intersection of executive coaching,
                organizational development, and culture design. She is an ICF
                Professional Certified Coach, a Hogan-certified assessor, and a
                long-time student of compassion-focused leadership.
              </p>
              <p>
                When she isn't coaching, she's writing, speaking, and producing
                the educational content that anchors the Learning Hub here.
              </p>
            </div>

            <h3 className="mt-10 text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
              Credentials
            </h3>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {credentials.map((c) => (
                <li key={c} className="flex items-start gap-2 text-sm text-ink-900">
                  <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" />
                  {c}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* ─── Values ───────────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden surface-warm py-24 md:py-28">
        <div className="container-x">
          <SectionHeading
            eyebrow="What we believe"
            title="Four convictions we don't compromise on."
            align="center"
          />
          <RevealStagger className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {values.map(({ Icon, title, body }) => (
              <RevealItem key={title} className="card p-7">
                <Icon className="h-6 w-6 text-maroon-800" />
                <h3 className="mt-5 font-display text-xl text-ink-900">{title}</h3>
                <p className="mt-2 text-sm text-ink-400">{body}</p>
              </RevealItem>
            ))}
          </RevealStagger>
        </div>
      </section>

      {/* ─── Team ─────────────────────────────────────────────────────── */}
      <section className="container-x py-24 md:py-28">
        <SectionHeading
          eyebrow="Team"
          title="Small on purpose."
          description="Two principals, a curated network of associate coaches, and outsourced specialists for media and finance. We stay deliberately small so depth never slips."
        />
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {team.map((m) => (
            <Reveal key={m.name}>
              <article className="card p-8">
                <div className="flex items-center gap-4">
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-brand font-display text-xl text-cream-50">
                    {m.name
                      .split(" ")
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join("")}
                  </div>
                  <div>
                    <h3 className="font-display text-xl text-ink-900">{m.name}</h3>
                    <p className="text-sm text-maroon-800">{m.role}</p>
                  </div>
                </div>
                <p className="mt-5 text-pretty text-ink-400">{m.bio}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ─── Timeline ─────────────────────────────────────────────────── */}
      <section className="container-x pb-24 md:pb-32">
        <SectionHeading eyebrow="Milestones" title="The road so far." />
        <ol className="mt-10 space-y-0 border-l border-maroon-700/15 pl-8">
          {milestones.map((m, i) => (
            <Reveal key={m.year} delay={i * 0.05}>
              <li className="relative pb-8 last:pb-0">
                <span
                  aria-hidden
                  className="absolute -left-[2.4rem] top-1.5 grid h-4 w-4 place-items-center rounded-full bg-cream-50 ring-2 ring-maroon-700"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-maroon-700" />
                </span>
                <p className="font-display text-2xl text-ink-900">{m.year}</p>
                <p className="mt-1 text-ink-400">{m.note}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>
    </>
  );
}
