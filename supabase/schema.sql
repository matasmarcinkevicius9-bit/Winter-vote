-- Under the Stars / Sous les étoiles — voting schema (type-in names, one vote per email)
-- Paste this whole file into Supabase → SQL Editor → New query → Run.

-- Who has voted: only a keyed hash of the email, never the email itself.
create table if not exists public.voters (
  email_hash text primary key check (char_length(email_hash) = 64),
  voted_at   timestamptz not null default now()
);

-- Votes are NOT linked to voters, so ballots stay anonymous.
create table if not exists public.votes (
  id         bigint generated always as identity primary key,
  guy_name   text not null check (char_length(guy_name) between 2 and 60),
  girl_name  text not null check (char_length(girl_name) between 2 and 60),
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  id              int primary key default 1 check (id = 1),
  voting_open     boolean not null default false,
  expected_voters int not null default 0 check (expected_voters >= 0),
  winner_guy      text,
  winner_girl     text
);
insert into public.settings (id) values (1) on conflict (id) do nothing;

-- Row Level Security: on, NO policies, no grants for anon/authenticated.
-- Only the server (secret key) can read or write.
alter table public.voters   enable row level security;
alter table public.votes    enable row level security;
alter table public.settings enable row level security;
revoke all on public.voters, public.votes, public.settings from anon, authenticated;
grant all on public.voters, public.votes, public.settings to service_role;

-- Has this email already voted?
create or replace function public.check_voter(p_email_hash text)
returns text language plpgsql stable security invoker set search_path = public as $$
begin
  if not coalesce((select voting_open from settings where id = 1), false) then return 'closed'; end if;
  if exists (select 1 from voters where email_hash = p_email_hash) then return 'voted'; end if;
  return 'ok';
end; $$;

-- Cast a vote: atomic, one per email (primary key on voters).
create or replace function public.cast_vote(p_email_hash text, p_guy text, p_girl text)
returns text language plpgsql security invoker set search_path = public as $$
begin
  if not coalesce((select voting_open from settings where id = 1), false) then return 'closed'; end if;
  if char_length(btrim(coalesce(p_guy, ''))) < 2 or char_length(btrim(coalesce(p_girl, ''))) < 2 then
    return 'bad_name';
  end if;
  insert into voters (email_hash) values (p_email_hash) on conflict do nothing;
  if not found then return 'voted'; end if;
  insert into votes (guy_name, girl_name) values (btrim(p_guy), btrim(p_girl));
  return 'ok';
end; $$;

-- Results: names grouped ignoring capitals and extra spaces.
create or replace function public.vote_counts()
returns table (category text, name_key text, name text, votes bigint)
language sql stable security invoker set search_path = public as $$
  select 'guy', k, mode() within group (order by guy_name), count(*)
    from (select guy_name, lower(regexp_replace(btrim(guy_name), '\s+', ' ', 'g')) k from votes) g group by k
  union all
  select 'girl', k, mode() within group (order by girl_name), count(*)
    from (select girl_name, lower(regexp_replace(btrim(girl_name), '\s+', ' ', 'g')) k from votes) g group by k;
$$;

revoke all on function public.check_voter(text), public.cast_vote(text, text, text), public.vote_counts()
  from public, anon, authenticated;
grant execute on function public.check_voter(text), public.cast_vote(text, text, text), public.vote_counts()
  to service_role;
