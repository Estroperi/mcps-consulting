import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { services } from "@/data/services";
import { IconArrowRight, IconCheck } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Services",
  description:
    "MCPS service lines: executive coaching, corporate training, organizational development, wellbeing programs, performance systems, and keynotes.",
};

const accentMap = {
  maroon: "from-maroon-800 to-maroon-700 text-cream-50",
  gold: "from-gold-500 to-maroon-700 text-cream-50",
  ink: "from-ink-700 to-ink-900 text-cream-50",
} as const;

const process = [
  { step: "01", title: "Listen", body: "Discovery conversation, stakeholder interviews, light data review." },
  { step: "02", title: "Diagnose", body: "Surface patterns, identify the real lever, agree on outcomes." },
  { step: "03", title: "Design", body: "Bespoke program — never off-the-shelf. Built around your context." },
  { step: "04", title: "Deliver", body: "Run the program with care: facilitation, coaching, and reinforcement." },
  { step: "05", title: "Embed", body: "Rituals, manager toolkits, follow-through coaching to make it stick." },
];

export default function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="Services"
        title={
          <>
            Programs designed around <span className="italic font-light gradient-text">your</span> people.
          </>
        }
        description="Six service lines, infinite combinations. Every engagement is custom-shaped to your context — no recycled decks, no buzzword bingo."
      >
        <Link href="/schedule" className="btn-primary">
          Book a discovery call <IconArrowRight />
        </Link>
        <Link href="/portfolio" className="btn-ghost">
          See past engagements
        </Link>
      </PageHero>

      {/* ─── Service deep dives ──────────────────────────────────────── */}
      <section className="container-x py-12 md:py-20">
        <RevealStagger className="grid gap-5 lg:grid-cols-2">
          {services.map((s) => (
            <RevealItem key={s.slug} className="h-full">
              <article
                id={s.slug}
                className="group flex h-full scroll-mt-32 flex-col overflow-hidden rounded-3xl bg-blush-50 shadow-card ring-1 ring-ink-900/5 transition-all hover:-translate-y-1 hover:shadow-warm-glow"
              >
                <div
                  className={cn(
                    "relative flex aspect-[16/7] items-end overflow-hidden bg-gradient-to-br p-7",
                    accentMap[s.accent],
                  )}
                >
                  <div aria-hidden className="absolute inset-0 bg-grain opacity-25" />
                  <s.Icon className="absolute right-6 top-6 h-10 w-10 text-cream-50/80" />
                  <h2 className="relative z-10 max-w-md font-display text-3xl">
                    {s.title}
                  </h2>
                </div>

                <div className="flex flex-1 flex-col p-7">
                  <p className="text-pretty text-ink-400">{s.summary}</p>

                  <ul className="mt-6 space-y-2">
                    {s.outcomes.map((o) => (
                      <li key={o} className="flex items-start gap-2 text-sm text-ink-900">
                        <IconCheck className="mt-0.5 h-4 w-4 text-maroon-800" />
                        {o}
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/schedule"
                    className="mt-auto inline-flex items-center gap-1.5 self-start pt-7 text-sm font-medium text-maroon-800"
                  >
                    <span className="underline-grow">Talk to us about this</span>
                    <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </article>
            </RevealItem>
          ))}
        </RevealStagger>
      </section>

      {/* ─── How we work ─────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden surface-warm py-24 md:py-32">
        <div className="container-x">
          <SectionHeading
            eyebrow="The process"
            title="A five-step engagement model."
            description="Same shape, every time. The depth of each step flexes with your scale and stakes."
          />
          <RevealStagger className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-5">
            {process.map((p) => (
              <RevealItem key={p.step} className="card p-7">
                <span className="font-display text-3xl text-maroon-800">{p.step}</span>
                <h3 className="mt-3 font-display text-xl text-ink-900">{p.title}</h3>
                <p className="mt-2 text-sm text-ink-400">{p.body}</p>
              </RevealItem>
            ))}
          </RevealStagger>
        </div>
      </section>

      {/* ─── CTA strip ───────────────────────────────────────────────── */}
      <section className="container-x py-20">
        <Reveal>
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-ink-900 p-10 text-cream-50 md:flex-row md:items-center md:p-14">
            <div>
              <h3 className="font-display text-3xl">Not sure where to start?</h3>
              <p className="mt-2 text-cream-100/80">
                Book a 30-min discovery call. We'll listen first, then point you at the right service.
              </p>
            </div>
            <Link
              href="/schedule"
              className="inline-flex items-center gap-2 rounded-full bg-cream-50 px-6 py-3 text-sm font-medium text-ink-900 transition hover:-translate-y-0.5"
            >
              Schedule a call <IconArrowRight />
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
