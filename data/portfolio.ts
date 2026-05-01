/**
 * Portfolio / past engagements. Replace with Supabase `engagements` table
 * once the firm is ready to maintain this dynamically.
 */

export type Engagement = {
  client: string;
  industry: string;
  scope: string;
  year: number;
  outcome: string;
  size?: string;
};

export const engagements: Engagement[] = [
  {
    client: "Aboitiz Group",
    industry: "Conglomerate",
    scope: "Leadership development for senior managers",
    year: 2024,
    outcome: "92% participants reported improved decision confidence",
    size: "120 leaders",
  },
  {
    client: "BPI Foundation",
    industry: "Banking",
    scope: "Coaching circles for frontline supervisors",
    year: 2024,
    outcome: "Engagement scores up 18 pts in two quarters",
    size: "60 supervisors",
  },
  {
    client: "Globe Telecom",
    industry: "Telecom",
    scope: "Manager-as-coach training program",
    year: 2023,
    outcome: "Rolled out across 4 BUs after pilot",
    size: "240 managers",
  },
  {
    client: "Ayala Land",
    industry: "Real Estate",
    scope: "Organizational redesign workshop series",
    year: 2023,
    outcome: "New role clarity charter adopted enterprise-wide",
    size: "80 leaders",
  },
  {
    client: "Unilab",
    industry: "Pharmaceutical",
    scope: "Resilience & wellbeing immersion",
    year: 2022,
    outcome: "Burnout indicators down 31% post-program",
    size: "150 staff",
  },
  {
    client: "Asian Institute of Management",
    industry: "Education",
    scope: "Executive coaching certification cohort",
    year: 2022,
    outcome: "12 new ICF-certified internal coaches",
    size: "Cohort of 12",
  },
];

export const trustedLogos = [
  "Aboitiz",
  "Ayala Land",
  "BPI",
  "Globe",
  "Unilab",
  "Jollibee Foods",
  "PLDT",
  "Manulife",
  "Smart",
  "AIM",
];
