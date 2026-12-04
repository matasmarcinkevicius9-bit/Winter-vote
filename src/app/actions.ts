"use server";

import { cookies } from "next/headers";
import { db } from "@/lib/supabase";
import { emailHash, normaliseEmail, PHONE_COOKIE, phoneToken, readPhoneToken } from "@/lib/voter";

type Fail = { ok: false; error: string };

const MESSAGES: Record<string, string> = {
  closed: "Voting is closed right now.",
  voted: "This email has already voted.",
  phone_voted: "Someone already voted from this phone. One vote per phone.",
  bad_name: "Please type a name for both the guy and the girl.",
  bad_email: "Use an email ending in @gmail.com or @lifv.lt.",
};
const fail = (key: string): Fail => ({ ok: false, error: MESSAGES[key] ?? "Something went wrong. Please try again." });

/** Trim, collapse spaces, drop odd characters, max 60. */
function cleanName(raw: unknown): string | null {
  const s = String(raw ?? "")
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\s'.-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return s.length >= 2 ? s : null;
}

/**
 * Has this phone (browser) already voted? True only while the vote it points to still exists,
 * so the admin's RESET automatically unlocks every phone.
 */
async function phoneHasVoted(): Promise<boolean> {
  const h = readPhoneToken((await cookies()).get(PHONE_COOKIE)?.value);
  if (!h) return false;
  const { data, error } = await db().from("voters").select("email_hash").eq("email_hash", h).maybeSingle();
  if (error) throw error;
  return !!data;
}

/** Called when the page opens, so a phone that already voted sees that straight away. */
export async function phoneStatus(): Promise<{ voted: boolean }> {
  try {
    return { voted: await phoneHasVoted() };
  } catch {
    return { voted: false }; // never block the page on a lookup error; submit re-checks
  }
}

/** Step 1: check the email on the server (voting open, not voted yet, phone not used). */
export async function checkEmail(rawEmail: string): Promise<{ ok: true } | Fail> {
  const email = normaliseEmail(rawEmail);
  if (!email) return fail("bad_email");
  try {
    if (await phoneHasVoted()) return fail("phone_voted");
    const { data, error } = await db().rpc("check_voter", { p_email_hash: emailHash(email) });
    if (error) throw error;
    return data === "ok" ? { ok: true } : fail(String(data));
  } catch (e) {
    console.error(e);
    return fail("error");
  }
}

/** Final step: one vote per email (atomic in the database) and one per phone. */
export async function submitVote(rawEmail: string, rawGuy: string, rawGirl: string): Promise<{ ok: true } | Fail> {
  const email = normaliseEmail(rawEmail);
  if (!email) return fail("bad_email");
  const guy = cleanName(rawGuy);
  const girl = cleanName(rawGirl);
  if (!guy || !girl) return fail("bad_name");
  try {
    if (await phoneHasVoted()) return fail("phone_voted");
    const h = emailHash(email);
    const { data, error } = await db().rpc("cast_vote", { p_email_hash: h, p_guy: guy, p_girl: girl });
    if (error) throw error;
    if (data !== "ok") return fail(String(data));
    (await cookies()).set(PHONE_COOKIE, phoneToken(h), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 60,
    });
    return { ok: true };
  } catch (e) {
    console.error(e);
    return fail("error");
  }
}
