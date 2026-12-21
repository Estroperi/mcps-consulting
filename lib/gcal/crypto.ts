import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Refresh tokens are as good as a password to the consultant's calendar,
 * so they're encrypted before they reach the database. The key comes from
 * GOOGLE_TOKEN_SECRET (falling back to SESSION_SECRET), hashed to 32 bytes.
 * Format: base64(iv | tag | ciphertext).
 */
function key(): Buffer {
  const secret = process.env.GOOGLE_TOKEN_SECRET || process.env.SESSION_SECRET;
  if (!secret) throw new Error("GOOGLE_TOKEN_SECRET (or SESSION_SECRET) is not set");
  return createHash("sha256").update(secret).digest();
}

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}

export function open(sealed: string): string {
  const raw = Buffer.from(sealed, "base64");
  const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}
