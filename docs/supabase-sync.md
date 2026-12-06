# Supabase Profile & Progress Sync Setup

EAM Academy saves notes, drafts, and progress on the current device. The profile menu shows **Saved on this device** when there is no usable account session. The app does not send progress to Supabase in that state. A learner profile PIN is a device-level lock, not a Supabase sign-in.

When a valid Supabase account session is available, the app syncs with the account's owner-scoped tables using PostgREST. This release does not add sign-in controls to the Academy.

## 1. Apply the Postgres Migrations & Access Policies

For a new database, apply **all** [migration files](../supabase/migrations/) in order, before connecting the app. For a database that already has migrations `001` and `002`, apply the newer anonymous-access migration only; do not rerun `002` on its own. It creates the original legacy grants.

- **Configured Supabase CLI:** Use your normal tracked `supabase db push` workflow. If earlier migrations were applied manually, reconcile the migration history first so the CLI does not replay them.
- **Supabase Dashboard:** In **SQL Editor**, run the unapplied migration files in order. Do not open or export learner rows to check the access change.

What the migrations preserve:

- `public.account_profiles` and `public.learner_profiles`: signed-in sync uses the authenticated account ID and is subject to owner-only row policies (`auth.uid() = owner_id`).
- `public.eam_workspace_profiles` and `public.eam_workspace_progress`: legacy tables are retained, with their records and signed-in permissions unchanged. Anonymous database privileges are revoked, and current clients no longer use these tables to sync.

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

- **Without a usable account session:** Local notes, drafts, and progress stay on the device, including after reload or a site cache update. Signing out does not clear them. Use a separate browser profile for each test account to avoid carrying device-local data into the wrong account.

- **First device connecting to a new account:** Migrates existing local default profiles that were not locally deleted, custom profiles (`eam3:customProfiles`), legacy unscoped progress, and all per-profile `eam3:p:<id>:*` keys to the authenticated account. Retries safely if interrupted mid-migration.
- **Connecting another device to the same account:** Pulls `account_profiles` before pushing defaults, keeps deleted profiles tombstoned so stale offline devices never resurrect deleted learners, merges profiles strictly by `profile_id` (two profiles with identical display names are kept distinct), and merges independent progress updates while preserving both versions in conflict resolution when the same note or draft diverges offline.
