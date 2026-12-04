"use client";

import { useState, useTransition } from "react";
import { checkCode, submitVote } from "./actions";
import type { Candidate } from "@/lib/supabase";

type Step = "code" | "guy" | "girl" | "confirm" | "done";

function formatCode(v: string) {
  const s = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  return s.length > 4 ? `${s.slice(0, 4)}-${s.slice(4)}` : s;
}

export default function VoteFlow({ initialCode = "" }: { initialCode?: string }) {
  const [step, setStep] = useState<Step>("code");
  const [code, setCode] = useState(formatCode(initialCode));
  const [error, setError] = useState("");
  const [guys, setGuys] = useState<Candidate[]>([]);
  const [girls, setGirls] = useState<Candidate[]>([]);
  const [guy, setGuy] = useState<Candidate | null>(null);
  const [girl, setGirl] = useState<Candidate | null>(null);
  const [pending, start] = useTransition();

  const onCheck = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await checkCode(code);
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
      const r = await submitVote(code, guy.id, girl.id);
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

  if (step === "code") {
    return (
      <form onSubmit={onCheck} className="card">
        <label htmlFor="code" className="heading block text-lg">
          Enter your invite code
        </label>
        <p className="mt-1 text-sm text-silver">It&apos;s on the slip you were given. One code = one vote.</p>
        <input
          id="code"
          name="code"
          value={code}
          onChange={(e) => setCode(formatCode(e.target.value))}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode="text"
          enterKeyHint="go"
          placeholder="XXXX-XXXX"
          aria-describedby={error ? "err" : undefined}
          className="mt-4 w-full rounded-2xl border-2 border-silver/40 bg-night/70 px-4 py-4 text-center font-mono text-3xl tracking-[0.2em] text-cream placeholder:text-silver/30 focus:border-gold focus:outline-none"
        />
        {error && <p id="err" role="alert" className="mt-3 text-center text-rose-200">{error}</p>}
        <button type="submit" disabled={pending || code.replace("-", "").length < 8} className="btn mt-4">
          {pending ? "Checking…" : "Continue"}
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
            onClick={() => setStep(isGuy ? "code" : "guy")}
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
