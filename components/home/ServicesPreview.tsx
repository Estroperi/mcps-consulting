"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { services } from "@/data/services";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { Ornament } from "@/components/ui/Ornament";
import { IconArrowUpRight } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export function ServicesPreview() {
  return (
    <section className="relative isolate overflow-hidden py-32 md:py-40">
      <Ornament className="-left-32 top-20 opacity-50" size={520} />
      <div
        aria-hidden
        className="pointer-events-none absolute right-1/4 bottom-10 -z-10 h-80 w-80 rounded-full bg-gold-400/20 blur-3xl"
      />
      <div className="container-x">
        <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <SectionHeading
            eyebrow="What we do"
            title={
              <>
                Programs that move people <span className="italic font-light gradient-text">and</span> the business.
              </>
            }
            description="Six service lines, one philosophy: design experiences that respect humans and produce measurable results."
            className="md:max-w-2xl"
          />
          <Link
            href="/services"
            className="hidden md:inline-flex btn-ghost shrink-0"
          >
            View all services
            <IconArrowUpRight />
          </Link>
        </div>

        <RevealStagger className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <RevealItem key={s.slug}>
              <ServiceCard
                title={s.title}
                summary={s.summary}
                Icon={s.Icon}
                accent={s.accent}
                href={`/services#${s.slug}`}
              />
            </RevealItem>
          ))}
        </RevealStagger>
      </div>
    </section>
  );
}

function ServiceCard({
  title,
  summary,
  Icon,
  accent,
  href,
}: {
  title: string;
  summary: string;
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  accent: "maroon" | "gold" | "ink";
  href: string;
}) {
  const accents = {
    maroon: "bg-maroon-100 text-maroon-800 ring-maroon-700/15",
    gold: "bg-sand-100 text-gold-600 ring-gold-600/20",
    ink: "bg-bone-100 text-cocoa-700 ring-cocoa-700/15",
  } as const;

  return (
    <Link href={href} className="group relative block h-full">
      <motion.article
        whileHover={{ y: -8 }}
        transition={{ type: "spring", stiffness: 280, damping: 22 }}
        className="card card-hover gradient-border relative h-full overflow-hidden p-8 md:p-9"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gradient-brand opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-30"
        />

        <div
          className={cn(
            "grid h-14 w-14 place-items-center rounded-2xl ring-1 transition-transform group-hover:rotate-[-4deg] group-hover:scale-110",
            accents[accent],
          )}
        >
          <Icon className="h-7 w-7" />
        </div>

        <h3 className="mt-7 font-display text-3xl text-ink-900">{title}</h3>
        <p className="mt-3 text-pretty text-base text-ink-400">{summary}</p>

        <div className="mt-8 flex items-center gap-1.5 text-sm font-medium text-maroon-800">
          <span className="underline-grow">Learn more</span>
          <IconArrowUpRight className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </motion.article>
    </Link>
  );
}
