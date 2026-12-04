"use server";

import { db, type Candidate } from "@/lib/supabase";
import { codeHash, emailHash, newCode, normaliseEmail, sendCodeEmail } from "@/lib/voter";

type Fail = { ok: false; error: string };

const MESSAGES: Record<string, string> = {
  closed: "Voting is closed right now.",
  voted: "This email has already voted.",
  wait: "A code was just sent. Wait a minute before asking for another.",
  wrong: "That code is wrong. Check the email and try again.",
  expired: "That code has expired. Ask for a new one.",
  locked: "Too many wrong tries. Ask for a new code.",
  bad_candidate: "Please pick one guy and one girl from the list.",
  bad_email: "Use your school email ending in @lifv.lt.",
};
const fail = (key: string): Fail => ({ ok: false, error: MESSAGES[key] ?? "Something went wrong. Please try again." });
const cleanCode = (c: unknown) => String(c ?? "").replace(/\D/g, "").slice(0, 6);

/** Step 1: send a 6-digit code to a @lifv.lt address. */
export async function requestCode(rawEmail: string): Promise<{ ok: true } | Fail> {
  const email = normaliseEmail(rawEmail);
  if (!email) return fail("bad_email");
  try {
    const h = emailHash(email);
    const code = newCode();
    const { data, error } = await db().rpc("request_login", { p_email_hash: h, p_code_hash: codeHash(h, code) });
    if (error) throw error;
    if (data !== "ok") return fail(String(data));
    await sendCodeEmail(email, code);
    return { ok: true };
  } catch (e) {
    console.error(e);
    return fail("error");
  }
}

/** Step 2: check the code on the server, then return the ballot. */
export async function verifyCode(
  rawEmail: string,
  rawCode: string,
): Promise<{ ok: true; guys: Candidate[]; girls: Candidate[] } | Fail> {
  const email = normaliseEmail(rawEmail);
  const code = cleanCode(rawCode);
  if (!email) return fail("bad_email");
  if (code.length !== 6) return fail("wrong");
  try {
    const h = emailHash(email);
    const { data, error } = await db().rpc("check_login", { p_email_hash: h, p_code_hash: codeHash(h, code) });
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

/** Step 3: submit. Everything is re-checked atomically in the database. */
export async function submitVote(
  rawEmail: string,
  rawCode: string,
  guyId: string,
  girlId: string,
): Promise<{ ok: true } | Fail> {
  const email = normaliseEmail(rawEmail);
  const code = cleanCode(rawCode);
  const uuid = /^[0-9a-f-]{36}$/i;
  if (!email) return fail("bad_email");
  if (!uuid.test(guyId) || !uuid.test(girlId)) return fail("bad_candidate");
  try {
    const h = emailHash(email);
    const { data, error } = await db().rpc("cast_vote", {
      p_email_hash: h, p_code_hash: codeHash(h, code), p_guy: guyId, p_girl: girlId,
    });
    if (error) throw error;
    return data === "ok" ? { ok: true } : fail(String(data));
  } catch (e) {
    console.error(e);
    return fail("error");
  }
}
