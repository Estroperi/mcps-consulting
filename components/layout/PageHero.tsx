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
}

/** Standardized hero block for inner pages — keeps spacing consistent. */
export function PageHero({
  eyebrow,
  title,
  description,
  align = "left",
  className,
  children,
}: PageHeroProps) {
  return (
    <section
      className={cn(
        "relative isolate overflow-hidden grain-overlay surface-warm pt-24 pb-20 md:pt-36 md:pb-28",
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
          {eyebrow ? <span className="chip mb-4">{eyebrow}</span> : null}
          <h1 className="text-display-lg text-balance text-ink-900">{title}</h1>
          {description ? (
            <p className="mt-6 max-w-2xl text-pretty text-lg leading-relaxed text-ink-400">
              {description}
            </p>
          ) : null}
          {children ? <div className="mt-8 flex flex-wrap gap-3">{children}</div> : null}
        </Reveal>
      </div>
    </section>
  );
}
