> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# Implementation backlog

**Current handoff, 2026-12-13.** NisaCloud is deployed publicly and passed the hosted MVP smoke. Use the [Phase 6 log](#phase-6-log) and [evidence register](TEST_EVIDENCE.md) for the Phase 7 report.
**Phase 6 credential handoff, 2026-12-13 (e97c0be).** Matched three Supabase and two Upstash settings against local production configuration. GitHub accepted all five writes and returned eight repository secret names with timestamps, including the three unchanged B2 entries. Verified metadata only. No workflow changes or production tests with Actions secrets. Next, prepare the Phase 7 report and exclude private files from the archive.

- [x] P0-01 Read source exam and all locked decisions; verify installed toolchain and official docs; record exact versions.
- [x] P0-02 Record the owner's decision on the dedicated R2 account, payment methods, and lecturer demo.
- [x] P1-01 Scaffold Next.js, pnpm, TS strict, ESLint/Prettier; scripts, CI, .gitignore.
- [x] P1-02 SQL migrations, role/RLS tests, transactional quota/session/operations RPC; include staged/final keys and revision.
- [x] P1-03 Supabase SSR login/logout, role guards, disable signup, seed users; CSRF.
- [x] P2-01 Brand assets, semantic tokens, Geist, shadcn, locale/theme, landing/login/app shell.
- [x] P2-02 Responsive bucket explorer, dialogs, grid/list, loading/error/empty states.
- [x] P3-01 Evaluate Backblaze B2 first under ADR-10. Cancel if any payment method is required. Verify managed bucket creation, listing, deletion, CORS, and recovery before accepting the provider.
- [x] P3-02 Folder create/list/empty delete, breadcrumbs, parent integrity.
- [x] P3-03 Quota reservation, idempotency and operation journal integration.
- [x] P4-01 Uppy 6 signer contract spike against isolated B2 under ADR-10; validate multipart bind, CORS, part lengths, copy preconditions and replay isolation.
- [x] P4-02 Implement upload reserve/sign/bind/finalize/abort; immutable final promotion, staging cleanup, verify formats/size.
- [x] P4-03 Duplicate dialog, progress, retry/resume/cancel, invalidation; real fixtures and seed script.
- [x] P5-01 Search and file listing pagination, preview/download/share expiry. Search merged in PR #1 (066b560), links merged in PR #2 (bcbcdbe), CI green on main for both. Live B2 check of the links (T16 expiry, response headers) still pending owner approval.
- [x] P5-02 Delete file and temp bucket flow, protected bucket policy, reconciliation dry-run/repair. Merged in PR #3 (be5fe05), CI green on main. Live file delete and app-driven temporary bucket delete pending owner approval (see TEST_EVIDENCE).
- [x] P5-03 Audit, stats/charts, Redis cache and rate limits. Merged in PR #5 (50f1045), CI green on main. TanStack Query and Zustand deferred, see the P5-03 log.
- [x] P6-01 CI and scoped hosted MVP regression passed. The evidence register separates live checks from automated fault tests.
- [x] P6-02 Production deploy, Supabase, Upstash Free, and verified CORS for the five private B2 buckets.
- [x] P6-03 Public health and independent network probe, signed-in Chromium workflow, provider checks, and free-plan verification.
- [ ] P7-01 Capture actual screenshots for five UAS points, complete Indonesian report and source ZIP.
  - 2026-12-14: Source archive tooling and the [submission kit](SUBMISSION.md) added (`pnpm package:source`, report-to-weight map, capture checklist). The Indonesian report draft is kept outside the public repo. Remaining: owner captures and final PDF.
- [ ] P7-02 Verify no secrets, link and demo credentials delivered privately; Mentari submission by owner.
  - 2026-12-14: `pnpm secrets:scan` added to CI and to `pnpm package:source`. It found nothing in 155 tracked files, and a scan of all lines added in 37 reachable commits also found nothing. Remaining owner steps: private Demo delivery and Mentari submission ([checklist](SUBMISSION.md#before-you-submit)).

For each completed item, append the date, commit, commands, outcomes, evidence path, and blockers.

## Phase 0 evidence

- **P0-01, 2026-12-11.** Reviewed all four exam pages, the PRD, locked decisions, and the UI/UX playbook. Verified local Node.js, pnpm, and Git versions, reviewed official provider references, and checked the imported files against their sources. Initial local review. [Commands, results, source links, and integration checks](PHASE_0_REVIEW.md).
- **P0-02, 2026-12-11.** Owner chose R2 conditional on activation without a payment method and confirmed a live demonstration with separate Admin and read-only Demo accounts. Cloudflare's published checkout terms block R2 activation under that condition. Reviewed public provider documentation and recorded two alternatives pending provider selection and live verification. Initial local review. [Owner decision](PHASE_0_REVIEW.md#billing-and-owner-decisions) · [Storage alternatives](PHASE_0_REVIEW.md#storage-alternatives).

## Phase 1 evidence · 2026-12-13

Local Windows verification used Node.js 24.11.0 and pnpm 11.25.0. The initial Windows run used fixtures. The Linux CI run below closed the Phase 1 gate.

| Task | Implementation and checks | Evidence |
| --- | --- | --- |
| P1-01 | Next.js 16.5.1 App Router, React 19.3.1, TypeScript 5.9.3, Tailwind 4.3.5 and the shadcn Base UI button pattern. Frozen installation, ESLint, Prettier, route generation, strict type checking and the production webpack build passed. The GitHub Actions workflow is prepared for an isolated Linux runner. | [Manifest](../package.json) · [CI](../.github/workflows/ci.yml) |
| P1-02 | Eight RLS-enabled tables, server-only transaction functions and generated database types. Five PGlite tests passed, covering signed test claims, grants, cross-bucket isolation, folder depth, case-insensitive uniqueness, double reservations, abort after signature expiry, overwrite, cleanup and idempotent deletion. The real Supabase JWT suite was skipped. PGlite serializes queries, so independent concurrent PostgreSQL sessions still need T10 evidence. | [Migrations](../supabase/migrations/) · [Database tests](../tests/integration/workspace.test.ts) · [Supabase JWT verification](../tests/integration/supabase.test.ts) |
| P1-03 | Supabase SSR 0.12.7 and JS 2.120.0, local signup disabled, loopback-only account seeding, active profile checks, login throttling, CSRF, auth audit and HTTP-only cookies. Three unit tests and four Chromium tests passed. The browser tests cover T01, T20 and T21 in part using the real SSR client with local fixture responses. They cover invalid credentials, both roles, logout, denied anonymous access, cross-origin rejection, language switching, persisted dark mode, keyboard focus, and widths 320, 390, 768 and 1280. | [Browser tests](../tests/e2e/login.spec.ts) · [Request tests](../tests/unit/request.test.ts) · [Local settings](../supabase/config.toml) |

Commands run locally included `pnpm install --frozen-lockfile`, `pnpm db:types`, `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm build`, and `pnpm test:e2e`. The Chromium run captures `test-results/login-id.png` and `test-results/login-en-mobile.png`. The screenshots show the local login UI. They are excluded from version control.

**P1-01 to P1-03 closed, 2026-12-13.** [GitHub Actions run 49018044325](https://github.com/morrispes5/nisacloud/actions/runs/49018044325) at d40c70e passed frozen install, lint, format check, typecheck, 3 unit tests, both migrations, account seeding, 6 integration tests, build and 4 Chromium tests using isolated Supabase. Initial f20ef1a needed an explicit SWC build policy (7f5b2a9). The email provider needed enabling separately from global signup. Tested both successful login and signup rejection. Windows still lacks Docker/WSL. No production provisioning.

## Phase 2 anchor review - 2026-12-13

P2-01 and P2-02 checkpointed in 673987b. [Review plan and results](PHASE_2_REVIEW.md).  Owner approved the visual direction on 2026-12-13. [CI passed](https://github.com/morrispes5/nisacloud/actions/runs/49019430261). Remaining polish deferred behind the exam MVP.

## Phase 3 checkpoint - 2026-12-13

Owner approved public, tested code checkpoints and local tests only. No Backblaze account. No cloud mutations, remote keys or billing. Keep both B2 flags off. P3-01 pending isolated provider proof. Local candidate uses the [B2 v4 authorization](https://www.backblaze.com/apidocs/b2-authorize-account), [private creation](https://www.backblaze.com/apidocs/b2-create-bucket), [listing](https://www.backblaze.com/apidocs/b2-list-buckets) and [delete](https://www.backblaze.com/apidocs/b2-delete-bucket) APIs. Names are globally unique. Verify exact names, CORS preflight, immutable copy and version cleanup under ADR-10 before accepting this candidate. Never adopt an unrelated bucket. A pending operation may be retried with the same key after its 90 second lease, or via admin POST /api/v1/operations/reconcile with limit 1 to 20.

P3-02 and P3-03 implemented for local validation. Migrations 00300 and 00400 provide scoped browsing, operation snapshots, atomic folder writes and fenced bucket completion. Commands passed on Windows with Node 24.11.0 and pnpm 11.25.0: pnpm db:types, pnpm lint, pnpm format:check, pnpm typecheck, pnpm test (8), pnpm test:integration (8 passed, 2 isolated checks skipped), pnpm build, pnpm test:e2e (5). See tests/unit/b2.test.ts and tests/integration/workspace.test.ts. Provider responses in unit tests are synthetic. Superseded by the completed run below.

### T03 hold and restart instructions

The owner explicitly chose to remain in Phase 3 until B2 is ready on 2026-12-13. No exception to the provider gate. An additional local integration test in tests/integration/workspace.test.ts verified Demo reads of all five synthetic bucket records and 16 folder names plus mandatory deletion protection. This covers database behavior only.

1. Wait for the dedicated account and explicit isolated-test permission. Stop if any payment method is requested. Do not ask for secrets in chat. See [credential boundaries](../SECRETS.md).
2. With approval, verify account ID, scope and exact-origin CORS on private storage. Reject globally conflicting names. Confirm no unmanaged bucket is adopted. Verify the actual provider listing and DB state before marking T03.
3. Only with separate deletion approval, use an empty temporary bucket. Prove required and nonempty deletion denials and recovery from a timed-out create. Never clean up unrelated data. Record actual responses without tokens, then assess the Phase 3 gate.

**P3-02 and P3-03 verified, 2026-12-13.** [Actions run 49020630967](https://github.com/morrispes5/nisacloud/actions/runs/49020630967) at 6796dfb passed frozen install, lint, format, typecheck, build, 8 unit tests, 10 integration tests and 5 Chromium tests. Disposable Supabase verified successful folder creation, nested paths after reload, nonempty deletion denial, empty deletion, retry and payload conflicts, and Demo denial. Two concurrent 50,000,000 byte reservations with 100,000,000 bytes available produced one successful double reservation and one quota rejection. Abort returned reserved bytes to zero. No bytes were uploaded. The subsequent five-tree test raised local integration results to 9 passed and 2 skipped (Supabase only). T03 remains open.

### T03 live account check - 2026-12-13

The owner subsequently authorized a dedicated B2 application key, local and GitHub Actions secret storage, and five private bucket creates with CORS. No deletion permission. The server adapter authenticated to EU Central. A new isolated local PostgreSQL journal recorded five failed creates. All five exact names returned HTTP 400 duplicate_bucket_name. A separate account listing returned zero buckets. No payment prompt or upload. [B2 names are globally unique](https://www.backblaze.com/apidocs/b2-create-bucket). Do not adopt existing buckets. This blocks the original physical naming requirement and requires an explicit owner decision. The original private exam still governs grading.

### T03 live results

2026-12-13. This supersedes the earlier exact-name block under ADR-11. Ran connectB2 and the SQL intent/claim/settle path with the isolated local PGlite journal. Five creates completed. A second authenticated list verified five account-owned, private, required buckets with matching UUID markers, remote IDs, physical names and exact origin. The only allowed origin is http://localhost:3000. Sent OPTIONS preflight checks for GET, HEAD, PUT, POST and DELETE plus a disallowed origin for each bucket. All 30 checks passed. No object uploads or real DELETE requests were part of those OPTIONS checks. Production CORS, browser upload and object-version cleanup remain unverified.

Created 16 folder rows through manage_entry locally. No production Supabase writes. Verified node scripts/prepare-b2-import.mjs against a new in-memory PostgreSQL database (5 buckets, 16 folders, 21 audit events, replay rejected). The private .env.b2-import.sql already exists on the original workstation. The generator refuses to overwrite it. The checked-in fingerprint binds the original five identities. A new machine requires private access to the verified manifest, not new physical resources. The namespace and bindings are not in the public repository. CI must use fixtures only.

Local validation: pnpm test (9 passed), pnpm test:integration (10 passed, 2 CI-only skipped), pnpm typecheck. Signed URLs, billing changes, public access and deployment were not enabled.

**Phase 3 management gate verified on 2026-12-13 with ADR-11.** At 7eabb56, [GitHub Actions run 49101223005](https://github.com/morrispes5/nisacloud/actions/runs/49101223005) passed 9 unit, 12 integration and 5 Chromium tests, plus lint, format, typecheck and build. Separately, the owner approved exactly one empty temporary bucket lifecycle. Created a fresh private bucket-demo-uas-nc-<random>, repeated ensure with the original owner marker and recovered the same ID, verified no versions or unfinished uploads, matched the physical ID, and removed only that bucket. A subsequent authenticated list confirmed exactly five original private IDs remained. No standing deletion permission. The local binding manifest and DB journal are separate from production Supabase. The Phase 4 signing, upload, copy, replay and version cleanup checks are still pending. No permission for new live writes or deployment is implied.

## Phase 4 upload log

2026-12-13, initial transport checkpoint. Pinned Uppy Core 6.3.2, AWS S3 plugin 6.3.1 and AWS SDK 3.1189.0. A synthetic PDF reached private B2 through a signed PUT. A version-specific copy passed verification. Two more writes with one staging signature changed staging bytes while the final version ID and bytes stayed unchanged. Chromium multipart and fixture publication are in progress. Check the ignored test journals before attempting cleanup. No production database writes.
Chromium Uppy signRequest at localhost completed a real 50,000,000-byte PDF in ten parts. ListParts verified the binding and part lengths. The copied download matched SHA-256. Use content-length for parts, omit XML completion length from the signature, and bind the MIME on PUT/init. Temporary objects await signature expiry. Local lint, typecheck and 14 unit tests passed.

### Phase 4 application checkpoint

- T05. The isolated Uppy Chromium harness reserved, signed, promoted, downloaded and compared SHA-256 for all 15 synthetic documents on B2. One transient PUT 500 recovered. Metadata is in local PGlite. No public deployment.
- T06 and T08. Two direct 50,000,000-byte multipart transfers passed final length and hash checks. In the second, Playwright reset the connection for part 3 once. Uppy recovered. Temporary boundary objects are intentionally excluded from published files. The browser harness exercised the actual transfer module with local database callbacks. The deployed application path remains untested.
- T07 and T11. REST oversize rejection, browser format denial, bad magic, malformed Office archive, expired session, wrong key, upload ID and part checks. T09 uses browser conflict and keep-both flow plus database replacement tests. T10 uses the existing quota tests. T12 replay left the immutable version unchanged. T22 includes a mismatched copy version, late staging version and failed verification with quota held until cleanup. These fault injections are offline.
- Local production build and five Chromium tests passed. 16 unit and 11 local integration tests passed. Two Docker Supabase integration tests run on CI. The first transport CI failed formatting. Check the latest run.
- Endpoints follow API_SPEC. Admin POST /api/v1/uploads/cleanup with an empty JSON object processes small batches of canceled or expired sessions and outstanding cleanup operations. Opening the upload picker requests cleanup. Repeat as needed after the 305-second safety interval. No scheduled worker. Failed or interrupted verification needs review if the process dies before recording failure. Never release quota on uncertain removal.

### Phase 4 verification and recovery

[GitHub Actions at 196026e](https://github.com/morrispes5/nisacloud/actions/runs/49108401114) passed lint, formatting, typecheck, 16 unit tests, 13 integration tests including disposable Supabase, production build and five Chromium tests. The local five-test suite also passed after adding drag/drop, cancel and replace coverage. CI uses disposable Supabase and does not have access to the live storage account.

A final read-only check matched exactly three latest objects per bucket to the local DB by key, length and ETag. All five version lists had no extra versions, delete markers or open multipart uploads. All approved boundary and replay artifacts were removed. Quota shows 220,002 bytes used, zero reserved and zero pending cleanup. The 15 synthetic documents remain private. No payment method, deployment or hosted database import.

The original workstation generated the ignored .env.uat-import.sql via node scripts/prepare-b2-import.mjs. The offline import test preserved UUIDs, checked 5 buckets, 16 folders, 15 files and 36 audit events, and rejected a second import. Never run the earlier folder-only SQL. Obtain owner approval for the hosted database. Check physical ownership before import. Preserve private files outside Git. A new clone can continue Phase 5 with local tests.

Local reproduction tools are scripts/uas-fixtures.py (python-docx 1.2.0, openpyxl 3.1.5, Pillow 13 and reportlab 5.1.3) and scripts/upload-uas.mjs (Node 24 with react-server conditions). Do not regenerate over the verified fixtures. Live commands are opt-in and tied to the private journal on the original workstation. Do not rerun live tests without fresh authorization. Repeat a deployed, signed-in browser smoke test in Phase 6. A hosted CORS origin and private Supabase configuration remain outstanding.

## Phase 5 log

### P5-01 search slice · 2026-12-13

Branch `phase5-search`. Implements the graded filename search (UAS task 4, T13) before preview/download/share.

- Migration 00800 adds `search_files(term, scope_in, page_size, cursor_in)`. It runs with invoker rights, so the caller's RLS view and column grants apply. Matching uses `strpos(lower(name), lower(term))`, so `%`, `_` and backslashes are literal. Terms are trimmed and limited to 1–128 characters. Results are ready files in ready buckets, ordered by lowercase name then ID, with keyset cursors and page size 1–100. Each hit returns the file DTO plus its bucket name and folder path. Object keys are never returned. An unknown or hidden bucket scope returns 404.
- `GET /api/v1/search?q=&bucketId=&limit=&cursor=` follows API_SPEC. An empty term returns an empty list. Cursors are bound to the lowercase term and scope. Each call writes an audit event with action `search` and no search term.
- UI. The bucket list searchbox searches bucket names locally and file names across the workspace. The bucket searchbox searches file names across that bucket instead of filtering only loaded rows. Requests are debounced 300 ms, paginated with Load more, and show location paths. Opening a hit navigates to its folder.
- Tests. 3 new unit tests (parameter validation, cursor binding) and 4 new PGlite integration tests (case-insensitive substring, literal `%`, `_` and `\`, bucket scope, nested location path, pagination without overlap, hidden bucket, deleting files, empty and oversize terms, inactive profile, anonymous denial). The Playwright fixture answers the search RPC and the explorer test covers missing, uppercase and workspace searches.
- Local results in a cloud container with Node 24.22.3 and pnpm 11.25.0: lint, format check, typecheck, `pnpm test` 19 passed, `pnpm test:integration` 15 passed and 2 Supabase-only skipped, `pnpm build` passed. Playwright could not run locally because the browser download host is blocked in this container. Browser and disposable Supabase results come from CI on the pull request.
- CI on 415795c: [pull request run 49112479517](https://github.com/morrispes5/nisacloud/actions/runs/49112479517) passed lint, format, typecheck, 19 unit tests, 17 integration tests including disposable Supabase, build and 5 Chromium tests. The parallel [push run 49112464549](https://github.com/morrispes5/nisacloud/actions/runs/49112464549) failed before any test because the runner's port 54322 was already in use when Supabase started.
- Not yet verified against the hosted database or the live B2 workspace. No deployment, live storage call or production write.

Merged to main as 066b560 (PR #1) on owner approval. [Push run 49113433979](https://github.com/morrispes5/nisacloud/actions/runs/49113433979) on main passed.

### P5-01 preview, download and share slice · 2026-12-13

Branch `phase5-links`. Implements FR-08, FR-10 and AC11 (T16) at application level.

- `POST /api/v1/files/:id/link` with `{purpose: "preview" | "download"}` for admin and demo, and `POST /api/v1/files/:id/share` with an empty body for admin only. Both check same origin, an active profile, the workspace rate limit and a strict body. Demo share is denied and audited. RLS on the caller's own client decides visibility first, so hidden or missing files return 404. The server then reads the ready file and ready bucket and resolves the B2 bucket name through ADR-11 metadata. Clients never send keys or bucket names.
- `signRead` presigns `GetObject` on the final `objects/` key only, with `response-content-type` from the MIME allowlist, an RFC 6266 `response-content-disposition` (inline for PDF/JPG preview, attachment for download and share) and `response-cache-control: private, no-store`. Expiry is 300 seconds for preview and download and 600 seconds for share. DOCX/XLSX preview is rejected with 400.
- New flag `B2_ENABLE_READ` (default false, documented in SECRETS.md and `.env.example`). When off, both endpoints return 503 `STORAGE_DISABLED`.
- Audit rows use actions `file_link` and `file_share`, target type `file`, the file ID and `{purpose}`. They never contain the signed URL.
- UI. The file details dialog shows Preview (PDF/JPG only, opens a new tab), Download, and for admin a Share link flow that requires acknowledging that anyone holding the link can download it until it expires in 10 minutes. The link and its expiry show in a read-only field with Copy. The link is dropped from the page when the dialog closes.
- Tests. 6 new unit tests: disposition encoding, signed URL expiry and response parameters, final-key and MIME guards, read flag, demo/admin role matrix, CSRF, anonymous, malformed bodies, hidden file, unrelated bucket name, disabled storage and audit without URL. The explorer Playwright test checks the dialog for both roles with storage disabled.
- Local results (Node 24.22.3, pnpm 11.25.0): lint, format check, typecheck, `pnpm test` 25 passed, `pnpm test:integration` 15 passed and 2 Supabase-only skipped, `pnpm build` passed with both routes. Playwright did not run locally because the browser download host is blocked in this container.
- CI on ce62dd4: [pull request run 49115972815](https://github.com/morrispes5/nisacloud/actions/runs/49115972815) and [push run 49115957636](https://github.com/morrispes5/nisacloud/actions/runs/49115957636) passed lint, format, typecheck, 25 unit tests, 17 integration tests including disposable Supabase, build and 5 Chromium tests, including the new file dialog checks for both roles. PR #2.
- Not verified live: whether B2's S3 API honours the three response override parameters, PDF preview behaviour in the browser with the real header, and that an expired URL is refused (T16 needs this). No live storage call, deployment or production write.

Merged to main as bcbcdbe (PR #2) on owner approval. [Push run 49116906398](https://github.com/morrispes5/nisacloud/actions/runs/49116906398) on main passed. `B2_ENABLE_READ` stays off.

### P5-02 file delete, temporary bucket and reconciliation · 2026-12-13

Branch `phase5-delete`. Implements FR-12 file deletion and closes the application side of AC09 (T14).

- `DELETE /api/v1/files/:id` per API_SPEC. Same origin, active profile, workspace rate limit, strict body `{confirmation}` and a UUID `Idempotency-Key`. Demo is denied and audited (`delete_file`). The typed name must equal the stored name exactly, otherwise 409 `STATE_CONFLICT` before any storage call. Missing files return 404 and a file with an active overwrite upload returns 409 `ACTIVE_UPLOAD`.
- Flow. `begin_delete` (existing, idempotent per key) marks the file `deleting` and journals a `delete_file` operation with the object key. The server resolves the B2 bucket name through ADR-11, refuses if another file row still points at the same key, removes every object version and unfinished multipart upload for that key with the existing `cleanKey`, then calls `finish_delete` to delete the row, release quota and audit success. 204 on completion. If the provider step fails the row stays `deleting` and the response is 202 with the operation ID. A retry with the same key resumes the same operation.
- Gate. Object deletion is behind `B2_ENABLE_DELETE` (default false, now documented for files in SECRETS.md). When off the endpoint returns 503 `STORAGE_DISABLED` and changes nothing.
- Reconciliation. `POST /api/v1/operations/reconcile` now also repairs pending `delete_file` operations (only with the delete flag on), connects to the B2 management API only when bucket operations are pending, and accepts `{"dryRun": true}` to list pending operations (id, kind, state, attempts, last error) without any provider call.
- Temporary bucket and protected bucket policy were already implemented and tested in Phase 3 (`manage_entry` with `PROTECTED_BUCKET`, `BUCKET_NOT_EMPTY` and typed-name confirmation, plus the existing bucket delete dialog). No change in this slice.
- UI. The file details dialog has an admin-only Delete file action. It asks for the exact file name, keeps one idempotency key across retries, closes the dialog and refreshes the listing on 204, and shows a pending message on 202. Bilingual labels.
- Tests. 12 new unit tests in `tests/unit/delete-file.test.ts`. The explorer Playwright check now covers the delete control for both roles and the exact-name gate. Database functions keep their existing PGlite coverage. Evidence is collected in [TEST_EVIDENCE](TEST_EVIDENCE.md).
- Local results (Node 24, pnpm 11.25.0): lint, format check, typecheck, `pnpm test` 37 passed, `pnpm test:integration` 15 passed and 2 Supabase-only skipped, `pnpm build` passed with `/api/v1/files/[id]`. Playwright did not run locally because the browser download host is blocked in this container.
- Not verified live: object deletion on the real B2 account and bucket deletion through the app UI. No live storage call, deployment or production write.
- CI on dd008ef: [pull request run 49118158850](https://github.com/morrispes5/nisacloud/actions/runs/49118158850) and [push run 49118144480](https://github.com/morrispes5/nisacloud/actions/runs/49118144480) passed lint, format, typecheck, 37 unit tests, 17 integration tests including disposable Supabase, build and 5 Chromium tests. PR #3.

Merged to main as be5fe05 (PR #3). [Push run 49118622110](https://github.com/morrispes5/nisacloud/actions/runs/49118622110) on main passed. `B2_ENABLE_DELETE` stays off.

Next safe action after P5-02 was P5-03, logged below. Open live checks are listed in [TEST_EVIDENCE](TEST_EVIDENCE.md#open-live-checks).

### P5-03 stats, audit, cache and rate limits · 2026-12-13

Branch `phase5-insights`. Mock and local only: no Upstash, Supabase project or B2 call.

- `GET /api/v1/stats` (admin and demo, `private, no-store`): ready buckets, folders, ready files and bytes per bucket and per type (PDF, DOCX, XLSX, JPG), plus the quota row. Counts are paged (1,000 rows, 20 pages, `truncated` flag beyond that).
- Redis cache per CACHE_STRATEGY: key `nisacloud:<env>:v1:stats:<role>:<actor>:<revision>`, TTL 60 s. The quota revision is read from the database first, so any write that bumps `workspace_quota.revision` (uploads, deletes, bucket and folder changes) misses the cache. Missing Upstash, a Redis error or a malformed entry falls back to the database. The cache stores aggregates only.
- Overview: metrics now come from the stats API (used, free after reservations and cleanup), with a per-bucket and per-type breakdown drawn with `<meter>` bars. If stats fail, the page falls back to the bounded workspace read.
- `GET /api/v1/audit` (admin only, 403 for demo): newest first, keyset cursor on `(created_at, id)` matching the `audit_page` index, `limit` 1–100, `action` and `outcome` filters, strict query parsing. Details are reduced to an allowlist (`purpose`), so signed URLs or other values never leave the server. Admin `/audit` page with outcome chips and an "Older" link; rail link for admins only.
- Rate limits: link generation (preview, download, share) moved to its own 30/min per actor window, fail closed. Authenticated reads now fall back when the limiter is unavailable (T17); login, writes, signing and links stay fail closed (503).
- Deferred: TanStack Query and Zustand. Both would be new dependencies and a client data-layer refactor with no exam weight; server components and `router.refresh()` already cover refresh after mutations. Recharts not added; CSS bars instead.

Tests: `tests/unit/insights.test.ts` (7: aggregation, cache hit, revision miss, Redis down and malformed, stats endpoint 401/200/429, audit parsing, redaction, admin-only keyset paging), `tests/unit/limiter.test.ts` (2: read fallback and fail-closed scopes, separate link window), `tests/integration/supabase.test.ts` "pages audit events by keyset for admin only" (CI local Supabase), e2e audit link, API status and empty audit page in `tests/e2e/login.spec.ts`. Local: lint, format, typecheck, 52 unit, integration 15 passed + 3 skipped (local Supabase only), build.

- CI on 9b9aaea: [pull request run 49122682701](https://github.com/morrispes5/nisacloud/actions/runs/49122682701) and [push run 49122669867](https://github.com/morrispes5/nisacloud/actions/runs/49122669867) passed lint, format, typecheck, 52 unit tests, 18 integration tests including the audit keyset test on disposable Supabase, build and 5 Chromium tests.

Merged to main as 50f1045 (PR #5). [Push run 49123140453](https://github.com/morrispes5/nisacloud/actions/runs/49123140453) on main passed. Not verified live: Redis cache hits and the limiter on Upstash, audit and stats on the hosted database.

## Phase 6 log

### Deployment preparation · 2026-12-13

Branch `phase6-prep`. Order changed with the owner's architect: deployment (UAS task 5, 30%) is prepared before P5-03, which has no direct exam weight. No account, project, key or deployment was created.

- [Phase 6 runbook](DEPLOYMENT.md#phase-6-runbook-b2-under-adr-10-and-adr-11): what the owner provides, the Production variable list, the order (Supabase, seed, private import, Upstash, Vercel, origin, B2 CORS, smoke) and a UAS task 5 checklist mapped to evidence.
- `GET /api/v1/health` per API_SPEC: status, Vercel environment and short commit only, `no-store`, 30 per minute per IP, stays up if the limiter is unavailable.
- `scripts/deploy-check.mjs` (`pnpm deploy:check`): offline check of a production env file. Flags local origins, swapped Supabase keys, missing Upstash (the limiter fails closed on Vercel), browser-exposed secrets, seed passwords and inconsistent B2 switches. Prints names and feature switches only.
- `scripts/b2-cors.mjs`: dry run by default; verifies each bound bucket against `.env.b2-bindings.json` and shows the current and planned CORS origin by logical name. `--apply` needs `B2_CORS_CONFIRM` equal to the origin and uses `ifRevisionIs`. Needed because the five buckets only allow `http://localhost:3000` and uploads go straight from the browser to B2. Not run.
- `scripts/seed.mjs` can seed a hosted project only with `SEED_REMOTE_HOST` equal to its hostname.
- Tests: 6 new unit tests (`deploy-env.test.ts`, `health.test.ts`).
- CI on b6be3ed: [pull request run 49119448482](https://github.com/morrispes5/nisacloud/actions/runs/49119448482) and [push run 49119445248](https://github.com/morrispes5/nisacloud/actions/runs/49119445248) passed lint, format, typecheck, 43 unit tests, 17 integration tests, build and 5 Chromium tests. Merged to main as 4a644fd (PR #4). [Push run 49119774725](https://github.com/morrispes5/nisacloud/actions/runs/49119774725) on main passed.

Next safe action: the owner approves provisioning and supplies the items in the runbook's "What the owner provides" table. Then follow the runbook order. Update 2026-12-13: the owner created the Supabase project himself and P5-03 was finished before deployment.

### Rollout preflight · 2026-12-13

The owner approved Phase 6 on a free plan and all four B2 production feature flags. The only approved live bucket deletion is the isolated empty demo bucket. Stop if a provider asks for a payment method. [CI at `92142bb`](https://github.com/morrispes5/nisacloud/actions/runs/49123610619) passed. Laptop fast-forwarded, installed the frozen lockfile and passed all 52 local unit tests. The ignored import ran in disposable PGlite with the eight current migrations and produced five buckets, 16 folders, 15 records and 220,002 used bytes.

The owner showed the new Supabase Free project in Singapore. Supabase CLI 2.119.0 has no authenticated session, and Computer Use failed to start in the Windows sandbox. The workstation holds ignored credential templates and generated demo seed credentials. The owner will supply scoped project access locally. The Vercel connector did not show a NisaCloud project in the connected scope. No live migrations, imports, CORS changes or deployment were performed. T19 remains open.

### Production services configured · 2026-12-13

Supabase Free in Singapore is live. CLI 2.119.0 matched and applied all eight reviewed migrations through the scoped management token. The private import ran as one atomic SQL block after verifying an empty workspace and one active Admin. The resulting counts were five required buckets, 16 folders, 15 ready files, 36 import audit events and 220,002 bytes used. Admin and Demo password login, RLS-scoped listings, search and blocked raw object-key access passed against hosted Supabase. Anonymous object metadata access was denied. Public signup and anonymous sign-in are off.

Upstash Redis Free in Singapore was created and returned PONG. The Vercel Hobby project is linked to the public repository and Node.js 24.x was verified. Fourteen variables are scoped to Production only. Server credentials are sensitive variables. Supabase Site URL and the verified CORS rule on all five private B2 buckets use https://nisacloud.vercel.app. The old localhost CORS origin was removed. An authenticated read-only B2 inventory found three current objects per bucket and zero extra versions or open multipart uploads.

No payment method was requested. Keep the private credentials and bindings outside Git. The next checkpoint requires a ready Production deployment and authenticated public smoke tests. T19 is still open.

### Production verification · 2026-12-13

- [Public NisaCloud](https://nisacloud.vercel.app) deployment `3246533` was Ready. The health endpoint returned production, the matching short SHA, and HTTP 200. The runtime response routed to `sin1`. An independent Vercel-side probe fetched the public landing and health endpoint. The [main CI run](https://github.com/morrispes5/nisacloud/actions/runs/49132478189) passed lint, format, typecheck, build, 52 unit, 18 integration, and 5 browser tests.
- Live Admin and Demo login, logout, 403 Demo mutation and audit denials, exact and uppercase search, missing and literal-percent searches, stats and audit checks passed. The preview returned inline PDF and unsigned B2 reads returned 401. Admin share issued a ten-minute URL and protected the correct bytes and response headers. All 15 original fixtures downloaded with the expected folder and SHA-256.
- A real browser uploaded the synthetic proof PDF into the lecturer RPS folder and the final object matched SHA-256 after reload. Production now has 16 ready files, including the 15 original fixtures. Five required buckets and all original metadata were preserved. B2 confirmed the proof object and the absence of the single empty demonstration bucket created and deleted through the app. The required-bucket deletion attempt returned 409. The live file-delete workflow was outside the approved deletion test scope.
- All 25 Production CORS preflights passed. Five localhost preflights were denied. The public HTML and 10 JavaScript chunks contained none of the five checked secret values. Seven authentic browser captures were saved privately. The owner did not provide any payment method during setup.
- The same five-minute production preview URL returned HTTP 401 after expiring. After the write-signature safety interval the application cleaned only the upload's staging object. B2 confirmed zero remaining versions or multipart uploads for that staging key. The published proof remains. Hosted quota is 221,752 bytes used, zero reserved, and zero pending cleanup.
