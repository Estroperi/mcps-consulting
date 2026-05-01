import { SectionHeading } from "@/components/ui/SectionHeading";
import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { Aurora } from "@/components/ui/Aurora";
import {
  IconCompass,
  IconUsers,
  IconLightning,
  IconHeart,
} from "@/components/icons/Icon";

const pillars = [
  {
    Icon: IconHeart,
    title: "Human-first, always",
    body: "Every program starts with people, not pipelines. We design for dignity and produce results because of it — not in spite of it.",
  },
  {
    Icon: IconCompass,
    title: "Diagnose before prescribing",
    body: "We refuse to drop a ready-made deck. The first session is always listening — to leaders, to teams, to what isn't being said.",
  },
  {
    Icon: IconUsers,
    title: "Built for Filipino context",
    body: "Generic global frameworks don't fit local culture. We adapt — and sometimes scrap — the textbook to make programs land.",
  },
  {
    Icon: IconLightning,
    title: "Reinforced, not one-and-done",
    body: "Workshops without follow-through don't change behavior. Every engagement bakes in coaching, rituals, and review cadences.",
  },
];

export function Approach() {
  return (
    <section className="relative isolate overflow-hidden surface-deep py-24 text-cream-50 md:py-32">
      <Aurora variant="deep" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-grain opacity-30" />

      <div className="container-x">
        <Reveal className="max-w-3xl">
          <span className="chip bg-maroon-800/30 text-cream-50">How we work</span>
          <h2 className="mt-4 text-display-md text-balance">
            Four commitments we make on every engagement.
          </h2>
        </Reveal>

        <RevealStagger className="mt-16 grid gap-px overflow-hidden rounded-3xl bg-cream-50/10 sm:grid-cols-2">
          {pillars.map(({ Icon, title, body }) => (
            <RevealItem
              key={title}
              className="group relative bg-ink-900/80 p-8 transition-all hover:bg-maroon-900/60 backdrop-blur"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-gold-400/10 blur-2xl opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              />
              <Icon className="h-7 w-7 text-gold-400 transition-transform duration-500 group-hover:scale-110" />
              <h3 className="mt-5 font-display text-2xl">{title}</h3>
              <p className="mt-3 text-cream-100/80">{body}</p>
            </RevealItem>
          ))}
        </RevealStagger>
      </div>
    </section>
  );
}
