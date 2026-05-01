"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { services } from "@/data/services";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { RevealStagger, RevealItem } from "@/components/ui/Reveal";
import { IconArrowUpRight } from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

export function ServicesPreview() {
  return (
    <section className="relative isolate overflow-hidden py-24 md:py-32">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 top-1/3 -z-10 h-72 w-72 rounded-full bg-gold-400/15 blur-3xl"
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
    maroon: "bg-maroon-50 text-maroon-800",
    gold: "bg-cream-100 text-gold-600",
    ink: "bg-ink-50 text-ink-700",
  } as const;

  return (
    <Link href={href} className="group relative block h-full">
      <motion.article
        whileHover={{ y: -6 }}
        transition={{ type: "spring", stiffness: 280, damping: 22 }}
        className="card card-hover relative h-full overflow-hidden p-7"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-gradient-brand opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-25"
        />

        <div
          className={cn(
            "grid h-12 w-12 place-items-center rounded-2xl",
            accents[accent],
          )}
        >
          <Icon className="h-6 w-6" />
        </div>

        <h3 className="mt-6 font-display text-2xl text-ink-900">{title}</h3>
        <p className="mt-3 text-pretty text-ink-400">{summary}</p>

        <div className="mt-7 flex items-center gap-1.5 text-sm font-medium text-maroon-800">
          <span className="underline-grow">Learn more</span>
          <IconArrowUpRight className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </motion.article>
    </Link>
  );
}
