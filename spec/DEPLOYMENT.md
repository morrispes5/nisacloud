> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# Deployment and operations
## Provisioning (manual owner approval)
1. Create private GitHub repository, install verified Node LTS and pnpm. Scaffold and commit lockfile. Use separate local/test vs production envs. Confirm Vercel Hobby eligibility and Node version support before deployment.
2. Supabase Free: create project, record URL and publishable key, server secret, apply reviewed SQL migrations using Supabase CLI; disable public signup and anonymous auth; provision admin/demo manually or seed script with credentials from local env. Verify RLS and backups/export procedures. No real data. Free project can pause after low activity; check dashboard before presentation.
3. Cloudflare R2: stop at checkout if activation requires any payment method, including a method already on file. Review the [Phase 0 storage alternatives](PHASE_0_REVIEW.md#storage-alternatives) if checkout is blocked. If activation is eligible, use R2 Standard in a dedicated account with owner approval. Create the Admin Read & Write account API token for dynamic bucket operations and store secrets securely. Set exact CORS origins for localhost and production on each managed bucket. Isolate preview storage unless the owner approves production access. Keep buckets private and verify lifecycle cleanup for incomplete multipart uploads. With owner approval, seed the five real buckets and 15 valid sample documents through the app services. Confirm ownership before adopting any existing bucket name.
4. Upstash Redis Free: create database; keep free plan, copy REST URL/token. Configure environment namespace. No paid upgrade. Monitor monthly commands.
5. Vercel Hobby: connect personal eligible GitHub repo, Next.js preset, configure production env and Node LTS, free vercel.app URL. Preview uses isolated test resources or disabled write functionality. GitHub Actions runs tests on PR, protect main where available; merge only after checks, Vercel Git integration auto deploys main. Do not add duplicate deploy action. Set final origin and CORS after URL known, redeploy if needed. No real credentials in README.
6. Smoke: check public URL from other device/incognito, login demo, preview/download, admin create/temp delete/upload/search, R2 console and DB evidence, no private keys in frontend bundles, no public bucket URL. Record actual deployment URL and commit hash in report. Share demo credentials privately.

## Budget and operational controls (verified 2026-12-11)
R2 Standard includes 10 GB-month, 1M Class A, 10M Class B monthly, free internet egress; excess usage billed, subscription required. Supabase Free 500 MB DB, 50k MAU, inactivity pause. Upstash Free 250 MB, 500k commands, 10 GB bandwidth. Vercel Hobby limited usage; 4.5 MB standard function payload, avoid binary proxy. GitHub free allowances subject to account/repository limits. No guaranteed Rp0. 1 GiB app quota inclusive staging, reservations and cleanup; 20 buckets max; signed expiry/rate limits; monitor all dashboards weekly and before UAS. Stop writes on quota/limiter failure, do not auto-upgrade. Verify current terms in REFERENCES before provisioning.

## Recovery
Use manual reconciliation dry-run, then approved bounded repair; no unknown-object deletion. Retry pending DB/provider operations; verify provider status before retry. Export DB metadata and synthetic fixtures before destructive changes, preserve audit. Rotate credentials and redeploy on leak. Supabase resume if paused. R2 signed URL invalidation is limited by expiry; do not claim immediate revoke. Roll back Vercel to previous known deployment only if compatible with DB migration. Record incident and tests. No deployed project exists yet.

## Phase 6 runbook (B2 under ADR-10 and ADR-11)

This supersedes the R2 and generic steps above for the actual deployment. Every step that creates an account, project or key, writes to the hosted database, changes B2 or deploys needs owner approval first. Stop at any payment prompt, card request or paid plan.

### What the owner provides

| Item | Why | Notes |
|---|---|---|
| Vercel Hobby account linked to the GitHub account that owns `morrispes5/nisacloud` | Public HTTPS URL (UAS task 5) | Import the repo with the Next.js preset. Git integration deploys `main`. No deploy action in GitHub Actions. |
| New empty Supabase Free project | Hosted database and auth | Pick a region near the users (for example Singapore) and set the Vercel function region to match. |
| Upstash Redis Free database | Rate limiter | Required: on Vercel the limiter fails closed, so login and writes return 503 without it. |
| Existing dedicated B2 account and its application key | Storage | Same key as the local `.env` on the original workstation. Needs listBuckets, writeBuckets, listFiles, readFiles, writeFiles, deleteFiles. Never create a new key with broader scope. |
| Original workstation files `.env.b2-bindings.json` and `.env.uat-import.sql` | Bind the five existing buckets and their 15 files | Stay private. Never recreate the buckets. |
| Admin and demo credentials | Demo login | Chosen by the owner, at least 12 characters, delivered to the lecturer privately. |

### Environment variables (Vercel, Production scope)

Check a filled copy offline with `node --env-file=<private file> scripts/deploy-check.mjs` (`pnpm deploy:check` reads the shell environment). It prints names and switches only.

| Variable | Source | Secret |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | The production URL, for example `https://<project>.vercel.app`, bare origin | No |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project settings, API URL | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase API keys, publishable | No |
| `SUPABASE_SECRET_KEY` | Supabase API keys, secret | Yes |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Upstash database, REST API | Token yes |
| `B2_ACCOUNT_ID`, `B2_APPLICATION_KEY_ID`, `B2_APPLICATION_KEY` | Existing B2 key | Key yes |
| `B2_REGION` | `eu-central-003` for the approved account | No |
| `B2_ENABLE_UPLOAD`, `B2_ENABLE_READ`, `B2_ENABLE_MANAGEMENT`, `B2_ENABLE_DELETE` | `true` only for features the owner approves for the live demo | No |

Do not set `SEED_*` variables, `NISA_UAS_LIVE` or any R2 variable in Vercel. Preview deployments get no storage credentials and all `B2_ENABLE_*` flags off. `VERCEL_ENV` and `VERCEL_GIT_COMMIT_SHA` are provided by Vercel.

### Order

1. **Supabase.** Create the project. Turn off "Allow new users to sign up" and anonymous sign-ins, and set the Site URL to the production URL. Apply the migrations in `supabase/migrations` with `supabase link` and `supabase db push`. Check that all eight are applied.
2. **Accounts.** From a private shell, seed admin and demo against the hosted project with `SEED_REMOTE_HOST=<project>.supabase.co pnpm seed:demo` and the hosted URL and secret key in the environment. The script refuses a hosted host without that exact opt-in.
3. **Import.** On the original workstation, review `.env.uat-import.sql`, then run it once against the hosted database (SQL editor or `psql`). It needs exactly one active admin and refuses a second run. Verify 5 buckets, 16 folders and 15 files.
4. **Upstash.** Create the free database and copy the REST URL and token.
5. **Vercel.** Import the repository, keep the Next.js preset, set Node.js 24.x (already pinned in `package.json` engines; stop and record if Vercel no longer offers it) and the function region. Add the Production variables above. Deploy `main`.
6. **Origin.** If the final URL differs from the value used, update `NEXT_PUBLIC_APP_URL` and redeploy. Run `scripts/deploy-check.mjs` on a pulled copy of the variables.
7. **B2 CORS.** On the workstation with the bindings file, run `node --env-file=<private env> scripts/b2-cors.mjs` (dry run, shows current and planned origin per bucket), then with owner approval apply with `B2_CORS_CONFIRM=<origin> … --apply`. Browser uploads go straight to B2, so they fail until this is done. Local development then needs the origin set back or a separate bucket set.
8. **Smoke.** `GET /api/v1/health` returns `{"status":"ok","environment":"production","commit":"<sha>"}`. Then run the UAS task 5 checklist below and record results in [TEST_EVIDENCE](TEST_EVIDENCE.md).

### UAS task 5 checklist (30%, T19)

| Check | Evidence to capture |
|---|---|
| Vercel shows the production deployment Ready for the latest `main` commit | Vercel deployment page with commit hash; matches `/api/v1/health` |
| Public HTTPS landing opens on another device or network, signed out | Phone screenshot with the URL bar |
| Demo account signs in and browses the five buckets; a mutation is refused | Screens of the bucket list and the denial |
| Admin uploads one file; it persists after reload and appears in the B2 console | App and B2 console screenshots (redact account IDs) |
| Search returns the expected file on the deployed app | `nilai` and a missing term |
| Preview or download works from the deployed app | Opened PDF, downloaded DOCX |
| Temporary `bucket-demo-uas` created and deleted from the app; required bucket deletion refused | App screens and B2 console |
| No secrets in the client bundle and no public bucket URL | Browser devtools check, note in TASKS |

Record the URL, commit, date and results in TASKS and TEST_EVIDENCE. Do not mark T19 passed before these were executed.
