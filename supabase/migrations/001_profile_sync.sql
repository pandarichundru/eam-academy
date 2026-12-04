-- EAM Academy owner-scoped profile registry and progress sync.
-- Apply with `supabase db push` or run directly in the Supabase SQL Editor.

create table if not exists public.account_profiles (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  profile_id text not null check (char_length(btrim(profile_id)) between 1 and 80),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  initials text not null check (char_length(btrim(initials)) between 1 and 8),
  role text not null default 'EAM Learner',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (owner_id, profile_id)
);

create index if not exists account_profiles_owner_updated_idx
  on public.account_profiles (owner_id, updated_at desc);

create table if not exists public.learner_profiles (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  profile_id text not null,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (owner_id, profile_id),
  foreign key (owner_id, profile_id)
    references public.account_profiles (owner_id, profile_id)
    on delete cascade
);

create index if not exists learner_profiles_owner_updated_idx
  on public.learner_profiles (owner_id, updated_at desc);

alter table public.account_profiles enable row level security;
alter table public.learner_profiles enable row level security;

-- Block anonymous / unauthenticated access; allow only owner-scoped authenticated access.
revoke all on public.account_profiles from public, anon;
revoke all on public.learner_profiles from public, anon;

grant select, insert, update on public.account_profiles to authenticated;
grant select, insert, update on public.learner_profiles to authenticated;

drop policy if exists account_profiles_owner_select on public.account_profiles;
create policy account_profiles_owner_select
  on public.account_profiles
  for select
  to authenticated
  using (auth.uid() = owner_id);

drop policy if exists account_profiles_owner_insert on public.account_profiles;
create policy account_profiles_owner_insert
  on public.account_profiles
  for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists account_profiles_owner_update on public.account_profiles;
create policy account_profiles_owner_update
  on public.account_profiles
  for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists learner_profiles_owner_select on public.learner_profiles;
create policy learner_profiles_owner_select
  on public.learner_profiles
  for select
  to authenticated
  using (auth.uid() = owner_id);

drop policy if exists learner_profiles_owner_insert on public.learner_profiles;
create policy learner_profiles_owner_insert
  on public.learner_profiles
  for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists learner_profiles_owner_update on public.learner_profiles;
create policy learner_profiles_owner_update
  on public.learner_profiles
  for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
