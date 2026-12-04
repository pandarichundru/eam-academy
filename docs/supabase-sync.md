# Supabase Profile & Progress Sync Setup

EAM Academy syncs both the learner profile catalog (`public.account_profiles`) and per-learner progress (`public.learner_profiles`) using Supabase Auth + PostgREST with zero external JavaScript SDKs. All rows are owner-scoped via Postgres Row Level Security (`auth.uid() = owner_id`).

## 1. Apply the Postgres Migration & Access Policies

Run [supabase/migrations/001_profile_sync.sql](../supabase/migrations/001_profile_sync.sql) against your Supabase project:

- **Supabase CLI:**
  ```bash
  supabase link --project-ref <YOUR_PROJECT_REF>
  supabase db push
  ```
- **Or Supabase Dashboard:** Open **SQL Editor**, paste `supabase/migrations/001_profile_sync.sql`, and run it.

What this creates:
- `public.account_profiles`: per-account profile list (`owner_id`, `profile_id`, `display_name`, `initials`, `role`, `is_default`, `created_at`, `updated_at`, `deleted_at` tombstone).
- `public.learner_profiles`: per-profile JSON progress snapshot (`owner_id`, `profile_id`, `state`, `updated_at`, `deleted_at`), foreign-keyed to `account_profiles (owner_id, profile_id)`.
- Row Level Security enabled on both tables with `anon` revoked and `authenticated` policies requiring `auth.uid() = owner_id`.

## 2. Configure Supabase Auth

1. In Supabase Dashboard → **Authentication → Providers → Email**, enable **Email**.
   - If you want immediate sign-in after account creation during testing without waiting on email links, toggle **Confirm email** off in development/staging; keep email confirmation on for production if desired.
2. In **Authentication → URL Configuration**, add your site URL (for example `https://<user>.github.io/eam-academy/` and `http://localhost:8000/`) to **Site URL** / **Redirect URLs**.

## 3. Configure the Static Site Deployment

You can wire the public Supabase URL and publishable/anon key in either of two ways (no secret service-role keys are ever exposed):

### Option A: GitHub Actions Repository Variables (Recommended for GitHub Pages)
In your GitHub repository → **Settings → Secrets and variables → Actions → Variables**, add:
- `SUPABASE_URL`: `https://<YOUR_PROJECT_REF>.supabase.co`
- `SUPABASE_ANON_KEY`: your Supabase **publishable** (`sb_publishable_...`) or legacy `anon` key

[`.github/workflows/pages.yml`](../.github/workflows/pages.yml) passes these to [`scripts/build.py`](../scripts/build.py), which stamps `<meta name="supabase-url">` and `<meta name="supabase-anon-key">` into `dist/` during deployment.

### Option B: Direct `<meta>` Tags in `index.html` or Browser Setup
- Set `<meta name="supabase-url" content="...">` and `<meta name="supabase-anon-key" content="...">` directly in [`index.html`](../index.html), rebuild (`python3 scripts/build.py`), and deploy; **or**
- Open **Connect to sync** in the app and enter the Supabase Project URL and Publishable key locally (stored in `localStorage` for that browser).

## 4. First-Connection Migration & Multi-Device Behavior

- **First device connecting to a new account:** Migrates existing local default profiles (`sainath`, `bhavana`, `bhargavi` unless locally deleted), custom profiles (`eam3:customProfiles`), legacy unscoped progress, and all per-profile `eam3:p:<id>:*` keys to the authenticated account. Retries safely if interrupted mid-migration.
- **Connecting another device to the same account:** Pulls `account_profiles` before pushing defaults, keeps deleted profiles tombstoned so stale offline devices never resurrect deleted learners, merges profiles strictly by `profile_id` (two profiles with identical display names are kept distinct), and merges independent progress updates while preserving both versions in conflict resolution when the same note or draft diverges offline.
