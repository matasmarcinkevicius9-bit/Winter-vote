"use client";

import { useState, useTransition } from "react";
import { requestCode, verifyCode, submitVote } from "./actions";
import type { Candidate } from "@/lib/supabase";

type Step = "email" | "code" | "guy" | "girl" | "confirm" | "done";

export default function VoteFlow() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [guys, setGuys] = useState<Candidate[]>([]);
  const [girls, setGirls] = useState<Candidate[]>([]);
  const [guy, setGuy] = useState<Candidate | null>(null);
  const [girl, setGirl] = useState<Candidate | null>(null);
  const [pending, start] = useTransition();

  const fullEmail = email.includes("@") ? email.trim() : `${email.trim()}@lifv.lt`;

  const onEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await requestCode(fullEmail);
      if (!r.ok) return setError(r.error);
      setCode("");
      setStep("code");
    });
  };

  const onCode = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await verifyCode(fullEmail, code);
      if (!r.ok) return setError(r.error);
      setGuys(r.guys);
      setGirls(r.girls);
      setStep("guy");
    });
  };

  const onSubmit = () => {
    if (!guy || !girl) return;
    setError("");
    start(async () => {
      const r = await submitVote(fullEmail, code, guy.id, girl.id);
      if (!r.ok) return setError(r.error);
      setStep("done");
    });
  };

  if (step === "done") {
    return (
      <div className="card text-center" role="status">
        <p className="script text-5xl text-gold">Merci !</p>
        <h2 className="heading mt-2 text-2xl">Your vote is in</h2>
        <p className="mt-3 text-silver">
          Thanks for voting. Winners will be announced at the dance — see you under the stars.
        </p>
      </div>
    );
  }

  if (step === "email") {
    return (
      <form onSubmit={onEmail} className="card">
        <label htmlFor="email" className="heading block text-lg">Your school email</label>
        <p className="mt-1 text-sm text-silver">We&apos;ll email you a 6-digit code. One email = one vote.</p>
        <div className="mt-4 flex items-stretch overflow-hidden rounded-2xl border-2 border-silver/40 bg-night/70 focus-within:border-gold">
          <input
            id="email"
            name="email"
            value={email}
            onChange={(e) => { setError(""); setEmail(e.target.value.replace(/\s/g, "").replace(/@.*$/, "")); }}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="email"
            enterKeyHint="send"
            placeholder="firstname.lastname"
            className="min-w-0 flex-1 bg-transparent px-4 py-4 text-lg text-cream placeholder:text-silver/40 focus:outline-none"
          />
          <span className="flex items-center pr-4 text-lg text-silver">@lifv.lt</span>
        </div>
        {error && <p role="alert" className="mt-3 text-center text-rose-200">{error}</p>}
        <button type="submit" disabled={pending || !email.trim()} className="btn mt-4">
          {pending ? "Sending…" : "Send me a code"}
        </button>
      </form>
    );
  }

  if (step === "code") {
    return (
      <form onSubmit={onCode} className="card">
        <label htmlFor="code" className="heading block text-lg">Enter the code</label>
        <p className="mt-1 break-words text-sm text-silver">
          Sent to <strong className="text-cream">{fullEmail}</strong>. Check spam too.
        </p>
        <input
          id="code"
          name="code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9]*"
          enterKeyHint="go"
          placeholder="••••••"
          className="mt-4 w-full rounded-2xl border-2 border-silver/40 bg-night/70 px-4 py-4 text-center font-mono text-4xl tracking-[0.4em] text-cream placeholder:text-silver/30 focus:border-gold focus:outline-none"
        />
        {error && <p role="alert" className="mt-3 text-center text-rose-200">{error}</p>}
        <button type="submit" disabled={pending || code.length !== 6} className="btn mt-4">
          {pending ? "Checking…" : "Continue"}
        </button>
        <button type="button" className="mt-3 w-full py-3 text-silver underline" onClick={() => { setError(""); setStep("email"); }}>
          Wrong email or no code? Go back
        </button>
      </form>
    );
  }

  if (step === "guy" || step === "girl") {
    const isGuy = step === "guy";
    const list = isGuy ? guys : girls;
    const chosen = isGuy ? guy : girl;
    return (
      <div className="card">
        <p className="text-sm uppercase tracking-widest text-silver">Step {isGuy ? 1 : 2} of 3</p>
        <h2 className="heading mt-1 text-2xl">Pick one {isGuy ? "guy" : "girl"}</h2>
        <p className="script text-3xl text-gold">{isGuy ? "Roi de la soirée" : "Reine de la soirée"}</p>
        {list.length === 0 && <p className="mt-4 text-silver">No candidates yet.</p>}
        <ul className="mt-4 space-y-3" role="radiogroup" aria-label={isGuy ? "Guys" : "Girls"}>
          {list.map((c) => {
            const sel = chosen?.id === c.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={sel}
                  onClick={() => (isGuy ? setGuy(c) : setGirl(c))}
                  className={`flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left transition ${
                    sel ? "border-gold bg-gold/15" : "border-silver/25 bg-night/50 active:bg-plum"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block break-words text-lg font-semibold text-cream">{c.name}</span>
                    {c.class && <span className="block text-sm text-silver">{c.class}</span>}
                  </span>
                  <span
                    aria-hidden
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${
                      sel ? "border-gold bg-gold text-night" : "border-silver/50"
                    }`}
                  >
                    {sel ? "★" : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setStep(isGuy ? "email" : "guy")}
          >
            Back
          </button>
          <button
            type="button"
            className="btn"
            disabled={!chosen}
            onClick={() => setStep(isGuy ? "girl" : "confirm")}
          >
            Next
          </button>
        </div>
      </div>
    );
  }

  // confirm
  return (
    <div className="card">
      <p className="text-sm uppercase tracking-widest text-silver">Step 3 of 3</p>
      <h2 className="heading mt-1 text-2xl">Confirm your vote</h2>
      <dl className="mt-4 space-y-3">
        <div className="rounded-2xl border border-silver/25 bg-night/50 p-4">
          <dt className="text-sm text-silver">Guy</dt>
          <dd className="text-xl font-semibold break-words">{guy?.name}</dd>
        </div>
        <div className="rounded-2xl border border-silver/25 bg-night/50 p-4">
          <dt className="text-sm text-silver">Girl</dt>
          <dd className="text-xl font-semibold break-words">{girl?.name}</dd>
        </div>
      </dl>
      <p className="mt-4 text-sm text-silver">Votes are final and can&apos;t be changed.</p>
      {error && <p role="alert" className="mt-3 text-rose-200">{error}</p>}
      <div className="mt-5 flex gap-3">
        <button type="button" className="btn-ghost" disabled={pending} onClick={() => setStep("girl")}>
          Back
        </button>
        <button type="button" className="btn" disabled={pending} onClick={onSubmit}>
          {pending ? "Sending…" : "Submit vote"}
        </button>
      </div>
    </div>
  );
}
