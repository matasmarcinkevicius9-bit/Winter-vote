# Under the Stars / Sous les étoiles — Winter Dance Vote

Students sign in with their @lifv.lt school email (a 6-digit code is emailed to them), pick one guy and one girl, and submit once. Admin at `/admin`.

## Environment variables (all server-only, never NEXT_PUBLIC_)
| Name | Value |
|---|---|
| `SUPABASE_URL` | Supabase → Project Settings → Data API → Project URL |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → Secret key (or legacy service_role) |
| `ADMIN_PASSWORD` | your admin password (12+ characters) |
| `SMTP_USER` | Gmail address that sends the codes |
| `SMTP_PASS` | Gmail app password (myaccount.google.com/apppasswords) |
| `SMTP_HOST`, `SMTP_PORT` | optional, default smtp.gmail.com / 465 |

## Security
- RLS on every table, no public policies or grants; only the server uses the secret key.
- Only `name@lifv.lt` addresses (no "+" aliases). Codes: 6 digits, hashed, 10-minute expiry, 5 wrong tries max, 60 s resend limit.
- Emails are stored only as a keyed hash in `voters` (primary key = one vote per email); `votes` are not linked to voters.
- `/admin` and every admin action check an HMAC session cookie derived from `ADMIN_PASSWORD`.
