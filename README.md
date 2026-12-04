# Under the Stars / Sous les étoiles — Winter Dance Vote

Next.js (App Router) + Tailwind + Supabase. Students vote with a one-time invite code; admin at `/admin`.

## Setup
1. Supabase → SQL Editor → New query → paste `supabase/schema.sql` → Run.
2. Vercel → import this repo → add the env vars from `.env.example` → Deploy.
3. Open `/admin`, log in, add candidates, generate codes, open voting.

## Environment variables (all server-only)
| Name | Where to find it |
|---|---|
| `SUPABASE_URL` | Supabase → Project Settings → Data API (Project URL) |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → Secret key (or legacy `service_role`) |
| `ADMIN_PASSWORD` | Make one up (12+ characters) |

## Security model
- RLS enabled on every table with no public policies; the anon/authenticated roles have no grants.
- Only the server (secret key, `server-only` module) talks to the database.
- `cast_vote()` locks the code row and marks it used in the same transaction as inserting the vote; a trigger prevents un-using a code.
- Votes are not linked to codes, so ballots are anonymous.
- `/admin` and every admin action/route verify an HMAC session cookie derived from `ADMIN_PASSWORD`.
