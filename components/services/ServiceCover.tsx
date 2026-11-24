"use client";

import * as React from "react";
import Image from "next/image";
import {
  IconCompass,
  IconUsers,
  IconLightning,
  IconLeaf,
  IconHeart,
} from "@/components/icons/Icon";
import { cn } from "@/lib/utils";

const accentMap = {
  maroon: "from-maroon-800 to-maroon-700",
  gold: "from-gold-500 to-maroon-700",
  ink: "from-ink-700 to-ink-900",
} as const;

// Icon lookup by service slug — keeps the prop boundary serializable.
const iconBySlug: Record<string, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  "executive-team-coaching": IconCompass,
  "leadership-development-succession": IconUsers,
  "change-readiness-transition": IconLightning,
  "culture-transformation-org-design": IconLeaf,
  "keynote-speakership-facilitation": IconHeart,
};

interface Props {
  slug: string;
  title: string;
  image: string;
  accent: "maroon" | "gold" | "ink";
}

/**
 * Cover banner for a service card. Falls back to the existing gradient
 * if the cover image at `/services/<slug>.jpg` isn't present yet.
 */
export function ServiceCover({ slug, title, image, accent }: Props) {
  const [hasImage, setHasImage] = React.useState(true);
  const Icon = iconBySlug[slug] ?? IconCompass;

  return (
    <div
      className={cn(
        "relative flex aspect-[16/7] items-end overflow-hidden bg-gradient-to-br p-7 text-cream-50",
        accentMap[accent],
      )}
    >
      {hasImage ? (
        <Image
          src={image}
          alt=""
          fill
          sizes="(min-width: 1024px) 640px, 100vw"
          className="object-cover"
          onError={() => setHasImage(false)}
        />
      ) : null}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-cocoa-900/85 via-cocoa-900/55 to-cocoa-900/25"
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-grain opacity-25" />
      <Icon className="absolute right-6 top-6 h-10 w-10 text-cream-50/85" />
      <h2 className="relative z-10 max-w-md font-display text-3xl">{title}</h2>
    </div>
  );
}

/**
 * The card heading without a photo: the client's revision of 25 November
 * 2026 took the pictures off the service cards. Title and the service's
 * icon, on the card itself.
 */
export function ServiceHeading({ slug, title }: { slug: string; title: string }) {
  const Icon = iconBySlug[slug] ?? IconCompass;
  return (
    <div className="flex items-start justify-between gap-4 px-7 pt-7">
      <h2 className="text-balance font-display text-2xl leading-tight text-ink-900 md:text-[1.7rem]">{title}</h2>
      <span
        aria-hidden
        className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-maroon-100 text-maroon-800 ring-1 ring-maroon-700/15 transition group-hover:bg-maroon-800 group-hover:text-cream-50"
      >
        <Icon className="h-6 w-6" />
      </span>
    </div>
  );
}
