import { Reveal, RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { Aurora } from "@/components/ui/Aurora";
import {
  IconCompass,
  IconHeart,
  IconLightning,
  IconShield,
} from "@/components/icons/Icon";

/** Mirrors the four MCPS Core Values (Integrity · Partnership · Agility · Progress)
 *  — kept in Coach Tina's voice and tied to how each shows up in engagements. */
const pillars = [
  {
    Icon: IconShield,
    title: "Integrity",
    body: "Honesty, ethics, and accountability — the foundation of trust we build into every partnership.",
  },
  {
    Icon: IconHeart,
    title: "Partnership",
    body: "We collaborate deeply. Solutions are co-created, anchored in empathy, respect, and shared purpose.",
  },
  {
    Icon: IconLightning,
    title: "Agility & Adaptability",
    body: "We thrive in change — designing creative, adaptive, and relevant approaches to every challenge.",
  },
  {
    Icon: IconCompass,
    title: "Progress",
    body: "Continuous growth and innovation — for individuals, organizations, and the communities we serve.",
  },
];

export function Approach() {
  return (
    <section className="relative isolate overflow-hidden surface-deep py-32 text-sand-50 md:py-40">
      <Aurora variant="deep" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-grain opacity-40" />

      <div className="container-x">
        <Reveal className="max-w-3xl">
          <span className="chip bg-maroon-800/30 text-sand-50">Our Core Values</span>
          <h2 className="mt-5 text-display-md text-balance">
            Integrity. Partnership. Agility. <span className="accent-ital text-gold-400">Progress.</span>
          </h2>
          <p className="mt-4 text-base text-sand-50/80">
            The four convictions that shape every engagement — and the reason
            organizations partner with us through change, not around it.
          </p>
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
