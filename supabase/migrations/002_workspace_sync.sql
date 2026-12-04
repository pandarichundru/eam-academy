-- Automatic workspace profile registry and progress sync for deployments
-- without sign-in buttons. Owner-scoped account_profiles and learner_profiles
-- remain strictly authenticated-only.

create table if not exists public.eam_workspace_profiles (
  workspace_id text not null default 'eam-academy' check (workspace_id = 'eam-academy'),
  profile_id text not null check (char_length(btrim(profile_id)) between 1 and 80),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  initials text not null check (char_length(btrim(initials)) between 1 and 8),
  role text not null default 'EAM Learner',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (workspace_id, profile_id)
);

create index if not exists eam_workspace_profiles_ws_updated_idx
  on public.eam_workspace_profiles (workspace_id, updated_at desc);

create table if not exists public.eam_workspace_progress (
  workspace_id text not null default 'eam-academy' check (workspace_id = 'eam-academy'),
  profile_id text not null,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (workspace_id, profile_id),
  foreign key (workspace_id, profile_id)
    references public.eam_workspace_profiles (workspace_id, profile_id)
    on delete cascade
);

create index if not exists eam_workspace_progress_ws_updated_idx
  on public.eam_workspace_progress (workspace_id, updated_at desc);

alter table public.eam_workspace_profiles enable row level security;
alter table public.eam_workspace_progress enable row level security;

revoke all on public.eam_workspace_profiles from public;
revoke all on public.eam_workspace_progress from public;

grant select, insert, update on public.eam_workspace_profiles to anon, authenticated;
grant select, insert, update on public.eam_workspace_progress to anon, authenticated;

drop policy if exists eam_workspace_profiles_select on public.eam_workspace_profiles;
create policy eam_workspace_profiles_select
  on public.eam_workspace_profiles
  for select
  to anon, authenticated
  using (workspace_id = 'eam-academy');

drop policy if exists eam_workspace_profiles_insert on public.eam_workspace_profiles;
create policy eam_workspace_profiles_insert
  on public.eam_workspace_profiles
  for insert
  to anon, authenticated
  with check (workspace_id = 'eam-academy');

drop policy if exists eam_workspace_profiles_update on public.eam_workspace_profiles;
create policy eam_workspace_profiles_update
  on public.eam_workspace_profiles
  for update
  to anon, authenticated
  using (workspace_id = 'eam-academy')
  with check (workspace_id = 'eam-academy');

drop policy if exists eam_workspace_progress_select on public.eam_workspace_progress;
create policy eam_workspace_progress_select
  on public.eam_workspace_progress
  for select
  to anon, authenticated
  using (workspace_id = 'eam-academy');

drop policy if exists eam_workspace_progress_insert on public.eam_workspace_progress;
create policy eam_workspace_progress_insert
  on public.eam_workspace_progress
  for insert
  to anon, authenticated
  with check (workspace_id = 'eam-academy');

drop policy if exists eam_workspace_progress_update on public.eam_workspace_progress;
create policy eam_workspace_progress_update
  on public.eam_workspace_progress
  for update
  to anon, authenticated
  using (workspace_id = 'eam-academy')
  with check (workspace_id = 'eam-academy');
