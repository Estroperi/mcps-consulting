/**
 * Real MCPS Consulting clientele — taken from Coach Tina's official profile.
 * Spans conglomerates, banking, insurance, education, government, NGOs,
 * and industry associations across the Philippines and the region.
 */

export type Engagement = {
  client: string;
  industry: string;
  scope: string;
  year: number;
  outcome: string;
  size?: string;
};

/** Kept here for the API shape, but the engagement-cards section was
 *  removed from /portfolio per the team's feedback round. */
export const engagements: Engagement[] = [];

/** Real client list as featured in Coach Tina's clientele page. */
export const trustedLogos = [
  "Globe",
  "Ayala",
  "Shell",
  "ADB",
  "Toyota San Pablo",
  "Manulife",
  "Sun Life",
  "AIA",
  "Baker McKenzie",
  "Boehringer Ingelheim",
  "AON Empower Results",
  "Brother",
  "Nickel Asia",
  "Department of Transportation",
  "Tourism Promotions Board",
  "De La Salle University",
  "University of Santo Tomas",
  "Lyceum of the Philippines",
  "Saint Louis College",
  "Asian Development Bank",
  "PMAP",
  "Philippine Retailers Association",
  "Office Warehouse",
  "Genesis Transport",
  "LRP Group",
  "ABOJEB",
  "ACMobility",
  "Twinbee",
  "Light Microfinance",
  "Balibago Waterworks",
  "UN Global Compact",
  "ECPay",
  "ICF Philippines",
];

/** Industries served, derived from the clientele list. */
export const industriesServed = [
  "Conglomerates",
  "Banking & Insurance",
  "Telecommunications",
  "Energy",
  "Pharmaceuticals",
  "Education",
  "Government",
  "Logistics & Transport",
  "Retail & FMCG",
  "Professional Services",
  "NGOs & Industry Associations",
];
