# NisaCloud · UAS MVP handoff

**Deadline 13 December 2026, 15:00 WIB (Asia/Jakarta, 08:00 UTC).** Owner priority is a working exam demonstration. Check the clock before planning. The repository is public. The [public demo](https://nisacloud.vercel.app) runs on Vercel Hobby in Singapore.

## Paste into Codex or Claude Code

> Continue NisaCloud from the latest authorized checkout of morrispes5/nisacloud. Read HANDOFF.md, AGENTS.md and the linked specs, inspect git status and recent commits, then resume the first incomplete MVP gate. Preserve existing work. Prioritize the five UAS outcomes over visual polish. Evaluate B2 first at the storage gate. Cancel on any payment method. Never request secrets in chat. Use disposable tests. Report in Indonesian and maintain spec/TASKS.md and HANDOFF.md with actual evidence and the next action. Obtain approval for external changes as defined in AGENTS.md.

## Resume here

**Phase 6 deployment and MVP smoke passed.** The public URL is [NisaCloud](https://nisacloud.vercel.app). Vercel production commit `3246533` passed the hosted smoke and [GitHub checks](https://github.com/morrispes5/nisacloud/actions/runs/49132478189). The authenticated app has five protected buckets and 16 ready files, including the 15 UAS fixtures and one retained synthetic upload proof. See [the test evidence](spec/TEST_EVIDENCE.md#production-evidence-2026-12-13). Phase 7 is the report and source archive.

**Hosted services.** Supabase Free has all eight migrations, the Admin and Demo accounts, and the imported metadata. Upstash Redis Free and Vercel functions run in Singapore. Vercel's 14 runtime variables are scoped to Production. The owner can view the two account credentials on the original workstation in the ignored `.env.hosted`. Local evidence is in `.env.phase6-evidence`.

**GitHub Actions, 2026-12-13.** At e97c0be, GitHub confirmed eight repository secret names for B2, Supabase and Upstash. See the [inventory](SECRETS.md). CI still uses disposable services. Vercel manages production separately. Continue with the Phase 7 report and source archive without copying credentials into agent sessions.

**Switching accounts.** A clean clone can run the fixture tests. GitHub Actions secrets do not populate local or cloud agent sessions. The binding manifest and SQL import remain private on the original workstation. See [SECRETS.md](SECRETS.md). If bindings are absent, continue offline and arrange a private transfer before any database import. Never recreate the buckets to replace a missing manifest.

Phase 3 live checkpoint. The dedicated Backblaze B2 account has five verified private buckets. ADR-11 allows a common suffix on physical names only. The original workstation holds the private database bindings. Do not recreate them. **T03 completed under ADR-11. The owner declined skipping this gate. See the Phase 4 row below.** Check `git status --short --branch` and `git log -5 --oneline` first. A fresh clone should use the current main, not a hard reset to this hash. Never discard a local working tree. Only committed and pushed changes follow the next account. A different account needs its own write authorization.

| Phase | Verified state | Next action or proof |
|---|---|---|
| 0 | Requirements and brand reviewed. Payment policy recorded. | [Decision 23 and ADR-10](spec/DECISIONS.md) supersede the original R2 preference. |
| 1 | [d40c70e CI](https://github.com/morrispes5/nisacloud/actions/runs/49018044325) passed 3 unit, 6 integration and 4 browser tests, including real ephemeral Supabase Auth and RLS. | Keep registration disabled. The owner demonstrates Admin writes and Demo read-only access separately. |
| 2 | [673987b](https://github.com/morrispes5/nisacloud/commit/673987b) landing, login, overview, bucket browser, folder navigation and filtering. Local lint, format, typecheck, build, 3 unit, 5 integration and 5 browser tests passed. One real Supabase test skipped locally. | [Visual review](spec/PHASE_2_REVIEW.md) approved. [Phase 2 CI passed](https://github.com/morrispes5/nisacloud/actions/runs/49019430261). Check [CI on main](https://github.com/morrispes5/nisacloud/actions) for the latest run. |
| 3 | B2 EU Central. Five private bucket identities verified. Hosted Supabase contains 16 folders. B2 CORS points to the public app. | [T03 verified](spec/TASKS.md#t03-live-results), including successful removal of the sole approved temporary bucket. [Management code](src/server/storage) now includes folder operations, leased bucket operations and a disabled B2 candidate. [T04 and T10 passed](https://github.com/morrispes5/nisacloud/actions/runs/49020630967) at 6796dfb. [T03 live results](spec/TASKS.md#t03-live-results). |
| 4 | 15 verified documents across five private B2 buckets. Upload UI, REST and recovery are implemented. | [T05–T12 and T22 evidence](spec/TASKS.md#phase-4-upload-log). [CI passed at 196026e](https://github.com/morrispes5/nisacloud/actions/runs/49108401114). Private import validated offline. No residual test objects. |
| 5 | Server filename search merged (PR #1). Signed preview/download (5 min) and admin share (10 min) links merged (PR #2), behind `B2_ENABLE_READ`. File deletion with typed confirmation and reconciliation dry run merged (PR #3), behind `B2_ENABLE_DELETE`. | [Phase 5 log](spec/TASKS.md#phase-5-log), [test evidence](spec/TEST_EVIDENCE.md). P5-03 stats, audit, cache and rate limits merged (PR #5). Live checks listed below. |
| 6 | [Production](https://nisacloud.vercel.app) is Ready. Real Admin/Demo, search, download, upload, empty bucket lifecycle and protected-bucket denial passed. | [Production verification](spec/TASKS.md#production-verification--2026-12-13) and [report evidence](spec/TEST_EVIDENCE.md#production-evidence-2026-12-13). |
| 7 | Agent work done 2026-12-14: `pnpm package:source` (PR #6) and `pnpm secrets:scan` in CI (PR #7, main 58c2247). The Indonesian report draft is kept outside the public repo. No submission yet. | Owner follows [Before you submit](spec/SUBMISSION.md#before-you-submit): missing captures, cover identity, PDF, ZIP, Mentari upload, private Demo delivery. |

**Remaining scope.** File deletion and a Redis outage were exercised with automated tests. The approved production deletion was one empty demo bucket. The authentic browser captures are on the original workstation. A report author can supplement the independent network probe with a physical phone photo or screenshot if the instructor asks for one. Keep the known five B2 bindings private and preserve the production import.

## Exam checklist

| Weight | Demonstration | Evidence |
|---|---|---|
| 15% | Five real private buckets named exactly `bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, `bucket-arsip`. | App and provider listings. Separately demonstrate create/delete on empty `bucket-demo-uas` only with permission. |
| 20% | Persist nested and empty folders across reloads. | Show each tree using the [exact folder and file matrix](spec/UAS_REQUIREMENTS.md#seed-fixtures-all-fictional-generate-real-format-bytes-not-renamed-text). |
| 15% | At least three genuine files in suitable folders per bucket. Exercise PDF, DOCX, XLSX and JPG. Show a manual upload and persistence. | Upload progress, verified files, counts and download checks. No real student data. |
| 20% | Search actual filenames across folders, by bucket and workspace, case-insensitive literal substring with pagination. | Try `Nilai_Mahasiswa.pdf`, `nilai`, a missing term and literal wildcard characters. Show the path and empty result. |
| 30% | Public Vercel HTTPS landing and protected application. | Show deployment status, login on another device, Admin changes visible after reload and Demo mutation denial. GitHub visibility is unrelated to deployment. |

Before 15:00 WIB reserve time for the [formal Indonesian report](spec/REPORT_GUIDE.md), architecture flow, genuine redacted screenshots, test results, working URL and clean source ZIP with configuration template, migrations and lockfile. Inspect the archive. Exclude actual env files, tokens, signed URLs, credentials, dependency folders, caches and private coursework. Send Demo access privately. Owner submits. Do not claim full v1 acceptance from MVP evidence.

## Code map and constraints

- [Routes](src/app) use locale prefixes /id and /en. [Workspace](src/components/workspace.tsx) supports folder create/delete, bucket create/delete and navigation. Upload remains unavailable. [Metadata reader](src/server/workspace.ts) uses scoped Supabase access and rejects incomplete totals. Replace bounded reads with paginated REST data. [Playwright data](tests/e2e/visual.ts) is test-only.
- [Auth handlers](src/server/handlers.ts), [server config](src/server/config.ts), [rate limiter](src/server/limiter.ts) and [SQL migrations](supabase/migrations) already exist. Reuse identity, active profile, CSRF, RLS, role checks and audit. Enforce permissions on the server. No signup, Demo writes or client object keys.
- **B2 bucket management has passed. The upload contract is unverified.** Stop if any card, payment method on file, verification charge or paid plan is required. Verify exact name availability, private bucket permissions, isolated CRUD, exact-origin CORS, exposed ETag, signed parts, safe copy and permanent cleanup of old versions. On failure document the conflict and compare [alternatives](spec/PHASE_0_REVIEW.md#storage-alternatives) with the owner. Do not silently rename buckets, simulate them with prefixes or switch providers.
- Follow [security](spec/SECURITY.md) and [storage](spec/STORAGE_SPEC.md). Next.js Node handlers sign scoped requests. Bytes go directly to private storage. Enforce 50,000,000 bytes per file, 1 GiB global quota, reserve twice the expected bytes for staging and final copies, count pending cleanup, cap at 20 managed buckets. Verify content, checksum where supported, authorization and final size. Never delete required buckets.
- The [complete PRD](spec/PRD.md), [59 decisions](spec/DECISIONS.md), [phase backlog](spec/TASKS.md), [architecture](spec/ARCHITECTURE.md), [tests](spec/TESTING.md), [acceptance criteria](spec/ACCEPTANCE_CRITERIA.md) and [spec index](spec/INDEX.md) travel with the repo. The original exam and personal details remain private. The exam governs grading. Current owner directions govern priority and costs. Resolve conflicts explicitly.

## Clean local or cloud checkout

Use Node 24 and pnpm 11.25.0. No Docker or production credentials are needed for the default checks. Use [README](README.md) for interactive accounts and [secret setup](SECRETS.md) for environment boundaries.

```sh
git clone https://github.com/morrispes5/nisacloud.git
cd nisacloud
pnpm install --frozen-lockfile
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm test:integration
pnpm exec playwright install chromium --only-shell
pnpm build
pnpm test:e2e
```

Run `pnpm dev` for a local landing preview. In a restricted container use the existing GitHub Actions job for real disposable Supabase validation. Never use production keys to unblock fixture tests. Record missing OS dependencies as blockers. Check the exact commit tested.

At each milestone or blocker, follow [GitHub continuity](AGENTS.md#github-continuity). Record the date, tested commit, commands, pass/skip/fail counts, evidence, pending approvals and next concrete task. Publish sanitized documentation promptly and verify the remote SHA. Identify any code that has not been pushed.
