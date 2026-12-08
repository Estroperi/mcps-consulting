/**
 * A course's e-certificate (client, 10 and 11 October 2026): earned by
 * finishing every lesson of a course the customer's project shares with
 * them; shown in the Learning Hub, and downloaded as a PDF.
 *
 * The same checks guard the page and the download, so one can't hand out
 * what the other refuses.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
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
 *
 * It uses the site's own fonts (Fraunces and Plus Jakarta Sans, both SIL
 * Open Font License), kept in lib/learning/cert-fonts so the PDF looks
 * like the page (Sya, 6 December 2026: one font family). If the files
 * can't be read, it falls back to the PDF's built-in Times and Helvetica
 * rather than failing the download.
 */
export async function certificatePdf(c: Certificate): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const files = await certFonts();
  doc.setTitle(`Certificate of Completion — ${c.courseTitle}`);
  doc.setAuthor("MCPS Consulting");
  doc.setSubject(`${c.name} completed ${c.courseTitle}`);
  doc.setCreator("MCPS Consulting");

  const page = doc.addPage([841.89, 595.28]);
  const { width: W, height: H } = page.getSize();
  if (files) {
    const fontkit = (await import("@pdf-lib/fontkit")).default;
    doc.registerFontkit(fontkit);
  }
  const embed = (file: Uint8Array | undefined, fallback: (typeof StandardFonts)[keyof typeof StandardFonts]) =>
    file ? doc.embedFont(file, { subset: true }) : doc.embedFont(fallback);
  const serif = await embed(files?.serif, StandardFonts.TimesRoman);
  const serifBold = await embed(files?.serifBold, StandardFonts.TimesRomanBold);
  const serifItalic = await embed(files?.serifItalic, StandardFonts.TimesRomanItalic);
  const sans = await embed(files?.sans, StandardFonts.Helvetica);
  const sansBold = await embed(files?.sansBold, StandardFonts.HelveticaBold);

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

  centered("MCPS CONSULTING", H - 100, sansBold, 10, maroon, 2);
  centered("Certificate of Completion", H - 160, serif, 42, ink);
  centered("This certifies that", H - 210, sans, 13, muted);
  centered(c.name, H - 258, serifBold, fit(c.name, serifBold, 34, W - 200), maroon);
  centered("has completed the course", H - 298, sans, 13, muted);
  centered(c.courseTitle, H - 338, serif, fit(c.courseTitle, serif, 26, W - 200), ink);
  centered(`${c.category} · ${c.level}`.toUpperCase(), H - 362, sans, 8.5, muted, 1.2);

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

  centered("“Made for Courageous and Purposeful Solutions”", 70, serifItalic, 11, muted);

  // The logo at the upper left (Sya, 8 December 2026); no certificate
  // number at the foot any more.
  const logo = await certLogo();
  if (logo) {
    const img = await doc.embedPng(logo);
    const h = 78;
    const w = (img.width / img.height) * h;
    page.drawImage(img, { x: 58, y: H - 58 - h, width: w, height: h });
  }

  return doc.save();
}

type CertFontFiles = Record<"serif" | "serifBold" | "serifItalic" | "sans" | "sansBold", Uint8Array>;
let fontCache: Promise<CertFontFiles | null> | null = null;

/** The five font files, read once per server; null when any is missing. */
function certFonts(): Promise<CertFontFiles | null> {
  fontCache ??= (async () => {
    const dir = path.join(process.cwd(), "lib", "learning", "cert-fonts");
    const read = (name: string) => readFile(path.join(dir, name));
    try {
      const [serif, serifBold, serifItalic, sans, sansBold] = await Promise.all([
        read("Fraunces-Regular.ttf"),
        read("Fraunces-SemiBold.ttf"),
        read("Fraunces-Italic.ttf"),
        read("PlusJakartaSans-Regular.ttf"),
        read("PlusJakartaSans-SemiBold.ttf"),
      ]);
      return { serif, serifBold, serifItalic, sans, sansBold };
    } catch (err) {
      console.error("[certificate] fonts not found, using the built-in ones", err);
      return null;
    }
  })();
  return fontCache;
}

let logoCache: Promise<Uint8Array | null> | null = null;

/** The site's logo (public/mcps-logo.png), read once per server; null if missing. */
function certLogo(): Promise<Uint8Array | null> {
  logoCache ??= readFile(path.join(process.cwd(), "public", "mcps-logo.png")).catch((err) => {
    console.error("[certificate] logo not found, leaving it off", err);
    return null;
  });
  return logoCache;
}
