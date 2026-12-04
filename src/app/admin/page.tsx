import type { Metadata } from "next";
import { isAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/supabase";
import { login, logout, resetVotes, setExpected, setVoting, setWinners } from "./actions";
import AutoRefresh from "./AutoRefresh";
import { groupNames, nameKey } from "@/lib/names";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin · Under the Stars" };

type Row = { category: "guy" | "girl"; name_key: string; name: string; votes: number };

/** Turns a Supabase error into a plain-English hint for the admin. */
function explainDbError(e: unknown): string {
  const m = String((e as { message?: string; code?: string })?.message ?? e).toLowerCase();
  const code = String((e as { code?: string })?.code ?? "");
  if (m.includes("missing supabase_url")) return "SUPABASE_URL or SUPABASE_SECRET_KEY is missing in Vercel — add it, then Redeploy.";
  if (m.includes("invalid api key") || m.includes("jwt") || m.includes("unregistered api key") || code === "401")
    return "The secret key is wrong. Copy the Secret key (sb_secret_…) again into SUPABASE_SECRET_KEY, then Redeploy.";
  if (code === "42P01" || code === "PGRST205" || code === "PGRST202" || m.includes("does not exist") || m.includes("could not find"))
    return "The tables aren't there yet. Run schema.sql in Supabase → SQL Editor.";
  if (m.includes("fetch failed") || m.includes("enotfound") || m.includes("invalid url"))
    return "SUPABASE_URL looks wrong. It should be https://xxxx.supabase.co — fix it, then Redeploy.";
  if (m.includes("permission denied")) return "Permission denied — make sure you used the Secret key, not the publishable key.";
  return "Check SUPABASE_URL / SUPABASE_SECRET_KEY in Vercel and that schema.sql was run.";
}

function Flash({ err, ok }: { err?: string; ok?: string }) {
  if (err) return <p role="alert" className="rounded-xl bg-rose-900/60 p-3 text-rose-100">{err}</p>;
  if (ok) return <p role="status" className="rounded-xl bg-emerald-900/50 p-3 text-emerald-100">{ok}</p>;
  return null;
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ err?: string; ok?: string }> }) {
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

  type Res = { data: unknown; error: unknown; count?: number | null };
  const empty: Res = { data: null, error: null, count: null };
  let settingsRes: Res = empty, countsRes: Res = empty, votersRes: Res = empty;
  let dbError: unknown = null;
  try {
    [settingsRes, countsRes, votersRes] = await Promise.all([
      db().from("settings").select("*").eq("id", 1).single(),
      db().rpc("vote_counts"),
      db().from("voters").select("*", { count: "exact", head: true }),
    ]);
    dbError = settingsRes.error || countsRes.error || votersRes.error;
  } catch (e) {
    dbError = e;
  }
  const settings = (settingsRes.data as {
    voting_open: boolean; expected_voters: number; winner_guy: string | null; winner_girl: string | null;
  } | null) ?? { voting_open: false, expected_voters: 0, winner_guy: null, winner_girl: null };
  const rows = ((countsRes.data ?? []) as Row[]).map((r) => ({ ...r, votes: Number(r.votes) }));
  const total = Number(settings.expected_voters) || 0;
  const used = votersRes.count ?? 0;
  const turnout = total ? Math.round((used / total) * 100) : 0;
  const open = !!settings.voting_open;

  const ranked = (cat: "guy" | "girl") =>
    groupNames(rows.filter((r) => r.category === cat)).map((g) => ({ ...g, name_key: nameKey(g.name) }));
  const groups = [
    { cat: "guy" as const, label: "Guys", title: "Roi", list: ranked("guy"), winner: settings.winner_guy as string | null },
    { cat: "girl" as const, label: "Girls", title: "Reine", list: ranked("girl"), winner: settings.winner_girl as string | null },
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
      {!!dbError && (
        <Flash err={`Can't reach the database. ${explainDbError(dbError)} (Details: ${String((dbError as { message?: string }).message ?? dbError).slice(0, 200)})`} />
      )}

      {/* Live results */}
      <section className="card space-y-4 border-gold/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="heading text-xl">Live results</h2>
          <AutoRefresh />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {groups.map(({ cat, label, title, list, winner }) => {
            const top = list[0]?.votes ?? 0;
            const leaders = top > 0 ? list.filter((c) => c.votes === top) : [];
            const runnerUp = list.find((c) => c.votes < top);
            return (
              <div key={cat} className="rounded-2xl bg-night/60 p-4 text-center">
                <p className="text-xs uppercase tracking-[0.25em] text-silver">{title} · {label}</p>
                {winner ? (
                  <>
                    <p className="script mt-1 text-3xl text-gold">Winner</p>
                    <p className="heading break-words text-2xl">{winner}</p>
                  </>
                ) : leaders.length === 0 ? (
                  <p className="mt-3 text-silver">No votes yet</p>
                ) : (
                  <>
                    <p className="script mt-1 text-3xl text-gold">{leaders.length > 1 ? "Tie" : "Leading"}</p>
                    {leaders.map((c) => <p key={c.name_key} className="heading break-words text-2xl">{c.name}</p>)}
                    <p className="text-silver">{top} {top === 1 ? "vote" : "votes"}{runnerUp && leaders.length === 1 ? ` · next: ${runnerUp.votes}` : ""}</p>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-center text-sm text-silver">
          {used} {used === 1 ? "vote" : "votes"}{total ? ` · ${turnout}% turnout` : ""} · voting {open ? "open" : "closed"}
        </p>
      </section>

      {/* Voting status */}
      <section className="card space-y-4">
        <h2 className="heading text-xl">Voting</h2>
        <p className="text-lg">
          Status: <strong className={open ? "text-emerald-300" : "text-rose-300"}>{open ? "OPEN" : "CLOSED"}</strong>
        </p>
        <form action={setVoting}>
          <input type="hidden" name="open" value={open ? "false" : "true"} />
          <button className="btn">{open ? "Close voting" : "Open voting"}</button>
        </form>
      </section>

      {/* All names + choose winners */}
      <section className="card space-y-5">
        <h2 className="heading text-xl">All names</h2>
        <p className="text-sm text-silver">
          Spellings of the same name are added together automatically (accents, y/i, word order and small typos are ignored). Merged spellings are listed under each name.
        </p>
        <form action={setWinners} className="space-y-5">
          {groups.map(({ cat, label, list, winner }) => {
            const top = list[0]?.votes ?? 0;
            const ties = list.filter((c) => c.votes === top).length;
            return (
              <fieldset key={cat} className="space-y-2">
                <legend className="mb-2 flex flex-wrap items-center gap-2 font-semibold">
                  {label} <span className="text-sm font-normal text-silver">({list.length} names)</span>
                  {top > 0 && ties > 1 && (
                    <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-night">TIE · {ties} at {top}</span>
                  )}
                </legend>
                {list.length === 0 && <p className="text-sm text-silver">No votes yet.</p>}
                {list.map((c) => (
                  <label key={c.name_key} className="flex min-h-12 items-center gap-3 rounded-xl bg-night/50 px-3 py-2">
                    <input type="radio" name={cat} value={c.name} defaultChecked={winner === c.name} disabled={open}
                      className="h-5 w-5 accent-[#E3C07A]" />
                    <span className="min-w-0 flex-1 break-words">
                      {c.name}
                      {winner === c.name && <span className="ml-2 text-gold">★ winner</span>}
                      {c.spellings.length > 1 && (
                        <span className="mt-0.5 block text-xs text-silver">
                          incl. {c.spellings.slice(1).map((sp) => `${sp.name} (${sp.votes})`).join(", ")}
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-lg tabular-nums">{c.votes}</span>
                  </label>
                ))}
              </fieldset>
            );
          })}
          {open ? <p className="text-sm text-silver">Close voting to choose the winners.</p> : <button className="btn">Save winners</button>}
        </form>
      </section>

      {/* Turnout */}
      <section className="card space-y-4">
        <h2 className="heading text-xl">Turnout</h2>
        <p className="text-silver">Enter how many students can vote to see turnout %.</p>
        <form action={setExpected} className="flex gap-2">
          <label htmlFor="expected" className="sr-only">Number of students</label>
          <input id="expected" name="expected" type="number" inputMode="numeric" min={0} defaultValue={total}
            className="input w-28 flex-none text-center" />
          <button className="btn">Save</button>
        </form>
      </section>
      {/* Reset */}
      <section className="card space-y-4 border-rose-400/40">
        <h2 className="heading text-xl text-rose-200">Reset all votes</h2>
        <p className="text-sm text-silver">
          Deletes every vote and lets every email and every phone vote again. Use it after testing, before the real vote. This can&apos;t be undone.
        </p>
        <form action={resetVotes} className="space-y-3">
          <label htmlFor="confirm" className="block text-sm">Type <strong>RESET</strong> to confirm</label>
          <input id="confirm" name="confirm" autoComplete="off" autoCapitalize="characters" className="input" placeholder="RESET" />
          <button className="btn-ghost w-full border-rose-400/60 text-rose-200">Delete all votes</button>
        </form>
      </section>
    </main>
  );
}
