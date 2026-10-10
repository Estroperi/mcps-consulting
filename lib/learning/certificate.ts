/**
 * A course's e-certificate (client, 10 and 11 October 2026): earned by
 * finishing every lesson of a course the customer's project shares with
 * them; shown in the Learning Hub, and downloaded as a PDF.
 *
 * The same checks guard the page and the download, so one can't hand out
 * what the other refuses.
 */

import { Accounts, Enrollments } from "@/lib/db/store";
import type { CurrentUser } from "@/lib/auth";
import { findCourse } from "@/lib/catalog";
import { courseAccessFor } from "@/lib/learning/access";

export const CERT_SIGNER = "Ma. Cristina Palmario – Sioson";
export const CERT_SIGNER_TITLE = "Leadership Coach and Human Capital Consultant";

export type Certificate = {
  courseId: string;
  name: string;
  courseTitle: string;
  category: string;
  level: string;
  /** "October 11, 2026". */
  issued: string;
  /** A short reference printed at the foot — the same every time it's downloaded. */
  number: string;
};

/** The customer's certificate for a course, or null when they haven't earned it. */
export async function certificateFor(user: CurrentUser, courseId: string): Promise<Certificate | null> {
  const course = await findCourse(courseId);
  if (!course) return null;
  const [access, enrollments, account] = await Promise.all([
    courseAccessFor(user.email),
    Enrollments.listForUser(user.id),
    Accounts.get(user.id).catch(() => null),
  ]);
  const enrolment = enrollments.find((e) => e.course_id === course.id);
  if (!access.unlocked.has(course.id) || !enrolment || enrolment.progress < 100) return null;

  return {
    courseId: course.id,
    name: account?.name || user.name || user.email,
    courseTitle: course.title,
    category: course.category,
    level: course.level,
    issued: new Date().toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "Asia/Manila",
    }),
    number: `MCPS-${hash(`${enrolment.id}:${course.id}`).toUpperCase()}`,
  };
}

/** A filename for the download: "MCPS-certificate-leading-teams.pdf". */
export function certificateFilename(c: Certificate): string {
  const slug = c.courseTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `MCPS-certificate-${slug || "course"}.pdf`;
}

/**
 * The certificate as a one-page A4 landscape PDF, drawn to match the
 * page: cream, a maroon double border with a gold rule inside, the
 * firm's name, the person, the course, the date and the signer.
 */
export async function certificatePdf(c: Certificate): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle(`Certificate of Completion — ${c.courseTitle}`);
  doc.setAuthor("MCPS Consulting");
  doc.setSubject(`${c.name} completed ${c.courseTitle}`);
  doc.setCreator("MCPS Consulting");

  const page = doc.addPage([841.89, 595.28]);
  const { width: W, height: H } = page.getSize();
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const serifItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const cream = rgb(0.984, 0.965, 0.925);
  const maroon = rgb(0.42, 0.09, 0.13);
  const gold = rgb(0.8, 0.64, 0.3);
  const ink = rgb(0.13, 0.11, 0.1);
  const muted = rgb(0.45, 0.42, 0.4);

  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: cream });
  page.drawRectangle({ x: 22, y: 22, width: W - 44, height: H - 44, borderColor: maroon, borderWidth: 3 });
  page.drawRectangle({ x: 30, y: 30, width: W - 60, height: H - 60, borderColor: maroon, borderWidth: 1 });
  page.drawRectangle({ x: 40, y: 40, width: W - 80, height: H - 80, borderColor: gold, borderWidth: 0.8 });

  // Text a font can't draw (outside its character set) is replaced rather
  // than failing the whole download.
  const safe = (font: typeof serif, text: string) =>
    [...text].map((ch) => { try { font.encodeText(ch); return ch; } catch { return "?"; } }).join("");
  const centered = (text: string, y: number, font: typeof serif, size: number, color = ink, spacing = 0) => {
    const t = safe(font, text);
    const w = font.widthOfTextAtSize(t, size) + spacing * Math.max(0, t.length - 1);
    if (!spacing) {
      page.drawText(t, { x: (W - w) / 2, y, size, font, color });
      return;
    }
    let x = (W - w) / 2;
    for (const ch of t) {
      page.drawText(ch, { x, y, size, font, color });
      x += font.widthOfTextAtSize(ch, size) + spacing;
    }
  };
  /** Shrink a long line until it fits the page. */
  const fit = (text: string, font: typeof serif, size: number, max: number) => {
    let s = size;
    while (s > 12 && font.widthOfTextAtSize(safe(font, text), s) > max) s -= 1;
    return s;
  };

  centered("MCPS CONSULTING", H - 100, sansBold, 11, maroon, 4);
  centered("Certificate of Completion", H - 160, serifBold, 40, ink);
  centered("This certifies that", H - 210, serif, 15, muted);
  centered(c.name, H - 258, serifBold, fit(c.name, serifBold, 34, W - 200), maroon);
  centered("has completed every lesson of the course", H - 298, serif, 15, muted);
  centered(c.courseTitle, H - 338, serifItalic, fit(c.courseTitle, serifItalic, 26, W - 200), ink);
  centered(`${c.category} · ${c.level}`.toUpperCase(), H - 362, sans, 9, muted, 1.5);

  // The date on the left, the signer on the right, each over a rule.
  const colW = 250;
  const leftX = W / 2 - colW - 30;
  const rightX = W / 2 + 30;
  const ruleY = 150;
  for (const [x, top, label] of [
    [leftX, c.issued, "DATE ISSUED"],
    [rightX, CERT_SIGNER, CERT_SIGNER_TITLE.toUpperCase()],
  ] as const) {
    const t = safe(serif, top);
    const size = fit(t, serif, 16, colW);
    page.drawText(t, { x: x + (colW - serif.widthOfTextAtSize(t, size)) / 2, y: ruleY + 8, size, font: serif, color: ink });
    page.drawLine({ start: { x, y: ruleY }, end: { x: x + colW, y: ruleY }, thickness: 0.6, color: muted });
    const ls = fit(label, sans, 7.5, colW);
    page.drawText(label, { x: x + (colW - sans.widthOfTextAtSize(label, ls)) / 2, y: ruleY - 14, size: ls, font: sans, color: muted });
  }

  centered("“Made for Courageous and Purposeful Solutions”", 82, serifItalic, 11, muted);
  centered(`Certificate no. ${c.number}`, 62, sans, 7.5, muted);

  return doc.save();
}

/** A short, stable reference from a string (FNV-1a, base 36). */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(7, "0").slice(0, 8);
}
