"use server";

import { db } from "@/lib/supabase";
import { emailHash, normaliseEmail } from "@/lib/voter";

type Fail = { ok: false; error: string };

const MESSAGES: Record<string, string> = {
  closed: "Voting is closed right now.",
  voted: "This email has already voted.",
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

/** Step 1: check the email on the server (voting open, not voted yet). */
export async function checkEmail(rawEmail: string): Promise<{ ok: true } | Fail> {
  const email = normaliseEmail(rawEmail);
  if (!email) return fail("bad_email");
  try {
    const { data, error } = await db().rpc("check_voter", { p_email_hash: emailHash(email) });
    if (error) throw error;
    return data === "ok" ? { ok: true } : fail(String(data));
  } catch (e) {
    console.error(e);
    return fail("error");
  }
}

/** Final step: one vote per email, enforced atomically in the database. */
export async function submitVote(rawEmail: string, rawGuy: string, rawGirl: string): Promise<{ ok: true } | Fail> {
  const email = normaliseEmail(rawEmail);
  if (!email) return fail("bad_email");
  const guy = cleanName(rawGuy);
  const girl = cleanName(rawGirl);
  if (!guy || !girl) return fail("bad_name");
  try {
    const { data, error } = await db().rpc("cast_vote", { p_email_hash: emailHash(email), p_guy: guy, p_girl: girl });
    if (error) throw error;
    return data === "ok" ? { ok: true } : fail(String(data));
  } catch (e) {
    console.error(e);
    return fail("error");
  }
}
