# Under the Stars / Sous les étoiles — Winter Dance Vote

Students enter a @gmail.com or @lifv.lt email (one vote per email, no verification), pick one guy and one girl, and submit once. Admin at `/admin`.

## Environment variables (all server-only, never NEXT_PUBLIC_)
| Name | Value |
|---|---|
| `SUPABASE_URL` | Supabase → Project Settings → Data API → Project URL |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → Secret key (or legacy service_role) |
| `ADMIN_PASSWORD` | your admin password (12+ characters) |

## Security
- RLS on every table, no public policies or grants; only the server uses the secret key.
- Only @gmail.com or @lifv.lt; Gmail dots and +aliases are normalised so variants count once.
- Emails are stored only as a keyed hash in `voters` (primary key = one vote per email); `votes` are not linked to voters.
- `/admin` and every admin action check an HMAC session cookie derived from `ADMIN_PASSWORD`.
