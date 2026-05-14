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
 * Cover banner for a service card.
 *
 * Composition:
 *   - 4:3 aspect (taller than the previous 16:7 banner) so group
 *     photos breathe without squishing people's faces.
 *   - Photo fills via object-cover with object-center positioning.
 *   - Overlay confined to the bottom 60% (the title strip) so the
 *     upper part of the image stays visible. No more heavy top-down
 *     dark wash.
 *   - Falls back to the brand gradient if the image fails to load.
 */
export function ServiceCover({ slug, title, image, accent }: Props) {
  const [hasImage, setHasImage] = React.useState(true);
  const Icon = iconBySlug[slug] ?? IconCompass;

  return (
    <div
      className={cn(
        "relative aspect-[4/3] overflow-hidden bg-gradient-to-br text-cream-50",
        accentMap[accent],
      )}
    >
      {hasImage ? (
        <Image
          src={image}
          alt=""
          fill
          sizes="(min-width: 1024px) 640px, 100vw"
          className="object-cover object-center"
          onError={() => setHasImage(false)}
        />
      ) : null}

      {/* Bottom-only legibility gradient. Top half of the image stays clear. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-cocoa-900/95 via-cocoa-900/55 to-transparent"
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-grain opacity-20" />

      {/* Icon in a soft glass chip top-right, no longer floating raw on the photo */}
      <span className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-2xl bg-cocoa-900/55 text-cream-50 backdrop-blur">
        <Icon className="h-5 w-5" />
      </span>

      <h2 className="absolute inset-x-7 bottom-6 z-10 max-w-md font-display text-3xl leading-tight">
        {title}
      </h2>
    </div>
  );
}
