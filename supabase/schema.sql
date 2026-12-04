-- Under the Stars / Sous les étoiles — voting schema (one vote per email)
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
alter table public.votes       enable row level security;
alter table public.settings    enable row level security;

revoke all on public.candidates, public.voters, public.votes, public.settings from anon, authenticated;
grant all on public.candidates, public.voters, public.votes, public.settings to service_role;

-- ───────────── Has this email voted? ─────────────
create or replace function public.check_voter(p_email_hash text)
returns text language plpgsql stable security invoker set search_path = public as $$
begin
  if not coalesce((select voting_open from settings where id = 1), false) then return 'closed'; end if;
  if exists (select 1 from voters where email_hash = p_email_hash) then return 'voted'; end if;
  return 'ok';
end; $$;

-- ───────────── Cast the vote (atomic, one per email) ─────────────
create or replace function public.cast_vote(p_email_hash text, p_guy uuid, p_girl uuid)
returns text language plpgsql security invoker set search_path = public as $$
begin
  if not coalesce((select voting_open from settings where id = 1), false) then return 'closed'; end if;
  if not exists (select 1 from candidates where id = p_guy and category = 'guy')
     or not exists (select 1 from candidates where id = p_girl and category = 'girl') then
    return 'bad_candidate';
  end if;
  -- Primary key on voters makes a second vote impossible, even if two arrive at the same moment.
  insert into voters (email_hash) values (p_email_hash) on conflict do nothing;
  if not found then return 'voted'; end if;
  insert into votes (guy_id, girl_id) values (p_guy, p_girl);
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

revoke all on function public.check_voter(text), public.cast_vote(text, uuid, uuid), public.vote_counts()
  from public, anon, authenticated;
grant execute on function public.check_voter(text), public.cast_vote(text, uuid, uuid), public.vote_counts()
  to service_role;
