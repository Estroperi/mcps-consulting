import "server-only";
import { randomUUID } from "node:crypto";
import { MANILA_TZ } from "@/lib/time/manila";

/**
 * Google Calendar over plain REST — no googleapis package (it's huge and
 * we need four calls). Off until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET
 * are set in the environment; every caller checks gcalConfigured() first.
 *
 * Scopes are the two smallest that do the job: create events (with a
 * Meet link) and read free/busy. Never the full `calendar` scope.
 * Researched 21 Dec 2026, see the reference memory.
 */
export const GCAL_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
];

export function gcalConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function redirectUri(origin: string): string {
  return `${origin}/api/gcal/callback`;
}

export function consentUrl(origin: string, state: string): string {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: GCAL_SCOPES.join(" "),
    // offline + consent: always hand back a refresh token, even on a
    // reconnect, or a second connect would leave us with none.
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

/** Thrown when Google won't take the refresh token any more. */
export class GrantRevoked extends Error {}

type TokenReply = {
  access_token?: string;
  refresh_token?: string;
  id_token?: string;
  scope?: string;
  error?: string;
  error_description?: string;
};

async function tokenCall(body: Record<string, string>): Promise<TokenReply> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      ...body,
    }),
    cache: "no-store",
  });
  return (await res.json().catch(() => ({}))) as TokenReply;
}

/** Trade the one-time code from the consent screen for tokens. */
export async function exchangeCode(code: string, origin: string) {
  const t = await tokenCall({
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri(origin),
  });
  if (!t.access_token || !t.refresh_token) {
    throw new Error(t.error_description || t.error || "Google sent no refresh token");
  }
  const granted = (t.scope ?? "").split(" ");
  const missing = GCAL_SCOPES.filter((s) => s.startsWith("https://") && !granted.includes(s));
  // The consent screen lets people untick scopes. Without both, half the
  // feature silently fails later, so refuse now and say why.
  if (missing.length) throw new Error("MISSING_SCOPES");
  return {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    googleEmail: emailFromIdToken(t.id_token) ?? "",
  };
}

function emailFromIdToken(idToken?: string): string | null {
  if (!idToken) return null;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.email === "string" ? payload.email : null;
  } catch {
    return null;
  }
}

/** Access tokens last an hour; cache them per refresh token in memory. */
const accessCache = new Map<string, { token: string; until: number }>();

export async function accessToken(refreshToken: string): Promise<string> {
  const hit = accessCache.get(refreshToken);
  if (hit && hit.until > Date.now()) return hit.token;
  const t = await tokenCall({ refresh_token: refreshToken, grant_type: "refresh_token" });
  if (t.error === "invalid_grant") throw new GrantRevoked(t.error_description || "invalid_grant");
  if (!t.access_token) throw new Error(t.error_description || t.error || "token refresh failed");
  accessCache.set(refreshToken, { token: t.access_token, until: Date.now() + 50 * 60_000 });
  return t.access_token;
}

async function api<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) throw new GrantRevoked("401 from Calendar API");
  if (!res.ok) throw new Error(json?.error?.message || `Calendar API ${res.status}`);
  return json as T;
}

export type Busy = { start: number; end: number };

/** Busy intervals on the consultant's primary calendar ("free" events don't count). */
export async function freeBusy(token: string, from: Date, to: Date): Promise<Busy[]> {
  const r = await api<{ calendars?: Record<string, { busy?: { start: string; end: string }[]; errors?: unknown[] }> }>(
    token,
    "/freeBusy",
    {
      method: "POST",
      body: JSON.stringify({
        timeMin: from.toISOString(),
        timeMax: to.toISOString(),
        timeZone: MANILA_TZ,
        items: [{ id: "primary" }],
      }),
    },
  );
  const cal = r.calendars?.primary;
  if (cal?.errors?.length) throw new Error("freeBusy returned errors for primary");
  return (cal?.busy ?? []).map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }));
}

type GEvent = {
  id: string;
  hangoutLink?: string;
  conferenceData?: {
    createRequest?: { status?: { statusCode?: string } };
    entryPoints?: { entryPointType?: string; uri?: string }[];
  };
};

function meetLinkOf(e: GEvent): string | null {
  return (
    e.hangoutLink ??
    e.conferenceData?.entryPoints?.find((p) => p.entryPointType === "video")?.uri ??
    null
  );
}

/**
 * Put the session on the consultant's calendar with a Meet link and invite
 * the customer (Google emails them the invite from the consultant's own
 * account). requestId = the booking id, so a retry never makes two Meets.
 */
export async function createMeetEvent(
  token: string,
  input: { bookingId: string; summary: string; description: string; start: Date; minutes: number; attendee: string },
): Promise<{ eventId: string; meetLink: string }> {
  const end = new Date(input.start.getTime() + input.minutes * 60_000);
  let ev = await api<GEvent>(token, "/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all", {
    method: "POST",
    body: JSON.stringify({
      summary: input.summary,
      description: input.description,
      start: { dateTime: input.start.toISOString(), timeZone: MANILA_TZ },
      end: { dateTime: end.toISOString(), timeZone: MANILA_TZ },
      attendees: [{ email: input.attendee }],
      conferenceData: {
        createRequest: { requestId: `mcps-${input.bookingId}-${randomUUID().slice(0, 8)}`, conferenceSolutionKey: { type: "hangoutsMeet" } },
      },
      reminders: { useDefault: true },
    }),
  });
  // Meet creation can come back "pending"; ask again a few times.
  for (let i = 0; i < 4 && !meetLinkOf(ev); i++) {
    await new Promise((r) => setTimeout(r, 700));
    ev = await api<GEvent>(token, `/calendars/primary/events/${encodeURIComponent(ev.id)}`);
  }
  const link = meetLinkOf(ev);
  if (!link) throw new Error("Google made the event but no Meet link yet");
  return { eventId: ev.id, meetLink: link };
}

export async function moveEvent(token: string, eventId: string, start: Date, minutes: number) {
  const end = new Date(start.getTime() + minutes * 60_000);
  await api(token, `/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=all`, {
    method: "PATCH",
    body: JSON.stringify({
      start: { dateTime: start.toISOString(), timeZone: MANILA_TZ },
      end: { dateTime: end.toISOString(), timeZone: MANILA_TZ },
    }),
  });
}

export async function cancelEvent(token: string, eventId: string) {
  await api(token, `/calendars/primary/events/${encodeURIComponent(eventId)}?sendUpdates=all`, {
    method: "PATCH",
    body: JSON.stringify({ status: "cancelled" }),
  });
}

/** Tell Google to drop our access when a consultant disconnects. */
export async function revoke(refreshToken: string) {
  // Token in the body, not the URL, so it never lands in a log line.
  await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token: refreshToken }),
    cache: "no-store",
  }).catch(() => undefined);
}
