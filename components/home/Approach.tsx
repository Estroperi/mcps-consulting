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
    <section className="relative isolate overflow-hidden surface-deep py-32 text-sand-50 md:py-40">
      <Aurora variant="deep" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-grain opacity-40" />

      <div className="container-x">
        <Reveal className="max-w-3xl">
          <span className="chip bg-maroon-800/30 text-sand-50">How we work</span>
          <h2 className="mt-5 text-display-md text-balance">
            Four commitments we make on every engagement.
          </h2>
        </Reveal>

        <RevealStagger className="mt-20 grid gap-px overflow-hidden rounded-[2rem] bg-sand-50/10 sm:grid-cols-2">
          {pillars.map(({ Icon, title, body }, i) => (
            <RevealItem
              key={title}
              className="group relative bg-cocoa-900/85 p-10 transition-all hover:bg-maroon-900/60 backdrop-blur md:p-12"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gold-400/15 blur-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              />
              <span
                className="inline-block font-display text-sm font-light text-gold-400/70"
              >
                0{i + 1}
              </span>
              <Icon className="mt-4 h-9 w-9 text-gold-400 transition-transform duration-500 group-hover:scale-110 group-hover:rotate-[-6deg]" />
              <h3 className="mt-6 font-display text-3xl">{title}</h3>
              <p className="mt-3 text-base leading-relaxed text-sand-50/85">{body}</p>
            </RevealItem>
          ))}
        </RevealStagger>
      </div>
    </section>
  );
}
