"use server";

import { randomInt } from "crypto";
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

// ── Candidates ────────────────────────────────────────
function readCandidate(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const klass = String(formData.get("class") ?? "").trim().slice(0, 40);
  const category = String(formData.get("category") ?? "");
  if (!name) back({ err: "Name is required" });
  if (category !== "guy" && category !== "girl") back({ err: "Choose guy or girl" });
  return { name, class: klass, category };
}

export async function addCandidate(formData: FormData) {
  await requireAdmin();
  const { error } = await db().from("candidates").insert(readCandidate(formData));
  if (error) back({ err: error.message });
  back({ ok: "Candidate added" });
}

export async function updateCandidate(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const { error } = await db().from("candidates").update(readCandidate(formData)).eq("id", id);
  if (error) back({ err: error.message });
  back({ ok: "Candidate updated" });
}

export async function deleteCandidate(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const { error } = await db().from("candidates").delete().eq("id", id);
  if (error) {
    back({ err: error.code === "23503" ? "Can't remove: this candidate already has votes" : error.message });
  }
  back({ ok: "Candidate removed" });
}

// ── Codes ─────────────────────────────────────────────
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

function newCode(): string {
  let s = "";
  for (let i = 0; i < 8; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

export async function generateCodes(formData: FormData) {
  await requireAdmin();
  const n = Math.floor(Number(formData.get("count")));
  if (!Number.isFinite(n) || n < 1 || n > 1000) back({ err: "Enter a number from 1 to 1000" });
  const set = new Set<string>();
  while (set.size < n) set.add(newCode());
  const rows = [...set].map((code) => ({ code }));
  const { error } = await db().from("codes").upsert(rows, { onConflict: "code", ignoreDuplicates: true });
  if (error) back({ err: error.message });
  back({ ok: `${n} codes generated` });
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
  const guy = String(formData.get("guy") ?? "") || null;
  const girl = String(formData.get("girl") ?? "") || null;
  const { error } = await db()
    .from("settings")
    .update({ winner_guy_id: guy, winner_girl_id: girl })
    .eq("id", 1);
  if (error) back({ err: error.message });
  back({ ok: "Winners saved" });
}
