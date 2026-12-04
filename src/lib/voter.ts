import "server-only";
import { createHmac, randomInt } from "crypto";
import nodemailer from "nodemailer";

export const SCHOOL_DOMAIN = "lifv.lt";

/** Lowercase + trim; returns null unless it is a plain address at the school domain. */
export function normaliseEmail(raw: unknown): string | null {
  const e = String(raw ?? "").trim().toLowerCase();
  // No "+" aliases, so one mailbox = one vote.
  return /^[a-z0-9._-]{1,64}@lifv\.lt$/.test(e) ? e : null;
}

function key(): string {
  const k = process.env.SUPABASE_SECRET_KEY;
  if (!k) throw new Error("Missing SUPABASE_SECRET_KEY");
  return createHmac("sha256", k).update("uts-voter-hash-v1").digest("hex");
}

/** Keyed hash of the email: lets us enforce one vote without storing the address. */
export function emailHash(email: string): string {
  return createHmac("sha256", key()).update(email).digest("hex");
}

export function codeHash(eHash: string, code: string): string {
  return createHmac("sha256", key()).update(`${eHash}:${code}`).digest("hex");
}

export function newCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export async function sendCodeEmail(to: string, code: string): Promise<void> {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) throw new Error("Missing SMTP_USER or SMTP_PASS");
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: Number(process.env.SMTP_PORT || 465) === 465,
    auth: { user, pass },
  });
  await transport.sendMail({
    from: `"Winter Dance Vote" <${user}>`,
    to,
    subject: `${code} is your Winter Dance voting code`,
    text: `Your voting code is ${code}\n\nIt works for 10 minutes. If you didn't ask for this, ignore this email.\n\nUnder the Stars · Sous les étoiles`,
    html: `<div style="font-family:system-ui,sans-serif;background:#141027;color:#F5F0DC;padding:24px;border-radius:12px;text-align:center">
<p style="letter-spacing:3px;font-size:12px;color:#C9C6BC;margin:0">WINTER DANCE · UNDER THE STARS</p>
<p style="font-size:14px;margin:16px 0 4px">Your voting code</p>
<p style="font-size:36px;font-weight:800;letter-spacing:8px;margin:0">${code}</p>
<p style="font-size:12px;color:#C9C6BC;margin-top:16px">Valid for 10 minutes. If you didn't ask for this, ignore this email.</p></div>`,
  });
}
