export type Testimonial = {
  quote: string;
  author: string;
  role: string;
  org: string;
};

export const testimonials: Testimonial[] = [
  {
    quote:
      "Coach Tina has a rare gift — she sees the whole human in every leader. Our exec team came out of the cohort sharper, kinder, and more aligned than I've ever seen them.",
    author: "Marcia Reyes",
    role: "Chief People Officer",
    org: "Aboitiz Group",
  },
  {
    quote:
      "We've worked with global firms. MCPS gave us something most of them couldn't: a program that actually fits Filipino leadership and culture.",
    author: "JP Cabrera",
    role: "Head of L&D",
    org: "BPI Foundation",
  },
  {
    quote:
      "The diagnostic alone was worth it. They surfaced what we'd been dancing around for two years in 90 minutes.",
    author: "Anna Domingo",
    role: "VP, Organizational Effectiveness",
    org: "Globe Telecom",
  },
  {
    quote:
      "Our managers stopped saying 'I had to give feedback' and started saying 'I had a good conversation'. That shift changed our culture.",
    author: "Rico Mendoza",
    role: "Director, HR",
    org: "Ayala Land",
  },
];
