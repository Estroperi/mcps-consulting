/**
 * Account wording shared by the browser and the server — the sign-in
 * form, the profile pages and the routes behind them say the same thing.
 */

/** Shortest password any account may set, at registration or later. */
export const PASSWORD_MIN = 8;

/**
 * What a new password needs. The same list drives the checklist under
 * every password field and the check on the server, so the two can
 * never disagree. Only new passwords are checked: an existing password
 * keeps working at sign-in.
 */
export const PASSWORD_RULES: { id: string; label: string; ok: (p: string) => boolean }[] = [
  { id: "len", label: `At least ${PASSWORD_MIN} characters`, ok: (p) => p.length >= PASSWORD_MIN },
  { id: "upper", label: "One uppercase letter (A-Z)", ok: (p) => /[A-Z]/.test(p) },
  { id: "lower", label: "One lowercase letter (a-z)", ok: (p) => /[a-z]/.test(p) },
  { id: "number", label: "One number (0-9)", ok: (p) => /[0-9]/.test(p) },
  { id: "symbol", label: "One symbol, like ! @ # $ % or *", ok: (p) => /[^A-Za-z0-9\s]/.test(p) },
];

/** The first rule a password misses, as a sentence; null when it passes. */
export function passwordProblem(p: string): string | null {
  const miss = PASSWORD_RULES.filter((r) => !r.ok(p));
  if (!miss.length) return null;
  return "The password needs: " + miss.map((r) => r.label.charAt(0).toLowerCase() + r.label.slice(1)).join(", ") + ".";
}

/** What a staff member the admin has deactivated sees when signing in. */
export const DEACTIVATED_MESSAGE =
  "This account has been deactivated. Ask the consultant to activate it.";

/** What a customer the consultant has blocked sees when signing in. */
export const BLOCKED_MESSAGE =
  "This account has been blocked. Contact MCPS Consulting to have it unblocked.";

/**
 * Supabase's own sign-in errors, in the site's words. A deactivated or
 * blocked account is banned in Supabase Auth, which reports it as "User
 * is banned" — true, but not something to show anyone. Supabase doesn't
 * say which of the two it is, so the message covers both.
 */
export function friendlyAuthError(message: string): string {
  if (/banned/i.test(message)) {
    return "This account has been blocked or deactivated. Contact MCPS Consulting to have it switched back on.";
  }
  if (/invalid login credentials/i.test(message)) return "Invalid email or password.";
  // Supabase's email service sends only a few emails an hour for the
  // whole site; past that, sign-up and reset emails wait.
  if (/rate limit|too many requests|security purposes/i.test(message)) {
    return "Too many emails have been sent from the site in the last hour. Please wait a while and try again, or contact MCPS Consulting.";
  }
  if (/already registered|already been registered/i.test(message)) {
    return "An account with that email already exists.";
  }
  return message;
}

/** "Maria Clara Santos" → "MS", for the round avatar. */
export function initialsOf(name: string): string {
  return name
    .split(/\s+|@/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
