import "server-only";
import { createHmac } from "crypto";

/**
 * Accepts only @gmail.com (and googlemail.com) or @lifv.lt addresses.
 * Returns a canonical form so trivial variants count as the same person:
 *  - lowercase, trimmed
 *  - Gmail ignores dots and "+anything", so a.b+1@gmail.com → ab@gmail.com
 *  - "+" aliases are not allowed for lifv.lt
 */
export function normaliseEmail(raw: unknown): string | null {
  const e = String(raw ?? "").trim().toLowerCase();
  const m = /^([a-z0-9._+-]{1,64})@(gmail\.com|googlemail\.com|lifv\.lt)$/.exec(e);
  if (!m) return null;
  const [, rawLocal, domain] = m;
  if (domain === "lifv.lt") {
    if (rawLocal.includes("+")) return null;
    return `${rawLocal}@lifv.lt`;
  }
  const local = rawLocal.split("+")[0].replace(/\./g, "");
  if (local.length < 1) return null;
  return `${local}@gmail.com`;
}

function key(): string {
  const k = process.env.SUPABASE_SECRET_KEY;
  if (!k) throw new Error("Missing SUPABASE_SECRET_KEY");
  return createHmac("sha256", k).update("uts-voter-hash-v1").digest("hex");
}

/** Keyed hash of the email: enforces one vote without storing the address. */
export function emailHash(email: string): string {
  return createHmac("sha256", key()).update(email).digest("hex");
}

/** Signed "this phone voted" marker: holds the voter's email hash + a signature so it can't be forged. */
export const PHONE_COOKIE = "uts_phone";

export function phoneToken(eHash: string): string {
  const sig = createHmac("sha256", key()).update(`phone:${eHash}`).digest("hex").slice(0, 32);
  return `${eHash}.${sig}`;
}

/** Returns the email hash inside a valid marker, or null if missing/forged. */
export function readPhoneToken(token: string | undefined): string | null {
  if (!token) return null;
  const [h, sig] = token.split(".");
  if (!h || !sig || h.length !== 64) return null;
  return phoneToken(h) === token ? h : null;
}
