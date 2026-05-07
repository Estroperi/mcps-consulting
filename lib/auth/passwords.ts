import "server-only";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Password hashing using Node's built-in scrypt KDF.
 *
 * Stored format: `scrypt$<saltHex>$<keyHex>` — self-describing so
 * future migrations can add new schemes side-by-side.
 *
 * scrypt is memory-hard and is good enough for a school-project
 * deliverable. For real production at scale, swap to argon2id.
 */

const SALT_LEN = 16;
const KEY_LEN = 64;
const SCHEME = "scrypt";

export function hashPassword(plain: string): string {
  const salt = randomBytes(SALT_LEN).toString("hex");
  const key = scryptSync(plain, salt, KEY_LEN).toString("hex");
  return `${SCHEME}$${salt}$${key}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3) return false;
  const [scheme, salt, expected] = parts;
  if (scheme !== SCHEME || !salt || !expected) return false;

  let computed: Buffer;
  try {
    computed = scryptSync(plain, salt, KEY_LEN);
  } catch {
    return false;
  }
  const expectedBuf = Buffer.from(expected, "hex");
  if (computed.length !== expectedBuf.length) return false;
  return timingSafeEqual(computed, expectedBuf);
}
