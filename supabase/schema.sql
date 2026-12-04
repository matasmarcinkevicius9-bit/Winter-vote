-- Under the Stars / Sous les étoiles — voting schema (school email login)
-- Paste this whole file into Supabase → SQL Editor → New query → Run.

-- ───────────── Tables ─────────────
create table if not exists public.candidates (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 80),
  class      text not null default '' check (char_length(class) <= 40),
  category   text not null check (category in ('guy', 'girl')),
  created_at timestamptz not null default now()
);

-- Who has voted. Only a keyed hash of the email is stored — never the email or a name.
create table if not exists public.voters (
  email_hash text primary key check (char_length(email_hash) = 64),
  voted_at   timestamptz not null default now()
);

-- Short-lived 6-digit login codes (stored hashed).
create table if not exists public.login_codes (
  email_hash text primary key check (char_length(email_hash) = 64),
  code_hash  text not null,
  expires_at timestamptz not null,
  sent_at    timestamptz not null default now(),
  attempts   int not null default 0
);

-- Votes are NOT linked to voters, so ballots stay anonymous.
create table if not exists public.votes (
  id         bigint generated always as identity primary key,
  guy_id     uuid not null references public.candidates(id) on delete restrict,
  girl_id    uuid not null references public.candidates(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id              int primary key default 1 check (id = 1),
  voting_open     boolean not null default false,
  expected_voters int not null default 0 check (expected_voters >= 0),
  winner_guy_id   uuid references public.candidates(id) on delete set null,
  winner_girl_id  uuid references public.candidates(id) on delete set null
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ───────────── Row Level Security ─────────────
-- RLS on, NO policies, no grants for anon/authenticated: only the server (secret key) can access.
alter table public.candidates  enable row level security;
alter table public.voters      enable row level security;
alter table public.login_codes enable row level security;
alter table public.votes       enable row level security;
alter table public.settings    enable row level security;

revoke all on public.candidates, public.voters, public.login_codes, public.votes, public.settings from anon, authenticated;
grant all on public.candidates, public.voters, public.login_codes, public.votes, public.settings to service_role;

-- ───────────── Step 1: store a new login code ─────────────
create or replace function public.request_login(p_email_hash text, p_code_hash text)
returns text language plpgsql security invoker set search_path = public as $$
declare v_sent timestamptz;
begin
  if not coalesce((select voting_open from settings where id = 1), false) then return 'closed'; end if;
  if exists (select 1 from voters where email_hash = p_email_hash) then return 'voted'; end if;
  select sent_at into v_sent from login_codes where email_hash = p_email_hash for update;
  if v_sent is not null and v_sent > now() - interval '60 seconds' then return 'wait'; end if;
  insert into login_codes (email_hash, code_hash, expires_at, sent_at, attempts)
  values (p_email_hash, p_code_hash, now() + interval '10 minutes', now(), 0)
  on conflict (email_hash) do update
    set code_hash = excluded.code_hash, expires_at = excluded.expires_at, sent_at = now(), attempts = 0;
  return 'ok';
end; $$;

-- Shared check of a login code. Wrong guesses are counted; 5 wrong = locked until a new code.
create or replace function public._verify_code(p_email_hash text, p_code_hash text)
returns text language plpgsql security invoker set search_path = public as $$
declare r login_codes%rowtype;
begin
  select * into r from login_codes where email_hash = p_email_hash for update;
  if not found then return 'expired'; end if;
  if r.attempts >= 5 then return 'locked'; end if;
  if r.expires_at < now() then return 'expired'; end if;
  if r.code_hash <> p_code_hash then
    update login_codes set attempts = attempts + 1 where email_hash = p_email_hash;
    return 'wrong';
  end if;
  return 'ok';
end; $$;

-- ───────────── Step 2: check the code before showing the ballot ─────────────
create or replace function public.check_login(p_email_hash text, p_code_hash text)
returns text language plpgsql security invoker set search_path = public as $$
begin
  if not coalesce((select voting_open from settings where id = 1), false) then return 'closed'; end if;
  if exists (select 1 from voters where email_hash = p_email_hash) then return 'voted'; end if;
  return _verify_code(p_email_hash, p_code_hash);
end; $$;

-- ───────────── Step 3: cast the vote (atomic, one per email) ─────────────
create or replace function public.cast_vote(p_email_hash text, p_code_hash text, p_guy uuid, p_girl uuid)
returns text language plpgsql security invoker set search_path = public as $$
declare v text;
begin
  if not coalesce((select voting_open from settings where id = 1), false) then return 'closed'; end if;
  v := _verify_code(p_email_hash, p_code_hash);
  if v <> 'ok' then
    if exists (select 1 from voters where email_hash = p_email_hash) then return 'voted'; end if;
    return v;
  end if;
  if not exists (select 1 from candidates where id = p_guy and category = 'guy')
     or not exists (select 1 from candidates where id = p_girl and category = 'girl') then
    return 'bad_candidate';
  end if;
  -- The primary key on voters makes a second vote impossible, even under race conditions.
  insert into voters (email_hash) values (p_email_hash) on conflict do nothing;
  if not found then return 'voted'; end if;
  insert into votes (guy_id, girl_id) values (p_guy, p_girl);
  delete from login_codes where email_hash = p_email_hash;
  return 'ok';
end; $$;

-- ───────────── Results (admin only) ─────────────
create or replace function public.vote_counts()
returns table (candidate_id uuid, votes bigint)
language sql stable security invoker set search_path = public as $$
  select guy_id, count(*) from votes group by guy_id
  union all
  select girl_id, count(*) from votes group by girl_id;
$$;

revoke all on function public.request_login(text, text), public._verify_code(text, text),
  public.check_login(text, text), public.cast_vote(text, text, uuid, uuid), public.vote_counts()
  from public, anon, authenticated;
grant execute on function public.request_login(text, text), public._verify_code(text, text),
  public.check_login(text, text), public.cast_vote(text, text, uuid, uuid), public.vote_counts()
  to service_role;
