/**
 * Account wording shared by the browser and the server — the sign-in
 * form, the profile pages and the routes behind them say the same thing.
 */

/** Shortest password any account may set, at registration or later. */
export const PASSWORD_MIN = 8;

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
