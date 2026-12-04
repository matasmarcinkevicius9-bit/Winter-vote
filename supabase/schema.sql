-- Under the Stars / Sous les étoiles — voting schema
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run once on a fresh project.

-- ───────────── Tables ─────────────
create table if not exists public.candidates (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 80),
  class      text not null default '' check (char_length(class) <= 40),
  category   text not null check (category in ('guy', 'girl')),
  created_at timestamptz not null default now()
);

-- One row per invite code. No names, no emails.
create table if not exists public.codes (
  code       text primary key check (code ~ '^[A-Z0-9]{6,12}$'),
  used       boolean not null default false,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);

-- Votes are deliberately NOT linked to a code, so ballots stay anonymous.
create table if not exists public.votes (
  id         bigint generated always as identity primary key,
  guy_id     uuid not null references public.candidates(id) on delete restrict,
  girl_id    uuid not null references public.candidates(id) on delete restrict,
  created_at timestamptz not null default now()
);

-- Single-row settings table.
create table if not exists public.settings (
  id             int primary key default 1 check (id = 1),
  voting_open    boolean not null default false,
  winner_guy_id  uuid references public.candidates(id) on delete set null,
  winner_girl_id uuid references public.candidates(id) on delete set null
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- ───────────── Row Level Security ─────────────
-- RLS on, and NO policies: the public (anon) and logged-in (authenticated)
-- roles can read/write nothing. Only the server, using the secret key, can.
alter table public.candidates enable row level security;
alter table public.codes      enable row level security;
alter table public.votes      enable row level security;
alter table public.settings   enable row level security;

revoke all on public.candidates, public.codes, public.votes, public.settings from anon, authenticated;
grant all on public.candidates, public.codes, public.votes, public.settings to service_role;

-- ───────────── Casting a vote (atomic) ─────────────
-- All checks happen inside one transaction with the code row locked,
-- so two simultaneous submissions with the same code cannot both succeed.
create or replace function public.cast_vote(p_code text, p_guy uuid, p_girl uuid)
returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_open boolean;
  v_used boolean;
begin
  select voting_open into v_open from settings where id = 1;
  if not coalesce(v_open, false) then
    return 'closed';
  end if;

  select used into v_used from codes where code = upper(p_code) for update;
  if not found then
    return 'invalid';
  end if;
  if v_used then
    return 'used';
  end if;

  if not exists (select 1 from candidates where id = p_guy and category = 'guy')
     or not exists (select 1 from candidates where id = p_girl and category = 'girl') then
    return 'bad_candidate';
  end if;

  update codes set used = true, used_at = now()
   where code = upper(p_code) and used = false;
  if not found then
    return 'used';
  end if;

  insert into votes (guy_id, girl_id) values (p_guy, p_girl);
  return 'ok';
end;
$$;

-- Database-level safety net: a code can only ever go from unused → used, never back.
create or replace function public.codes_no_reuse()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.used and not new.used then
    raise exception 'A used code cannot be reset';
  end if;
  return new;
end;
$$;

drop trigger if exists codes_no_reuse on public.codes;
create trigger codes_no_reuse before update on public.codes
for each row execute function public.codes_no_reuse();

revoke all on function public.cast_vote(text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.cast_vote(text, uuid, uuid) to service_role;

-- ───────────── Results (admin only) ─────────────
create or replace function public.vote_counts()
returns table (candidate_id uuid, votes bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select guy_id, count(*) from votes group by guy_id
  union all
  select girl_id, count(*) from votes group by girl_id;
$$;

revoke all on function public.vote_counts() from public, anon, authenticated;
grant execute on function public.vote_counts() to service_role;
