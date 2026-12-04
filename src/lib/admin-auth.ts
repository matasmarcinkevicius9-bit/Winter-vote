import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const ADMIN_COOKIE = "uts_admin";

function secret(): string {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || pw.length < 8) throw new Error("ADMIN_PASSWORD must be set (8+ characters)");
  return pw;
}

/** Session token = HMAC of a fixed label with the admin password. Changing the password logs everyone out. */
export function sessionToken(): string {
  return createHmac("sha256", secret()).update("uts-admin-session-v1").digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}

export function passwordMatches(input: string): boolean {
  const h = (s: string) => createHmac("sha256", "cmp").update(s).digest("hex");
  return safeEqual(h(input), h(secret()));
}

export async function isAdmin(): Promise<boolean> {
  const c = (await cookies()).get(ADMIN_COOKIE)?.value;
  return !!c && safeEqual(c, sessionToken());
}

/** Call at the top of every admin server action. Not logged in (or session expired) → back to the login form. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin?err=" + encodeURIComponent("Please log in again (your session ended)."));
}
