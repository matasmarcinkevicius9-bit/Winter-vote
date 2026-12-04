"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/supabase";
import { ADMIN_COOKIE, passwordMatches, requireAdmin, sessionToken } from "@/lib/admin-auth";

function back(params: Record<string, string> = {}): never {
  const q = new URLSearchParams(params).toString();
  revalidatePath("/admin");
  redirect(q ? `/admin?${q}` : "/admin");
}

// ── Auth ──────────────────────────────────────────────
export async function login(formData: FormData) {
  const pw = String(formData.get("password") ?? "");
  if (!passwordMatches(pw)) {
    await new Promise((r) => setTimeout(r, 1000)); // slow down guessing
    redirect("/admin?err=Wrong%20password");
  }
  (await cookies()).set(ADMIN_COOKIE, sessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: 60 * 60 * 8,
  });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/admin" });
  redirect("/admin");
}

// ── Turnout ───────────────────────────────────────────
export async function setExpected(formData: FormData) {
  await requireAdmin();
  const n = Math.floor(Number(formData.get("expected")));
  if (!Number.isFinite(n) || n < 0 || n > 100000) back({ err: "Enter a valid number" });
  const { error } = await db().from("settings").update({ expected_voters: n }).eq("id", 1);
  if (error) back({ err: error.message });
  back({ ok: "Saved" });
}

// ── Voting & winners ──────────────────────────────────
export async function setVoting(formData: FormData) {
  await requireAdmin();
  const open = formData.get("open") === "true";
  const { error } = await db().from("settings").update({ voting_open: open }).eq("id", 1);
  if (error) back({ err: error.message });
  back({ ok: open ? "Voting is OPEN" : "Voting is CLOSED" });
}

export async function setWinners(formData: FormData) {
  await requireAdmin();
  const { data: s } = await db().from("settings").select("voting_open").eq("id", 1).single();
  if (s?.voting_open) back({ err: "Close voting before choosing winners" });
  const pick = (k: string) => String(formData.get(k) ?? "").trim().slice(0, 60) || null;
  const { error } = await db()
    .from("settings")
    .update({ winner_guy: pick("guy"), winner_girl: pick("girl") })
    .eq("id", 1);
  if (error) back({ err: error.message });
  back({ ok: "Winners saved" });
}

// ── Reset (for testing before the real vote) ─────────
export async function resetVotes(formData: FormData) {
  await requireAdmin();
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== "RESET") {
    back({ err: "Type RESET to confirm" });
  }
  const v = await db().from("votes").delete().gte("id", 0);
  if (v.error) back({ err: v.error.message });
  const r = await db().from("voters").delete().neq("email_hash", "");
  if (r.error) back({ err: r.error.message });
  const s = await db().from("settings").update({ winner_guy: null, winner_girl: null }).eq("id", 1);
  if (s.error) back({ err: s.error.message });
  back({ ok: "All votes deleted. Every email and phone can vote again." });
}
