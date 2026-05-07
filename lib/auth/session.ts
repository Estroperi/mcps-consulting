import "server-only";
import { cookies } from "next/headers";
import { createHmac } from "node:crypto";
import type { SiteRole } from "@/lib/auth";

/**
 * Stateless signed-cookie sessions for demo mode (no Supabase).
 *
 * The cookie carries a base64url(JSON{user_id, email, role, name, exp})
 * plus an HMAC-SHA256 signature so the server knows it wasn't tampered
 * with. Same approach as Iron-Session / Clerk's encrypted cookies, just
 * minimal.
 *
 * In production with Supabase configured, this is bypassed entirely —
 * Supabase Auth manages its own cookies.
 */

const COOKIE_NAME = "mcps_session";
const ONE_WEEK_S = 7 * 24 * 60 * 60;

export type SessionData = {
  user_id: string;
  email: string;
  role: SiteRole;
  name?: string;
};

function getSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "demo-mcps-session-secret-change-in-prod-by-setting-SESSION_SECRET"
  );
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("hex");
}

function encode(data: SessionData): string {
  const payload = JSON.stringify({ ...data, exp: Date.now() + ONE_WEEK_S * 1000 });
  const encoded = Buffer.from(payload, "utf8").toString("base64url");
  const sig = sign(encoded);
  return `${encoded}.${sig}`;
}

function decode(token: string | undefined): SessionData | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot === -1) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (sign(encoded) !== sig) return null;
  try {
    const json = Buffer.from(encoded, "base64url").toString("utf8");
    const data = JSON.parse(json) as SessionData & { exp: number };
    if (typeof data.exp !== "number" || Date.now() > data.exp) return null;
    return {
      user_id: data.user_id,
      email: data.email,
      role: data.role,
      name: data.name,
    };
  } catch {
    return null;
  }
}

export function setSessionCookie(data: SessionData): void {
  cookies().set(COOKIE_NAME, encode(data), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_WEEK_S,
  });
}

export function clearSessionCookie(): void {
  cookies().set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function getCurrentSession(): SessionData | null {
  return decode(cookies().get(COOKIE_NAME)?.value);
}
