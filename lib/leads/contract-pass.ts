import { createHash, createHmac, timingSafeEqual } from "crypto";

/**
 * Proof that a contract passed the format check (client, 28 November
 * 2026: no new project unless the contract is in MCPS's format).
 *
 * The New Project form checks the file first (verify-contract), then
 * creates the project, then uploads the file. So the check can't be left
 * to the form: the create route asks for this pass, which only the
 * server can sign, and the upload route checks the pass belongs to the
 * very file being attached. Server-only: the secret never reaches a
 * browser.
 *
 *   <sha256 of the file>.<expiry, ms>.<HMAC of both>
 */
const LIFETIME_MS = 3 * 60 * 60 * 1000;

function secret(): string {
  return (
    process.env.CONTRACT_PASS_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    // Demo copy with no database: still signed, just with a fixed key.
    "mcps-demo-contract-pass"
  );
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function fileHash(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

/** Issued by verify-contract when a file passes. */
export function issueContractPass(hash: string): string {
  const payload = `${hash}.${Date.now() + LIFETIME_MS}`;
  return `${payload}.${sign(payload)}`;
}

/**
 * The pass is genuine and not expired; with `hash`, it is also for that
 * exact file.
 */
export function checkContractPass(token: unknown, hash?: string): boolean {
  if (typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [h, exp, mac] = parts as [string, string, string];
  if (!/^[0-9a-f]{64}$/.test(h) || !/^\d{10,}$/.test(exp)) return false;
  const want = Buffer.from(sign(`${h}.${exp}`));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return false;
  if (Number(exp) < Date.now()) return false;
  return hash === undefined || hash === h;
}
