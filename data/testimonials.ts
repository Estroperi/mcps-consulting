/**
 * Real testimonials from Twin-Bee Project LEAP (Feb–Apr 2026 cohort),
 * pulled from the "Most Recent Testimonials 2026" deck Coach Tina
 * shared. Quotes are trimmed for the home-page carousel; the photos
 * sit in /public/testimonials/<slug>.jpg.
 */

export type Testimonial = {
  quote: string;
  author: string;
  role: string;
  org: string;
  photo?: string;
};

export const testimonials: Testimonial[] = [
  {
    quote:
      "It is a great honour to be coached by the most influential coach Tina. I am thankful for sharing your wisdom and knowledge with us.",
    author: "Celestina R. Buzgano",
    role: "Project LEAP Leader",
    org: "Twin-Bee",
    photo: "/testimonials/celestina-buzgano.jpg",
  },
  {
    quote:
      "It has been an answered prayer. We have found a gem. Twin-Bee leaders were grateful. May you inspire more leaders in the future.",
    author: "Jay L. Fernandez",
    role: "Project LEAP Sponsor",
    org: "Twin-Bee",
    photo: "/testimonials/jay-fernandez.jpg",
  },
  {
    quote:
      "Your mentoring and coaching have really made a lasting impact on me — it truly feels like “TATAK TINA.” The warmth and openness during the sessions made it very comfortable to talk and learn from you.",
    author: "Ma. Cecilia C. Alverde",
    role: "Project LEAP Coachee",
    org: "Twin-Bee",
    photo: "/testimonials/cecilia-alverde.jpg",
  },
  {
    quote:
      "Project LEAP has helped me become more self-aware, confident, and intentional in my leadership journey. It reminded me that leadership is a continuous process of learning, improving, and making a positive difference in the lives of others.",
    author: "Rosell Y. Arrisuela",
    role: "Marketing Officer · WestVis",
    org: "Twin-Bee",
    photo: "/testimonials/rosell-arrisuela.jpg",
  },
  {
    quote:
      "On the first day, I was doubtful if I deserved to be part of the workshop. Then it came from you, telling me na it's not about the position. Your mentoring and coaching will remain in my mind and heart — daily motivation to keep growing.",
    author: "Diomelou M. Tano",
    role: "Project LEAP Coachee",
    org: "Twin-Bee",
    photo: "/testimonials/diomelou-tano.jpg",
  },
  {
    quote:
      "Project LEAP gave me more than tools and frameworks; it gave me deeper clarity of purpose, renewed confidence, and a stronger sense of intentional leadership. Coach Tina helped us uncover strengths, challenge limiting beliefs, and elevate how we lead.",
    author: "SarahJane M. Bayno",
    role: "Vice President",
    org: "Twin-Bee",
    photo: "/testimonials/sarahjane-bayno.jpg",
  },
  {
    quote:
      "The NEO program is like a gem — it provides a concrete understanding of both the ‘how’ and the ‘what’ we need to bring our company to the next level. More than learning new skills, I could see our leaders gaining confidence, awareness, and a renewed sense of purpose.",
    author: "Liezel A. Fernandez",
    role: "VP — Finance",
    org: "Twin-Bee",
    photo: "/testimonials/liezel-fernandez.jpg",
  },
  {
    quote:
      "You didn’t just guide me — you helped shape a new version of me. I’m now calmer, more intentional, and I finally communicate better with my team. There has been real growth in me, not just as a leader, but as a person.",
    author: "Jade Ann C. Labor",
    role: "Project LEAP Coachee",
    org: "Twin-Bee",
    photo: "/testimonials/jade-ann-labor.jpg",
  },
  {
    quote:
      "My sincerest gratitude to Coach Tina and MCPS for changing my leadership perspective through your coaching.",
    author: "Marcia L. Aller",
    role: "Project LEAP Coachee",
    org: "Twin-Bee",
    photo: "/testimonials/marcia-aller.jpg",
  },
  {
    quote:
      "I am truly grateful to have met you and Ms. Raya and experienced what others keep on wishing. It is an honor to be part of Project LEAP.",
    author: "Flora Mae B. Abangan",
    role: "Project LEAP Coachee",
    org: "Twin-Bee",
    photo: "/testimonials/flora-mae-abangan.jpg",
  },
  {
    quote:
      "The learnings from Project LEAP will continue to inspire me in my leadership and personal growth. Leadership is not only about achieving results, but about building trust, guiding others, and growing together as a team.",
    author: "Marilou A. Bayno",
    role: "Project LEAP Coachee",
    org: "Twin-Bee",
    photo: "/testimonials/marilou-bayno.jpg",
  },
  {
    quote:
      "Thankful with full of gratitude for the 3 months of journey. Ang gaan po ng inyong way of coaching na nagkaroon ng malaking epekto sa perspective ko sa decision-making. Thank you po Coach!",
    author: "Chyril M. Delosa",
    role: "Project LEAP Coachee",
    org: "Twin-Bee",
    photo: "/testimonials/chyril-delosa.jpg",
  },
];
