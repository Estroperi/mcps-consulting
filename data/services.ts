/**
 * MCPS Consulting — Areas of Expertise.
 *
 * Lifted directly from the official "About MCPS Consulting" profile so
 * the site copy and the marketing collateral stay in sync. Five service
 * lines, each with a Coach-Tina-voice summary and a few representative
 * outcomes drawn from her engagement language.
 */

import type { ComponentType, SVGProps } from "react";
import {
  IconCompass,
  IconUsers,
  IconLightning,
  IconLeaf,
  IconHeart,
} from "@/components/icons/Icon";

export type Service = {
  slug: string;
  title: string;
  summary: string;
  outcomes: string[];
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  accent: "maroon" | "gold" | "ink";
  /** Cover image path (auto-resolved from /public/services/<slug>.jpg). */
  image: string;
};

export const services: Service[] = [
  {
    slug: "executive-team-coaching",
    title: "Executive & Team Coaching",
    summary:
      "Enabling leaders and teams to collaborate and perform with authenticity, alignment, and agility — through ICF-credentialed 1:1 and team engagements.",
    outcomes: [
      "Sharper executive presence",
      "Aligned, accountable teams",
      "Decisions made with clarity & courage",
    ],
    Icon: IconCompass,
    accent: "maroon",
    image: "/services/executive-team-coaching.jpg",
  },
  {
    slug: "leadership-development-succession",
    title: "Leadership Development & Succession Management",
    summary:
      "Designing and delivering interventions that build the next generation of purposeful leaders — from first-line managers to CEOs and board members.",
    outcomes: [
      "Successor pipeline you can name",
      "Fit-for-purpose leadership programs",
      "Talent calibration that holds up",
    ],
    Icon: IconUsers,
    accent: "gold",
    image: "/services/leadership-development-succession.jpg",
  },
  {
    slug: "change-readiness-transition",
    title: "Change Readiness & Transition Management",
    summary:
      "Guiding organizations through adaptive change with empathy and strategic focus. Prosci-certified ADKAR practice, applied to your reality.",
    outcomes: [
      "Stakeholder readiness mapping",
      "Communication & engagement plan",
      "Manager-as-change-lead toolkit",
    ],
    Icon: IconLightning,
    accent: "maroon",
    image: "/services/change-readiness-transition.jpg",
  },
  {
    slug: "culture-transformation-org-design",
    title: "Culture Transformation & Organization Design",
    summary:
      "Shaping the systems, behaviors, and mindsets that sustain performance and engagement. We make values lived, not just printed.",
    outcomes: [
      "Culture diagnostic & insight report",
      "Org design & role clarity",
      "Rituals that change behavior",
    ],
    Icon: IconLeaf,
    accent: "gold",
    image: "/services/culture-transformation-org-design.jpg",
  },
  {
    slug: "keynote-speakership-facilitation",
    title: "Keynote Speakership & Learning Facilitation",
    summary:
      "Thought-provoking, practical, heart-centered talks on leadership, empowerment, change & transformation, and managing the multigenerational workforce.",
    outcomes: [
      "Audience-tailored keynotes",
      "Hands-on workshop facilitation",
      "Reflection that leads to action",
    ],
    Icon: IconHeart,
    accent: "maroon",
    image: "/services/keynote-speakership-facilitation.jpg",
  },
];
