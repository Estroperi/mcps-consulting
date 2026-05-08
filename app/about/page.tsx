import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import {
  IconArrowRight,
  IconHeart,
  IconCompass,
  IconLightning,
  IconSparkle,
  IconUsers,
  IconStar,
  IconShield,
} from "@/components/icons/Icon";

export const metadata: Metadata = {
  title: "About",
  description:
    "MCPS Human Resource Consulting Services is a trusted partner in Human Capital Transformation, founded by Coach Tina Sioson — Leadership Coach, Speaker, and President of ICF Philippines.",
};

/* ─── Pulled from Coach Tina's official bio + MCPS profile ─────────────── */

const credentials = [
  "ICF Credentialed Coach (USA)",
  "Human Systems Dynamics (HSD) Practitioner, USA",
  "Leadership in International Management — Philippines",
  "The Leadership Circle — Asia Pacific",
  "Clifton StrengthsFinder — Singapore",
  "Prosci ADKAR Change Management — Singapore",
  "OD Graduate School Courses — Ateneo de Manila University",
  "Masters in Human Resource Management — UST",
];

const recognitions = [
  {
    Icon: IconStar,
    title: "Top 15 Motivational Content Creators",
    body: "Recognized among the country's most influential leadership voices.",
  },
  {
    Icon: IconShield,
    title: "Fr. Angel de Blas Award",
    body: "Pontifical and Royal University of Santo Tomas Manila.",
  },
  {
    Icon: IconUsers,
    title: "President · ICF Philippines",
    body: "Currently leading the Philippine Chapter of the International Coaching Federation.",
  },
  {
    Icon: IconCompass,
    title: "Board of Trustee · ECPay",
    body: "Sitting on the board of one of the country's leading payments platforms.",
  },
];

/** The four real MCPS Core Values straight from the company profile. */
const coreValues = [
  {
    Icon: IconShield,
    title: "Integrity",
    body: "We act with honesty, ethics, and accountability — ensuring trust in every partnership.",
  },
  {
    Icon: IconHeart,
    title: "Partnership",
    body: "We collaborate deeply, co-creating solutions anchored in empathy, respect, and shared purpose.",
  },
  {
    Icon: IconLightning,
    title: "Agility & Adaptability",
    body: "We thrive in change, designing creative, adaptive, and relevant approaches to every challenge.",
  },
  {
    Icon: IconCompass,
    title: "Progress",
    body: "We believe in continuous growth and innovation — for individuals, organizations, and the communities we serve.",
  },
];

const pastRoles = [
  "Former Vice President · Business HR & Talent Management — Globe Telecom",
  "Former Project Director · Project Ignite (PH) — ICF Foundation US",
  "Former Director for Partnerships — ICF Philippines",
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Our story"
        title={
          <>
            Made for <span className="accent-ital gradient-text">courageous</span> and purposeful solutions.
          </>
        }
        description="MCPS Human Resource Consulting Services is a trusted partner in Human Capital Transformation. Guided by Coach Tina's belief that leadership begins with self-awareness, authenticity, and courage — we help organizations and leaders thrive amid change."
      >
        <Link href="/schedule" className="btn-primary">
          Talk to us <IconArrowRight />
        </Link>
        <Link href="/services" className="btn-ghost">
          See what we do
        </Link>
      </PageHero>

      {/* ─── Vision + Mission ────────────────────────────────────────── */}
      <section className="container-x py-16 md:py-20">
        <div className="grid gap-6 md:grid-cols-2">
          <Reveal>
            <article className="card gradient-border h-full p-8 md:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.32em] text-maroon-800">
                Our Vision
              </p>
              <p className="mt-4 font-display text-display-md text-balance text-ink-900">
                Better Leaders for a More <span className="accent-ital gradient-text">Empowered</span> World.
              </p>
            </article>
          </Reveal>
          <Reveal>
            <article className="card h-full p-8 md:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.32em] text-maroon-800">
                Our Mission
              </p>
              <p className="mt-4 text-pretty text-lg leading-relaxed text-ink-900">
                To partner with organizations that choose to be{" "}
                <span className="font-medium">active catalysts and positive influencers of goodness</span>
                {" "}— driving global sustainability, people empowerment, and purposeful leadership.
              </p>
            </article>
          </Reveal>
        </div>
      </section>

      {/* ─── Founder feature ─────────────────────────────────────────── */}
      <section className="container-x py-16 md:py-24">
        <div className="grid items-center gap-14 lg:grid-cols-12">
          <Reveal direction="left" className="lg:col-span-5">
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-gradient-to-br from-maroon-900 via-maroon-800 to-maroon-700 ring-1 ring-cocoa-700/10 shadow-warm-glow">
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
                <p className="text-xs uppercase tracking-[0.3em] text-cream-100/80">
                  Founder · ICF PCC · HSD Practitioner
                </p>
                <p className="mt-1 font-display text-3xl">Coach Tina Sioson</p>
                <p className="font-script text-2xl text-gold-400/90 -rotate-1 mt-1">
                  ask tina sioson
                </p>
              </div>
            </div>
          </Reveal>

          <Reveal direction="right" className="lg:col-span-7">
            <span className="chip">
              <IconSparkle className="h-3 w-3" /> Founder & Lead Consultant
            </span>
            <h2 className="mt-4 text-display-md text-balance text-ink-900">
              A coach for leaders who refuse to choose between <span className="accent-ital gradient-text">performance</span> and humanity.
            </h2>
            <div className="mt-6 space-y-5 text-pretty text-ink-400">
              <p>
                Coach Tina is a respected Leadership Coach, Speaker, and Human
                Capital Strategist known for her ability to ignite courageous
                conversations that lead to purposeful leadership and authentic
                transformation.
              </p>
              <p>
                As Founder and Lead Consultant of MCPS Consulting, she partners
                with organizations and leaders to navigate change, strengthen
                culture, and elevate leadership effectiveness. Her work blends
                strategic thinking with human insight — enabling individuals,
                teams, and organizations to achieve sustainable progress.
              </p>
              <p>
                She has coached hundreds of leaders — from first-line managers
                to CEOs and board members — and currently serves as{" "}
                <span className="font-medium text-ink-900">
                  President of the Philippines Chapter of the International
                  Coaching Federation (ICF)
                </span>
                .
              </p>
              <blockquote className="mt-6 rounded-2xl border-l-4 border-maroon-700 bg-bone-50 p-5 font-display text-lg italic leading-relaxed text-cocoa-800">
                &ldquo;I empower leaders and people who have chosen to help
                themselves so they can be active contributors to the growth and
                transformation of individuals, teams, organizations, and
                nations.&rdquo;
                <footer className="mt-3 font-sans text-xs not-italic uppercase tracking-[0.22em] text-maroon-800">
                  — Coach Tina Sioson
                </footer>
              </blockquote>
            </div>

            <h3 className="mt-10 text-xs font-semibold uppercase tracking-[0.22em] text-maroon-800">
              Past Roles
            </h3>
            <ul className="mt-3 space-y-1.5">
              {pastRoles.map((r) => (
                <li
                  key={r}
                  className="flex items-start gap-2 text-sm text-ink-900"
                >
                  <span
                    aria-hidden
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500"
                  />
                  {r}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* ─── Recognitions strip ──────────────────────────────────────── */}
      <section className="container-x pb-16">
        <RevealStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {recognitions.map((r) => (
            <RevealItem key={r.title} className="card p-6">
              <r.Icon className="h-6 w-6 text-gold-500" />
              <p className="mt-4 font-display text-lg text-ink-900">{r.title}</p>
              <p className="mt-2 text-sm text-ink-400">{r.body}</p>
            </RevealItem>
          ))}
        </RevealStagger>
      </section>

      {/* ─── Credentials block ───────────────────────────────────────── */}
      <section className="container-x py-16">
        <Reveal>
          <div className="rounded-3xl bg-cocoa-900 p-10 text-cream-50 md:p-16">
            <div aria-hidden className="absolute inset-0 bg-grain opacity-15" />
            <p className="text-xs font-semibold uppercase tracking-[0.32em] text-gold-400">
              Credentials & Certifications
            </p>
            <h2 className="mt-4 font-display text-display-md text-balance">
              Decades of practice. <span className="accent-ital text-gold-400">Globally credentialed.</span>
            </h2>
            <ul className="mt-10 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {credentials.map((c) => (
                <li key={c} className="flex items-start gap-3">
                  <span
                    aria-hidden
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-400"
                  />
                  <span className="text-sm text-cream-100/85">{c}</span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>

      {/* ─── Core Values ─────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden surface-warm py-28 md:py-36">
        <div className="container-x">
          <SectionHeading
            eyebrow="Core Values"
            title={
              <>
                Four convictions we <span className="accent-ital gradient-text">don&rsquo;t</span> compromise on.
              </>
            }
            description="Integrity. Partnership. Agility. Progress. The lines we won&rsquo;t cross — and the principles that shape every program, conversation, and engagement."
            align="center"
          />
          <RevealStagger className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {coreValues.map(({ Icon, title, body }) => (
              <RevealItem key={title} className="card card-hover gradient-border p-8">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-maroon-100 text-maroon-800 ring-1 ring-maroon-700/15">
                  <Icon className="h-7 w-7" />
                </span>
                <h3 className="mt-6 font-display text-2xl text-ink-900">{title}</h3>
                <p className="mt-3 text-base text-ink-400">{body}</p>
              </RevealItem>
            ))}
          </RevealStagger>
        </div>
      </section>

      {/* ─── Closing belief ──────────────────────────────────────────── */}
      <section className="container-x py-20 md:py-28">
        <Reveal>
          <div className="mx-auto max-w-4xl text-center">
            <p className="font-script text-4xl text-maroon-700/80 -rotate-2">
              what we believe
            </p>
            <p className="mt-6 font-display text-display-md text-balance text-ink-900">
              Better leaders create <span className="accent-ital gradient-text">better workplaces</span>{" "}— and better workplaces build a more empowered world.
            </p>
            <p className="mt-6 text-base text-ink-400">
              Through capability building, coaching, and consulting, Coach Tina
              and the MCPS team champion empowered leaders who create lasting,
              positive impact in an ever-evolving world.
            </p>
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <Link href="/services" className="btn-primary">
                See our services <IconArrowRight />
              </Link>
              <Link href="/schedule" className="btn-ghost">
                Book a discovery call
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
