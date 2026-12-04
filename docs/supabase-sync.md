# Supabase Profile & Progress Sync Setup

EAM Academy syncs both the learner profile catalog (`public.eam_workspace_profiles` for automatic silent sync, plus `public.account_profiles` for authenticated accounts) and per-learner progress (`public.eam_workspace_progress` / `public.learner_profiles`) using Supabase PostgREST with zero external JavaScript SDKs and no visible sync buttons in the UI.

## 1. Apply the Postgres Migrations & Access Policies

Run [supabase/migrations/001_profile_sync.sql](../supabase/migrations/001_profile_sync.sql) and [supabase/migrations/002_workspace_sync.sql](../supabase/migrations/002_workspace_sync.sql) against your Supabase project:

- **Supabase CLI:**
  ```bash
  supabase link --project-ref <YOUR_PROJECT_REF>
  supabase db push
  ```
- **Or Supabase Dashboard:** Open **SQL Editor**, paste both migration files, and run them.

What these create:
- `public.eam_workspace_profiles` & `public.eam_workspace_progress`: automatic silent workspace tables keyed by `(workspace_id, profile_id)` (`workspace_id = 'eam-academy'`) so learners sync across devices automatically without sign-in prompts.
- `public.account_profiles` & `public.learner_profiles`: owner-scoped tables (`auth.uid() = owner_id`) with `anon` revoked for authenticated sessions.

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

### Option B: Direct `<meta>` Tags in `index.html`
- [`index.html`](../index.html) configures `<meta name="supabase-url">` and `<meta name="supabase-anon-key">` for the deployed EAM Academy Supabase project, which [`scripts/build.py`](../scripts/build.py) preserves in `dist/` unless overridden by Option A repository variables.

## 4. First-Connection Migration & Multi-Device Behavior

- **First device connecting to a new account:** Migrates existing local default profiles (`sainath`, `bhavana`, `bhargavi` unless locally deleted), custom profiles (`eam3:customProfiles`), legacy unscoped progress, and all per-profile `eam3:p:<id>:*` keys to the authenticated account. Retries safely if interrupted mid-migration.
- **Connecting another device to the same account:** Pulls `account_profiles` before pushing defaults, keeps deleted profiles tombstoned so stale offline devices never resurrect deleted learners, merges profiles strictly by `profile_id` (two profiles with identical display names are kept distinct), and merges independent progress updates while preserving both versions in conflict resolution when the same note or draft diverges offline.
