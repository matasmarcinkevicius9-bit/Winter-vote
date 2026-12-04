"use server";

import { db, normaliseCode, type Candidate } from "@/lib/supabase";

export type CheckResult =
  | { ok: true; code: string; guys: Candidate[]; girls: Candidate[] }
  | { ok: false; error: string };

const MESSAGES: Record<string, string> = {
  closed: "Voting is closed right now.",
  invalid: "That code wasn't recognised. Check it and try again.",
  used: "This code has already been used to vote.",
  bad_candidate: "Please pick one guy and one girl from the list.",
};

async function votingOpen(): Promise<boolean> {
  const { data, error } = await db().from("settings").select("voting_open").eq("id", 1).single();
  if (error) throw error;
  return !!data?.voting_open;
}

/** Step 1: check the invite code on the server and return the ballot. */
export async function checkCode(raw: string): Promise<CheckResult> {
  const code = normaliseCode(raw);
  if (code.length < 6) return { ok: false, error: MESSAGES.invalid };
  try {
    if (!(await votingOpen())) return { ok: false, error: MESSAGES.closed };

    const { data: row, error } = await db().from("codes").select("used").eq("code", code).maybeSingle();
    if (error) throw error;
    if (!row) {
      await new Promise((r) => setTimeout(r, 400)); // slow down guessing
      return { ok: false, error: MESSAGES.invalid };
    }
    if (row.used) return { ok: false, error: MESSAGES.used };

    const { data: cands, error: cErr } = await db()
      .from("candidates")
      .select("id,name,class,category")
      .order("name");
    if (cErr) throw cErr;
    const list = (cands ?? []) as Candidate[];
    return {
      ok: true,
      code,
      guys: list.filter((c) => c.category === "guy"),
      girls: list.filter((c) => c.category === "girl"),
    };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

/** Step 2: submit. All rules are re-checked atomically in the database. */
export async function submitVote(
  raw: string,
  guyId: string,
  girlId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const code = normaliseCode(raw);
  const uuid = /^[0-9a-f-]{36}$/i;
  if (!uuid.test(guyId) || !uuid.test(girlId)) return { ok: false, error: MESSAGES.bad_candidate };
  try {
    const { data, error } = await db().rpc("cast_vote", { p_code: code, p_guy: guyId, p_girl: girlId });
    if (error) throw error;
    if (data === "ok") return { ok: true };
    return { ok: false, error: MESSAGES[String(data)] ?? "Vote not accepted." };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
