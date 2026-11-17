import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { services } from "@/data/services";
import { ServiceCover } from "@/components/services/ServiceCover";
import { IconArrowRight, IconCheck } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";
import { ServiceInquiry } from "@/components/services/ServiceInquiryDialog";

/** Which inquiry reason a service files under in the Consultant's Inquiries. */
function reasonFor(slug: string): "consult" | "training" | "speaking" {
  if (slug.includes("keynote")) return "speaking";
  if (slug.includes("leadership-development")) return "training";
  return "consult";
}

export const metadata: Metadata = {
  title: "Services",
  description:
    "MCPS service lines: executive coaching, corporate training, organizational development, wellbeing programs, performance systems, and keynotes.",
};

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
      {/* "Services Offered", with no eyebrow, tagline or "Book a
          discovery call" (client, 9 November 2026). */}
      <PageHero
        title="Services Offered"
        action={
          <Link href="/portfolio" className="btn-ghost px-5 py-2 text-sm">
            See past engagements
          </Link>
        }
      />

      {/* ─── Service deep dives ──────────────────────────────────────── */}
      <section className="container-x pb-10 pt-2">
        {/* Two over three on a wide screen (a 6-column grid: the first two
            span 3, the rest span 2), so an odd count never leaves one card
            on its own. */}
        <RevealStagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
          {services.map((s, i) => (
            <RevealItem
              key={s.slug}
              className={cn(
                "h-full",
                services.length % 2 === 1 && i >= services.length - 3
                  ? "lg:col-span-2"
                  : "lg:col-span-3",
                // On two columns the odd one out spans the row.
                services.length % 2 === 1 && i === services.length - 1 && "sm:col-span-2 lg:col-span-2",
              )}
            >
              {/* Clicking a service opens its form in a pop-up (client,
                  17 November 2026). The whole card is the button. */}
              <ServiceInquiry
                service={s.title}
                reason={reasonFor(s.slug)}
                className="block h-full w-full text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-maroon-700/25 rounded-3xl"
              >
              <article
                id={s.slug}
                className="group flex h-full scroll-mt-32 flex-col overflow-hidden rounded-3xl bg-blush-50 shadow-card ring-1 ring-ink-900/5 transition-all hover:-translate-y-1 hover:shadow-warm-glow"
              >
                <ServiceCover
                  slug={s.slug}
                  title={s.title}
                  image={s.image}
                  accent={s.accent}
                />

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

                  <span className="mt-auto inline-flex items-center gap-1.5 self-start pt-7 text-sm font-medium text-maroon-800">
                    <span className="underline-grow">Talk to us about this</span>
                    <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </article>
              </ServiceInquiry>
            </RevealItem>
          ))}
        </RevealStagger>
      </section>

      {/* ─── How we work ─────────────────────────────────────────────── */}
      <section className="relative isolate overflow-hidden surface-warm py-12 md:py-16">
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
      <section className="container-x py-10">
        <Reveal>
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-ink-900 p-8 text-cream-50 md:flex-row md:items-center md:p-10">
            <div>
              <h3 className="font-display text-3xl">Not sure where to start?</h3>
              <p className="mt-2 text-cream-100/80">
                Tell us what you're working on. We'll listen first, then point you at the right service.
              </p>
            </div>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-full bg-cream-50 px-6 py-3 text-sm font-medium text-ink-900 transition hover:-translate-y-0.5"
            >
              Contact us <IconArrowRight />
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
