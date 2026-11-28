import * as React from "react";
import { Reveal } from "@/components/ui/Reveal";
import { Aurora } from "@/components/ui/Aurora";
import { cn } from "@/lib/utils";

interface PageHeroProps {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
  children?: React.ReactNode;
  /** A small button set on the title's line, so it adds no height. */
  action?: React.ReactNode;
}

/**
 * The title band at the top of every inner page.
 *
 * Compact since the client's revision of 9 November 2026: each page is
 * now just its plain name ("Events", "Newsletter", "Services Offered"),
 * with no eyebrow chip, tagline or buttons, and far less space above
 * and below it. `eyebrow`, `description` and `children` still work for
 * the few pages that keep them (Privacy, Terms, Portfolio).
 */
export function PageHero({
  eyebrow,
  title,
  description,
  align = "left",
  className,
  children,
  action,
}: PageHeroProps) {
  return (
    <section
      className={cn(
        "hero-band relative isolate overflow-hidden grain-overlay surface-warm pt-8 pb-6 md:pt-10 md:pb-8",
        className,
      )}
    >
      <Aurora variant="honey" />

      <div className="container-x">
        <Reveal
          className={cn(
            "max-w-3xl",
            align === "center" && "mx-auto text-center",
          )}
        >
          {eyebrow ? <span className="chip mb-3">{eyebrow}</span> : null}
          {action ? (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <h1 className="text-display-md text-balance text-ink-900">{title}</h1>
              {action}
            </div>
          ) : (
            <h1 className="text-display-md text-balance text-ink-900">{title}</h1>
          )}
          {description ? (
            <p className="mt-3 max-w-2xl text-pretty text-base leading-relaxed text-ink-400">
              {description}
            </p>
          ) : null}
          {children ? <div className="mt-4 flex flex-wrap gap-3">{children}</div> : null}
        </Reveal>
      </div>
    </section>
  );
}
