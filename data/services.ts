/**
 * Services offered by MCPS Consulting. Sourced directly from the project
 * documentation (corporate training, coaching, OD programs).
 *
 * In production this can be swapped for a Supabase `services` table — the
 * shape here is the contract pages already render against.
 */

import type { ComponentType, SVGProps } from "react";
import {
  IconUsers,
  IconCompass,
  IconBriefcase,
  IconLeaf,
  IconTarget,
  IconLightning,
} from "@/components/icons/Icon";

export type Service = {
  slug: string;
  title: string;
  summary: string;
  outcomes: string[];
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  accent: "maroon" | "gold" | "ink";
};

export const services: Service[] = [
  {
    slug: "executive-coaching",
    title: "Executive & Leadership Coaching",
    summary:
      "1:1 partnership for senior leaders navigating transition, performance, and growth. ICF-credentialed, results-anchored.",
    outcomes: [
      "Sharper executive presence",
      "Decision-making frameworks",
      "Stakeholder communication",
    ],
    Icon: IconCompass,
    accent: "maroon",
  },
  {
    slug: "corporate-training",
    title: "Corporate Training & Workshops",
    summary:
      "Custom-built sessions for leadership, communication, change, and team dynamics — interactive, evidence-based, and locally grounded.",
    outcomes: [
      "Engaged, applied learning",
      "Measurable behavior shifts",
      "Post-program reinforcement",
    ],
    Icon: IconUsers,
    accent: "gold",
  },
  {
    slug: "organizational-development",
    title: "Organizational Development",
    summary:
      "Diagnostics, culture work, and structural redesign. We help organizations align purpose, people, and systems for sustainable performance.",
    outcomes: [
      "Culture & engagement audit",
      "Org design & role clarity",
      "Change management roadmap",
    ],
    Icon: IconBriefcase,
    accent: "maroon",
  },
  {
    slug: "wellbeing-resilience",
    title: "Wellbeing & Resilience",
    summary:
      "People-first programs that build psychological safety, prevent burnout, and equip teams to lead through pressure with care.",
    outcomes: [
      "Stress & energy mapping",
      "Resilience habits",
      "Manager-as-coach skills",
    ],
    Icon: IconLeaf,
    accent: "gold",
  },
  {
    slug: "performance-systems",
    title: "Performance Systems",
    summary:
      "Design goal-setting, feedback, and review cadences that actually move the needle — without becoming HR theater.",
    outcomes: [
      "OKR / goal architecture",
      "Feedback & review rituals",
      "Talent calibration",
    ],
    Icon: IconTarget,
    accent: "maroon",
  },
  {
    slug: "speaking-keynotes",
    title: "Keynotes & Speaking",
    summary:
      "Coach Tina speaks on leadership, women-in-the-workplace, and human-first transformation. Conferences, summits, in-house events.",
    outcomes: [
      "Tailored to your audience",
      "Story-led, evidence-grounded",
      "Q&A and breakout options",
    ],
    Icon: IconLightning,
    accent: "gold",
  },
];
