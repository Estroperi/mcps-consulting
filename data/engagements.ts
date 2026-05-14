/**
 * Past engagements — documentary photo galleries from real MCPS sessions
 * Coach Tina has delivered in 2026.
 *
 * Photos live at /public/engagements/<slug>/<n>.jpg. Drop your converted
 * JPEGs into those folders; any filenames listed in `photos` that don't
 * exist on disk will simply render a graceful empty tile.
 */

export type Engagement = {
  slug: string;
  title: string;
  /** Short host/organization name shown as eyebrow. */
  host: string;
  date: string; // human-readable
  /** One-paragraph context for the session. */
  blurb: string;
  /** Optional source/case-study URL. */
  source_url?: string;
  /** Photo filenames relative to /public/engagements/<slug>/ */
  photos: string[];
  /** Tailwind gradient used as a placeholder when photos are missing. */
  cover_gradient: string;
};

export const engagements: Engagement[] = [
  {
    slug: "ust-2026",
    title: "Fr. Angel de Blas Award · Pontifical University of Sto. Tomas",
    host: "University of Santo Tomas",
    date: "February 23, 2026",
    blurb:
      "Recipient of the Fr. Angel de Blas Award — recognising contributions to leadership formation among UST's community of educators and alumni.",
    photos: [
      "01.jpg", "02.jpg", "03.jpg", "04.jpg",
      "05.jpg", "06.jpg", "07.jpg", "08.jpg",
      "09.jpg", "10.jpg", "11.jpg", "12.jpg",
    ],
    // Deepest pour — the formal award setting.
    cover_gradient: "from-maroon-900 via-maroon-800 to-cocoa-900",
  },
  {
    slug: "philippine-retail-2026",
    title: "Cultivating Value-Based Leadership in Retail",
    host: "Philippine Retail Association",
    date: "March 2026",
    blurb:
      "A keynote for the Philippine Retailers Association — designing leadership rituals that hold both performance and dignity for frontline retail teams.",
    photos: [
      "01.jpg", "02.jpg", "03.jpg", "04.jpg",
      "05.jpg", "06.jpg", "07.jpg", "08.jpg",
      "09.jpg", "10.jpg", "11.jpg", "12.jpg",
    ],
    // Maroon with the warm ember undertone — retail energy.
    cover_gradient: "from-maroon-700 via-ember-600 to-maroon-900",
  },
  {
    slug: "meralco-2026",
    title: "Speakership on Value-Driven Culture",
    host: "Meralco",
    date: "April 2026",
    blurb:
      "Working with Meralco's leadership cohort on how organisational values become daily behaviour — not just framed posters in lobbies.",
    photos: [
      "01.jpg", "02.jpg", "03.jpg", "04.jpg",
      "05.jpg", "06.jpg", "07.jpg", "08.jpg",
      "09.jpg", "10.jpg", "11.jpg", "12.jpg",
    ],
    // Maroon into cocoa — the steady corporate gradient.
    cover_gradient: "from-maroon-800 via-cocoa-700 to-cocoa-900",
  },
  {
    slug: "light-2026",
    title: "Everyday Leadership — Speakership / Training",
    host: "Light Microfinance",
    date: "April 2026",
    blurb:
      "A working session with Light Microfinance leaders on showing up well, every day — the small leadership habits that compound across a team.",
    photos: [
      "01.jpg", "02.jpg", "03.jpg", "04.jpg",
      "05.jpg", "06.jpg", "07.jpg", "08.jpg",
      "09.jpg", "10.jpg", "11.jpg", "12.jpg",
    ],
    // Brightest of the four — ember warmth lifting into maroon.
    cover_gradient: "from-ember-500 via-maroon-700 to-maroon-900",
  },
];
