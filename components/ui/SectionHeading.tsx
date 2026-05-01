import * as React from "react";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";

interface SectionHeadingProps {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
}

/** Standard section header used across pages. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  className,
}: SectionHeadingProps) {
  return (
    <Reveal
      className={cn(
        "max-w-3xl",
        align === "center" && "mx-auto text-center",
        className,
      )}
    >
      {eyebrow ? <span className="chip mb-4">{eyebrow}</span> : null}
      <h2 className="text-display-md text-balance text-ink-900">
        {title}
      </h2>
      {description ? (
        <p className="mt-5 text-pretty text-lg leading-relaxed text-ink-400">
          {description}
        </p>
      ) : null}
    </Reveal>
  );
}
