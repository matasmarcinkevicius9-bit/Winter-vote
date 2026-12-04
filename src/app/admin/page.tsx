import type { Metadata } from "next";
import { isAdmin } from "@/lib/admin-auth";
import { db, type Candidate } from "@/lib/supabase";
import {
  addCandidate, deleteCandidate, generateCodes, login, logout,
  setVoting, setWinners, updateCandidate,
} from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin · Under the Stars" };

type SP = Promise<{ err?: string; ok?: string }>;

function Flash({ err, ok }: { err?: string; ok?: string }) {
  if (err) return <p role="alert" className="rounded-xl bg-rose-900/60 p-3 text-rose-100">{err}</p>;
  if (ok) return <p role="status" className="rounded-xl bg-emerald-900/50 p-3 text-emerald-100">{ok}</p>;
  return null;
}

export default async function AdminPage({ searchParams }: { searchParams: SP }) {
  const { err, ok } = await searchParams;

  if (!(await isAdmin())) {
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <h1 className="heading text-3xl">Admin</h1>
        <p className="script text-3xl text-silver">Under the Stars</p>
        <form action={login} className="card mt-6 space-y-4">
          <label htmlFor="password" className="block font-semibold">Password</label>
          <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
          <Flash err={err} />
          <button className="btn">Log in</button>
        </form>
      </main>
    );
  }

  const [settingsRes, candRes, countsRes, codesTotal, codesUsed] = await Promise.all([
    db().from("settings").select("*").eq("id", 1).single(),
    db().from("candidates").select("id,name,class,category").order("name"),
    db().rpc("vote_counts"),
    db().from("codes").select("*", { count: "exact", head: true }),
    db().from("codes").select("*", { count: "exact", head: true }).eq("used", true),
  ]);

  const settings = settingsRes.data ?? { voting_open: false, winner_guy_id: null, winner_girl_id: null };
  const candidates = (candRes.data ?? []) as Candidate[];
  const counts = new Map<string, number>();
  for (const r of (countsRes.data ?? []) as { candidate_id: string; votes: number }[]) {
    counts.set(r.candidate_id, (counts.get(r.candidate_id) ?? 0) + Number(r.votes));
  }
  const total = codesTotal.count ?? 0;
  const used = codesUsed.count ?? 0;
  const turnout = total ? Math.round((used / total) * 100) : 0;
  const open = !!settings.voting_open;
  const dbError = settingsRes.error || candRes.error || countsRes.error || codesTotal.error;

  const ranked = (cat: "guy" | "girl") =>
    candidates
      .filter((c) => c.category === cat)
      .map((c) => ({ ...c, votes: counts.get(c.id) ?? 0 }))
      .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));

  const groups = [
    { cat: "guy" as const, label: "Guys", list: ranked("guy"), winner: settings.winner_guy_id },
    { cat: "girl" as const, label: "Girls", list: ranked("girl"), winner: settings.winner_girl_id },
  ];

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="heading text-3xl">Admin</h1>
          <p className="script text-3xl text-silver">Sous les étoiles</p>
        </div>
        <form action={logout}><button className="btn-ghost min-h-12 px-4 text-base">Log out</button></form>
      </div>

      <Flash err={err} ok={ok} />
      {dbError && (
        <Flash err="Can't reach the database. Check SUPABASE_URL / SUPABASE_SECRET_KEY in Vercel and that schema.sql was run." />
      )}

      {/* Voting status */}
      <section className="card space-y-4">
        <h2 className="heading text-xl">Voting</h2>
        <p className="text-lg">
          Status:{" "}
          <strong className={open ? "text-emerald-300" : "text-rose-300"}>{open ? "OPEN" : "CLOSED"}</strong>
        </p>
        <form action={setVoting}>
          <input type="hidden" name="open" value={open ? "false" : "true"} />
          <button className="btn">{open ? "Close voting" : "Open voting"}</button>
        </form>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Votes" value={used} />
          <Stat label="Codes" value={total} />
          <Stat label="Turnout" value={`${turnout}%`} />
        </div>
      </section>

      {/* Results */}
      <section className="card space-y-5">
        <h2 className="heading text-xl">Results</h2>
        <form action={setWinners} className="space-y-5">
          {groups.map(({ cat, label, list, winner }) => {
            const top = list[0]?.votes ?? 0;
            const leaders = top > 0 ? list.filter((c) => c.votes === top) : [];
            return (
              <fieldset key={cat} className="space-y-2">
                <legend className="mb-2 flex flex-wrap items-center gap-2 font-semibold">
                  {label}
                  {leaders.length > 1 && (
                    <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-night">
                      TIE · {leaders.length} at {top}
                    </span>
                  )}
                </legend>
                {list.length === 0 && <p className="text-sm text-silver">No candidates.</p>}
                {list.map((c) => (
                  <label key={c.id} className="flex min-h-12 items-center gap-3 rounded-xl bg-night/50 px-3 py-2">
                    <input
                      type="radio"
                      name={cat}
                      value={c.id}
                      defaultChecked={winner === c.id}
                      disabled={open}
                      className="h-5 w-5 accent-[#E3C07A]"
                    />
                    <span className="min-w-0 flex-1 break-words">
                      {c.name} <span className="text-sm text-silver">{c.class}</span>
                      {winner === c.id && <span className="ml-2 text-gold">★ winner</span>}
                    </span>
                    <span className="font-mono text-lg tabular-nums">{c.votes}</span>
                  </label>
                ))}
              </fieldset>
            );
          })}
          {open ? (
            <p className="text-sm text-silver">Close voting to choose the winners.</p>
          ) : (
            <button className="btn">Save winners</button>
          )}
        </form>
      </section>

      {/* Candidates */}
      <section className="card space-y-4">
        <h2 className="heading text-xl">Candidates</h2>
        <form action={addCandidate} className="space-y-3">
          <CandidateFields />
          <button className="btn">Add candidate</button>
        </form>
        <ul className="space-y-2">
          {candidates.map((c) => (
            <li key={c.id} className="rounded-xl bg-night/50">
              <details>
                <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-3 py-2">
                  <span className="min-w-0 break-words">
                    {c.name} <span className="text-sm text-silver">{c.class}</span>
                  </span>
                  <span className="shrink-0 rounded-full border border-silver/30 px-2 text-xs uppercase">{c.category}</span>
                </summary>
                <div className="space-y-3 border-t border-silver/20 p-3">
                  <form action={updateCandidate} className="space-y-3">
                    <input type="hidden" name="id" value={c.id} />
                    <CandidateFields c={c} />
                    <button className="btn">Save changes</button>
                  </form>
                  <form action={deleteCandidate}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="btn-ghost w-full border-rose-400/60 text-rose-200">Remove</button>
                  </form>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>

      {/* Codes */}
      <section className="card space-y-4">
        <h2 className="heading text-xl">Invite codes</h2>
        <p className="text-silver">{total} codes · {used} used · {total - used} unused</p>
        <form action={generateCodes} className="flex gap-2">
          <label htmlFor="count" className="sr-only">How many codes</label>
          <input id="count" name="count" type="number" inputMode="numeric" min={1} max={1000} defaultValue={50} className="input w-24 flex-none text-center" />
          <button className="btn">Generate codes</button>
        </form>
        <div className="grid gap-2 sm:grid-cols-2">
          <a href="/admin/codes?filter=unused" className="btn-ghost">Download unused (CSV)</a>
          <a href="/admin/codes?filter=all" className="btn-ghost">Download all (CSV)</a>
          <a href="/admin/codes?format=print" className="btn-ghost sm:col-span-2">Printable slips</a>
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-night/50 p-3">
      <div className="text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-xs uppercase tracking-wider text-silver">{label}</div>
    </div>
  );
}

function CandidateFields({ c }: { c?: Candidate }) {
  return (
    <>
      <input name="name" required maxLength={80} placeholder="Name" defaultValue={c?.name} className="input" aria-label="Name" />
      <input name="class" maxLength={40} placeholder="Class (e.g. 12B)" defaultValue={c?.class} className="input" aria-label="Class" />
      <div className="grid grid-cols-2 gap-2">
        {(["guy", "girl"] as const).map((cat) => (
          <label key={cat} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-silver/30 has-[:checked]:border-gold has-[:checked]:bg-gold/15">
            <input type="radio" name="category" value={cat} required defaultChecked={c?.category === cat} className="h-5 w-5 accent-[#E3C07A]" />
            <span className="capitalize">{cat}</span>
          </label>
        ))}
      </div>
    </>
  );
}
