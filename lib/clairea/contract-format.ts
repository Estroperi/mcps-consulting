/**
 * Is this contract in MCPS's format?
 *
 * The client (28 November 2026): a new project can only be opened on a
 * contract in the same format as MCPS's proposal letter, the Twinbee one
 * (2026-January-MCPS-v2-for-Twinbee). And it has to be read the way a
 * person would read it, "even if not exact but still similar": another
 * client's letter, worded a little differently, with a typo or two, has
 * to pass; a paper, a worksheet or a random PDF must not.
 *
 * So nothing here looks for exact sentences. The letter is seven parts,
 * each with the several ways a proposal letter says it, matched loosely
 * (a misspelt "Terms of Paymnet" still counts). Each part found adds to a
 * similarity score, and the file passes on the score, not on every part
 * being there. Two parts are never optional, because without them it is
 * not a contract: what it costs, and where the client signs.
 *
 *   1. Letter date            "January 01, 2025"
 *   2. Addressed to the client "Mr. Jay L. Po Fernandez / President / Dear Sir Jay"
 *   3. What MCPS proposes      "how I propose to partner", the interventions
 *   4. The fee                 "the investment cost will be … (Php610,000.00)"
 *   5. Terms of payment        "60% upon contract signing … 40% after …"
 *   6. Client sign-off         "Agreed and Approved by   Date: ____"
 *   7. From MCPS               "Ma. Cristina Palmario – Sioson … MCPS Consulting"
 *
 * When the AI layer is on, Claude reads the letter too and can pass one
 * that is close but scored just under the line (see contract-format-ai).
 */

export type FormatPartId =
  | "date"
  | "addressee"
  | "scope"
  | "fee"
  | "terms"
  | "signoff"
  | "sender";

export type FormatPart = {
  id: FormatPartId;
  /** What the part is, in the Consultant's words. */
  label: string;
  /** What it looks like in the Twinbee letter. */
  example: string;
  /** 1 found, 0.5 only hinted at, 0 missing. */
  found: 0 | 0.5 | 1;
  /** The words that matched, for the checklist's tooltip. */
  evidence: string | null;
};

export type FormatCheck = {
  /** Passes as MCPS's format. */
  ok: boolean;
  /** 0–100: how close the file is to the Twinbee letter. */
  similarity: number;
  /** The score needed to pass. */
  needed: number;
  parts: FormatPart[];
  /** Why it failed, in one sentence; null when it passed. */
  reason: string | null;
  /** No text could be read at all (a scan or a photo). */
  unreadable: boolean;
  /** Who decided: the rules, or the rules with the AI's second reading. */
  decidedBy: "rules" | "rules+ai";
};

/** Out of 100. */
export const PASS_SIMILARITY = 70;

type PartRule = {
  id: FormatPartId;
  label: string;
  example: string;
  weight: number;
  /** Any one of these found: the part is there. */
  strong: string[];
  /** Only these: hinted at (half), or there when two of them are found. */
  weak?: string[];
  /** Extra tests on the raw text, for things phrases can't say. */
  test?: (raw: string, head: string) => { found: 0 | 0.5 | 1; evidence: string | null } | null;
};

const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const LETTER_DATE = new RegExp(
  `\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}\\b|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:day\\s+of\\s+)?${MONTH},?\\s+\\d{4}\\b|\\b\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}\\b|\\b\\d{4}-\\d{2}-\\d{2}\\b`,
  "i",
);
const MONEY =
  /(?:php|₱|p\s?hp|pesos?)\s*[\d,]{3,}(?:\.\d{2})?|[\d]{1,3}(?:,\d{3})+(?:\.\d{2})?\s*(?:php|pesos?)?|(?:thousand|hundred|million)\s+pesos?/i;
const PERCENT_TERMS = /\b\d{1,3}\s*%\s*(?:upon|after|before|on|down|of|balance|within)/i;
const BLANK_LINE = /_{4,}|\.{6,}/;
const HONORIFIC = /\b(?:mr|ms|mrs|dr|atty|engr|prof|sir|madam|ma'am)\.?\s+[a-z]/i;
const POSITION =
  /\b(?:president|ceo|chief|director|manager|head|owner|founder|chairman|chairperson|vice president|vp|officer|supervisor|principal|dean|administrator)\b/i;

const RULES: PartRule[] = [
  {
    id: "date",
    label: "Letter date at the top",
    example: "January 01, 2025",
    weight: 1,
    strong: [],
    test: (_raw, head) => {
      const m = LETTER_DATE.exec(head);
      return m ? { found: 1, evidence: m[0] } : null;
    },
  },
  {
    id: "addressee",
    label: "Addressed to the client",
    example: "Mr. Jay L. Po Fernandez, President, TWINBEE · Dear Sir Jay,",
    weight: 1,
    strong: ["dear", "attention", "attn", "to whom it may concern"],
    test: (_raw, head) => {
      const h = HONORIFIC.exec(head);
      const p = POSITION.exec(head);
      if (h && p) return { found: 1, evidence: `${h[0].trim()} … ${p[0]}` };
      if (h || p) return { found: 0.5, evidence: (h ?? p)![0].trim() };
      return null;
    },
  },
  {
    id: "scope",
    label: "What MCPS proposes (the interventions)",
    example: "Here is how I propose to partner with Twinbee … Leadership Interventions",
    weight: 2,
    strong: [
      "interventions",
      "intervention",
      "propose to partner",
      "how i propose",
      "we propose",
      "i propose",
      "scope of work",
      "scope of services",
      "deliverables",
      "proposed program",
      "proposed engagement",
      "design and delivery",
    ],
    weak: [
      "sessions",
      "session",
      "coaching",
      "workshop",
      "training",
      "facilitation",
      "program",
      "programme",
      "engagement",
      "mentoring",
      "consultancy",
      "consulting services",
    ],
  },
  {
    id: "fee",
    label: "The fee (investment cost)",
    example: "the investment cost will be Six Hundred Ten Thousand Peso … (Php610,000.00)",
    weight: 2,
    strong: [],
    test: (raw) => {
      const words = findAny(raw, [
        "investment cost",
        "investment",
        "professional fee",
        "consulting fee",
        "consultancy fee",
        "contract price",
        "total fee",
        "total cost",
        "fee",
        "fees",
        "rate",
        "amount due",
      ]);
      const money = MONEY.exec(raw);
      if (words && money) return { found: 1, evidence: `${words} … ${money[0].trim()}` };
      if (words || money) return { found: 0.5, evidence: words ?? money![0].trim() };
      return null;
    },
  },
  {
    id: "terms",
    label: "Terms of payment",
    example: "Terms of Payment will be: 60% upon contract signing … 40% after the last session",
    weight: 2,
    strong: [
      "terms of payment",
      "payment terms",
      "payment schedule",
      "schedule of payment",
      "mode of payment",
      "upon contract signing",
      "upon signing",
      "down payment",
      "downpayment",
    ],
    weak: ["installment", "instalment", "balance", "billed", "billing", "payable"],
    test: (raw) => {
      const m = PERCENT_TERMS.exec(raw);
      return m ? { found: 1, evidence: m[0] } : null;
    },
  },
  {
    id: "signoff",
    label: "Where the client signs",
    example: "Agreed and Approved by   Date: __________",
    weight: 2,
    strong: [
      "agreed and approved",
      "approved and agreed",
      "agreed and accepted",
      "accepted and agreed",
      "approved and accepted",
      "conforme",
      "signature over printed name",
      "client acceptance",
      "accepted by the client",
    ],
    weak: ["approved by", "accepted by", "agreed by", "noted by", "signature", "signed by", "date"],
    test: (raw) => (BLANK_LINE.test(raw) && /\b(?:approved|accepted|agreed|conforme|signature)\b/i.test(raw)
      ? { found: 0.5, evidence: "a blank line to sign on" }
      : null),
  },
  {
    id: "sender",
    label: "From MCPS",
    example: "Ma. Cristina Palmario – Sioson, Leadership Coach and Human Capital Consultant, MCPS Consulting",
    weight: 1,
    strong: [
      "mcps",
      "tina sioson",
      "cristina palmario",
      "palmario sioson",
      "made for courageous and purposeful solutions",
    ],
    weak: ["human capital consultant", "leadership coach", "hr consultant", "lead consultant"],
  },
];

/**
 * Words that mark a school paper, a manual or a worksheet rather than a
 * letter. A proposal letter never has these; a project paper has many.
 */
const NOT_A_LETTER = [
  "table of contents",
  "chapter",
  "methodology",
  "review of related literature",
  "statement of the problem",
  "use case",
  "data flow diagram",
  "entity relationship",
  "references",
  "appendix",
  "abstract",
  "student no",
  "year section",
  "worksheet",
  "quiz",
  "midterm",
  "learning objectives",
];

const TOTAL = RULES.reduce((n, r) => n + r.weight, 0);

/** Read a contract's text and say how close it is to MCPS's format. */
export function checkContractFormat(text: string): FormatCheck {
  const raw = (text ?? "").slice(0, 60_000);
  if (!raw.trim()) {
    return {
      ok: false,
      similarity: 0,
      needed: PASS_SIMILARITY,
      parts: RULES.map((r) => ({ id: r.id, label: r.label, example: r.example, found: 0, evidence: null })),
      reason:
        "No text could be read from this file. It may be a scan or a photo: upload the PDF or Word file of the signed proposal letter.",
      unreadable: true,
      decidedBy: "rules",
    };
  }
  // The letter's opening: where its date and addressee are.
  const head = raw.slice(0, 1500);

  const parts: FormatPart[] = RULES.map((r) => {
    let found: 0 | 0.5 | 1 = 0;
    let evidence: string | null = null;
    const strong = r.strong.length ? findAny(r.id === "addressee" ? head : raw, r.strong) : null;
    if (strong) {
      found = 1;
      evidence = strong;
    } else if (r.weak?.length) {
      const weak = findAll(raw, r.weak);
      if (weak.length >= 2) {
        found = r.id === "signoff" ? 0.5 : 1;
        evidence = weak.slice(0, 2).join(", ");
      } else if (weak.length === 1) {
        found = 0.5;
        evidence = weak[0]!;
      }
    }
    const extra = r.test?.(raw, head);
    if (extra && extra.found > found) {
      found = extra.found;
      evidence = extra.evidence;
    }
    return { id: r.id, label: r.label, example: r.example, found, evidence };
  });

  let score = parts.reduce((n, p) => n + p.found * RULES.find((r) => r.id === p.id)!.weight, 0);

  // A paper or a worksheet: each sign of one takes a point off, up to four.
  // Matched exactly: "Diagnostic Exercises" in a letter is not a worksheet.
  const paperSigns = findAll(raw, NOT_A_LETTER, true).length;
  score -= Math.min(4, paperSigns);
  // A proposal letter is a few pages. Twinbee's, with MCPS's profile, is
  // about 12,000 characters; a 70-page paper is ten times that.
  if ((text ?? "").length > 45_000) score -= 2;

  const similarity = Math.max(0, Math.min(100, Math.round((score / TOTAL) * 100)));
  const fee = parts.find((p) => p.id === "fee")!;
  const signoff = parts.find((p) => p.id === "signoff")!;
  const missingCore = [fee, signoff].filter((p) => p.found === 0);
  const ok = similarity >= PASS_SIMILARITY && missingCore.length === 0;

  const missing = parts.filter((p) => p.found === 0).map((p) => p.label.toLowerCase());
  const reason = ok
    ? null
    : missingCore.length > 0
      ? `This isn't in MCPS's contract format: it has no ${missingCore
          .map((p) => (p.id === "fee" ? "fee (investment cost)" : "place for the client to sign (Agreed and Approved by)"))
          .join(" and no ")}.`
      : `This is only ${similarity}% like MCPS's contract format (${PASS_SIMILARITY}% needed)${
          missing.length ? `: missing ${listOf(missing)}` : ""
        }${paperSigns >= 2 ? ", and it reads like a paper or worksheet, not a letter" : ""}.`;

  return { ok, similarity, needed: PASS_SIMILARITY, parts, reason, unreadable: false, decidedBy: "rules" };
}

function listOf(xs: string[]): string {
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

/* ─── Loose matching ─────────────────────────────────────────────────── */

/** Lower case, letters and digits only, single spaces. */
function normalize(s: string): string {
  return ` ${s
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9%₱']+/g, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

let lastRaw = "";
let lastNorm = "";
let lastTokens: string[] = [];
function prepared(raw: string): { norm: string; tokens: string[] } {
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastNorm = normalize(raw);
    lastTokens = lastNorm.trim().split(" ").slice(0, 6000);
  }
  return { norm: lastNorm, tokens: lastTokens };
}

/**
 * The phrase, or something within a typo or two of it. Short words have
 * to match exactly ("fee" must not match "free"); longer phrases may be
 * about 85% the same, letter for letter.
 */
function has(raw: string, phrase: string, exact = false): boolean {
  const { norm, tokens } = prepared(raw);
  const p = normalize(phrase).trim();
  if (norm.includes(` ${p} `)) return true;
  if (exact || p.length < 8) return false;
  const n = p.split(" ").length;
  const maxEdits = Math.floor(p.length * 0.15);
  for (let i = 0; i + n <= tokens.length; i++) {
    const w = tokens.slice(i, i + n).join(" ");
    if (Math.abs(w.length - p.length) > maxEdits) continue;
    if (w[0] !== p[0] && w[1] !== p[1]) continue;
    if (editDistance(w, p, maxEdits) <= maxEdits) return true;
  }
  return false;
}

function findAny(raw: string, phrases: string[]): string | null {
  for (const p of phrases) if (has(raw, p)) return p;
  return null;
}

function findAll(raw: string, phrases: string[], exact = false): string[] {
  return phrases.filter((p) => has(raw, p, exact));
}

/** Levenshtein distance, giving up once it passes `limit`. */
function editDistance(a: string, b: string, limit: number): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < best) best = v;
    }
    if (best > limit) return limit + 1;
    prev = cur;
  }
  return prev[b.length]!;
}
