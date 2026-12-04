"use server";

import { db, type Candidate } from "@/lib/supabase";
import { emailHash, normaliseEmail } from "@/lib/voter";

type Fail = { ok: false; error: string };

const MESSAGES: Record<string, string> = {
  closed: "Voting is closed right now.",
  voted: "This email has already voted.",
  bad_candidate: "Please pick one guy and one girl from the list.",
  bad_email: "Use an email ending in @gmail.com or @lifv.lt.",
};
const fail = (key: string): Fail => ({ ok: false, error: MESSAGES[key] ?? "Something went wrong. Please try again." });

/** Step 1: check the email on the server, then return the ballot. */
export async function checkEmail(
  rawEmail: string,
): Promise<{ ok: true; guys: Candidate[]; girls: Candidate[] } | Fail> {
  const email = normaliseEmail(rawEmail);
  if (!email) return fail("bad_email");
  try {
    const { data, error } = await db().rpc("check_voter", { p_email_hash: emailHash(email) });
    if (error) throw error;
    if (data !== "ok") return fail(String(data));
    const { data: cands, error: cErr } = await db().from("candidates").select("id,name,class,category").order("name");
    if (cErr) throw cErr;
    const list = (cands ?? []) as Candidate[];
    return { ok: true, guys: list.filter((c) => c.category === "guy"), girls: list.filter((c) => c.category === "girl") };
  } catch (e) {
    console.error(e);
    return fail("error");
  }
}

/** Step 2: submit. One vote per email, enforced atomically in the database. */
export async function submitVote(rawEmail: string, guyId: string, girlId: string): Promise<{ ok: true } | Fail> {
  const email = normaliseEmail(rawEmail);
  const uuid = /^[0-9a-f-]{36}$/i;
  if (!email) return fail("bad_email");
  if (!uuid.test(guyId) || !uuid.test(girlId)) return fail("bad_candidate");
  try {
    const { data, error } = await db().rpc("cast_vote", { p_email_hash: emailHash(email), p_guy: guyId, p_girl: girlId });
    if (error) throw error;
    return data === "ok" ? { ok: true } : fail(String(data));
  } catch (e) {
    console.error(e);
    return fail("error");
  }
}
