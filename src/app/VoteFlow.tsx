"use client";

import { useEffect, useState, useTransition } from "react";
import { checkEmail, phoneStatus, submitVote } from "./actions";
import Confetti from "@/components/Confetti";
import { playPop, unlockAudio } from "@/lib/pop-sound";

type Step = "email" | "guy" | "girl" | "confirm" | "done" | "already";

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();

const OFFLINE = "Connection problem. Check your internet and tap again. If it keeps happening, reload the page.";

/** Calls a server action; a dropped connection becomes a friendly message instead of crashing the page. */
async function safe<T>(fn: () => Promise<T>): Promise<T | { ok: false; error: string }> {
  try {
    return await fn();
  } catch {
    return { ok: false, error: OFFLINE };
  }
}

export default function VoteFlow() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [guy, setGuy] = useState("");
  const [girl, setGirl] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  // If this phone already voted, say so straight away.
  useEffect(() => {
    phoneStatus().then((r) => r.voted && setStep((s) => (s === "email" ? "already" : s))).catch(() => {});
  }, []);

  const onEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await safe(() => checkEmail(email.trim()));
      if (!r.ok) return r.error.includes("this phone") ? setStep("already") : setError(r.error);
      setStep("guy");
    });
  };

  const onSubmit = () => {
    setError("");
    unlockAudio(); // must happen during the tap so phones allow the sound
    start(async () => {
      const r = await safe(() => submitVote(email.trim(), tidy(guy), tidy(girl)));
      if (!r.ok) return setError(r.error);
      playPop();
      setStep("done");
    });
  };

  if (step === "done") {
    return (
      <div className="card text-center" role="status">
        <Confetti />
        <p className="script text-5xl text-gold">Merci !</p>
        <h2 className="heading mt-2 text-2xl">Your vote is in</h2>
        <p className="mt-3 text-silver">
          Thanks for voting. Winners will be announced at the dance — see you under the stars.
        </p>
      </div>
    );
  }

  if (step === "already") {
    return (
      <div className="card text-center" role="status">
        <p className="script text-5xl text-gold">Merci !</p>
        <h2 className="heading mt-2 text-2xl">This phone already voted</h2>
        <p className="mt-3 text-silver">One vote per phone. Winners will be announced at the dance — see you under the stars.</p>
      </div>
    );
  }

  if (step === "email") {
    return (
      <form onSubmit={onEmail} className="card">
        <label htmlFor="email" className="heading block text-lg">Your email</label>
        <p className="mt-1 text-sm text-silver">Use your @gmail.com or @lifv.lt email. Each email can vote once.</p>
        <input
          id="email" name="email" type="email" value={email}
          onChange={(e) => { setError(""); setEmail(e.target.value.replace(/\s/g, "")); }}
          autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          inputMode="email" enterKeyHint="go" placeholder="name@lifv.lt"
          className="mt-4 w-full rounded-2xl border-2 border-silver/40 bg-night/70 px-4 py-4 text-lg text-cream placeholder:text-silver/40 focus:border-gold focus:outline-none"
        />
        <div className="mt-2 flex gap-2">
          {["@lifv.lt", "@gmail.com"].map((d) => (
            <button key={d} type="button" className="min-h-11 flex-1 rounded-xl border border-silver/30 text-silver active:bg-plum"
              onClick={() => setEmail((v) => v.split("@")[0] + d)}>
              {d}
            </button>
          ))}
        </div>
        {error && <p role="alert" className="mt-3 text-center text-rose-200">{error}</p>}
        <button type="submit" disabled={pending || !email.includes("@")} className="btn mt-4">
          {pending ? "Checking…" : "Continue"}
        </button>
      </form>
    );
  }

  if (step === "guy" || step === "girl") {
    const isGuy = step === "guy";
    const value = isGuy ? guy : girl;
    const ok = tidy(value).length >= 2;
    return (
      <form
        className="card"
        onSubmit={(e) => { e.preventDefault(); if (ok) setStep(isGuy ? "girl" : "confirm"); }}
      >
        <p className="text-sm uppercase tracking-widest text-silver">Step {isGuy ? 1 : 2} of 3</p>
        <label htmlFor="name" className="heading mt-1 block text-2xl">
          Type one {isGuy ? "guy" : "girl"}
        </label>
        <p className="script text-3xl text-gold">{isGuy ? "Roi de la soirée" : "Reine de la soirée"}</p>
        <p className="mt-2 text-sm text-silver">First and last name, so we know who you mean.</p>
        <input
          key={step}
          id="name" name="name" value={value} autoFocus maxLength={60}
          onChange={(e) => (isGuy ? setGuy(e.target.value) : setGirl(e.target.value))}
          autoComplete="off" autoCapitalize="words" autoCorrect="off" spellCheck={false}
          enterKeyHint="next" placeholder={isGuy ? "e.g. Lukas Petrauskas" : "e.g. Emma Laurent"}
          className="mt-4 w-full rounded-2xl border-2 border-silver/40 bg-night/70 px-4 py-4 text-xl text-cream placeholder:text-silver/40 focus:border-gold focus:outline-none"
        />
        <div className="mt-5 flex gap-3">
          <button type="button" className="btn-ghost" onClick={() => setStep(isGuy ? "email" : "guy")}>Back</button>
          <button type="submit" className="btn" disabled={!ok}>Next</button>
        </div>
      </form>
    );
  }

  return (
    <div className="card">
      <p className="text-sm uppercase tracking-widest text-silver">Step 3 of 3</p>
      <h2 className="heading mt-1 text-2xl">Confirm your vote</h2>
      <dl className="mt-4 space-y-3">
        <div className="rounded-2xl border border-silver/25 bg-night/50 p-4">
          <dt className="text-sm text-silver">Guy</dt>
          <dd className="break-words text-xl font-semibold">{tidy(guy)}</dd>
        </div>
        <div className="rounded-2xl border border-silver/25 bg-night/50 p-4">
          <dt className="text-sm text-silver">Girl</dt>
          <dd className="break-words text-xl font-semibold">{tidy(girl)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-sm text-silver">Votes are final and can&apos;t be changed.</p>
      {error && <p role="alert" className="mt-3 text-rose-200">{error}</p>}
      <div className="mt-5 flex gap-3">
        <button type="button" className="btn-ghost" disabled={pending} onClick={() => setStep("girl")}>Back</button>
        <button type="button" className="btn" disabled={pending} onClick={onSubmit}>
          {pending ? "Sending…" : "Submit vote"}
        </button>
      </div>
    </div>
  );
}
