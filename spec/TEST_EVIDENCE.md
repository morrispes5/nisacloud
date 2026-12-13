# Test evidence register

Source for the Phase 7 report's test-results section (see [REPORT_GUIDE](REPORT_GUIDE.md)). One row per [TESTING](TESTING.md) scenario touched so far. "Automated" means it ran in CI against mocks, PGlite or a disposable local Supabase, never against the live B2 account or the hosted database. "Live" records only what was actually executed on real resources, with owner approval. Do not upgrade a row to live without a dated entry in [TASKS](TASKS.md).

Screenshots for the report must be real captures from the deployed app (Phase 6/7). Never use Playwright fixture screenshots as exam evidence.

| ID | Scenario | Automated evidence | Result | Commit / CI | Live status |
|---|---|---|---|---|---|
| T13 | Filename search: lowercase, uppercase, substring, literal `%` `_` `\`, scope, pagination | `tests/integration/search.test.ts` (4 tests), `tests/unit/search.test.ts`, explorer check in `tests/e2e/visual.ts` (run from `tests/e2e/login.spec.ts`) | Passed | PR #1, 066b560, [run 49113433979](https://github.com/morrispes5/nisacloud/actions/runs/49113433979) | Live on 3246533 after import. Exact and uppercase filename search, substring, absent term and literal percent passed. |
| T14 | Delete file (typed name, idempotent, B2 object versions removed before the row) | `tests/unit/delete-file.test.ts` (12 tests: flag gate, resolved B2 bucket, wrong name 409, demo 403, validation, CSRF, 404, active upload 409, provider failure 202, shared object key 409, finished retry, reconcile dry run and repair); `begin_delete`/`finish_delete` in `tests/integration/workspace.test.ts` "publishes, overwrites, cleans up and deletes exactly once"; UI confirmation in `tests/e2e/visual.ts` | Passed | PR #3, be5fe05, [run 49118622110](https://github.com/morrispes5/nisacloud/actions/runs/49118622110) | Automated coverage passed. The approved live deletion covered one empty bucket. Published files were preserved. |
| T14 | Delete temporary empty bucket; required bucket → `PROTECTED_BUCKET`, nonempty → `BUCKET_NOT_EMPTY` (409) | `tests/integration/workspace.test.ts` "protects pending resources…", "blocks deletion during reservations and restores a bucket when remote versions remain", "persists all five required metadata trees and rejects removal of any required bucket"; `tests/unit/b2.test.ts` `removeEmpty` | Passed | Phase 3, [run 49101223005](https://github.com/morrispes5/nisacloud/actions/runs/49101223005) at 7eabb56 | Done once on 2026-12-13: one empty `bucket-demo-uas-nc-<random>` created and removed with owner approval, five required buckets confirmed intact ([T03 live results](TASKS.md#t03-live-results)). Passed in the app on 3246533. One empty demo bucket was created, removed and verified absent in B2. A required bucket returned 409. |
| T16 | Preview (PDF/JPG inline, 5 min), download (5 min), admin share (10 min), DOCX/XLSX download only | `tests/unit/links.test.ts` (6 tests: expiry, response overrides, final key only, role matrix, CSRF, read flag, audit without URL); dialog checks in `tests/e2e/visual.ts` | Passed | PR #2, bcbcdbe, [run 49116906398](https://github.com/morrispes5/nisacloud/actions/runs/49116906398) | Live on 3246533. Signed inline PDF and 15 downloads worked, the unsigned object returned 401, the same five-minute URL returned 401 after expiry, and the ten-minute Admin share returned the correct PDF and no-store header. |
| T17 | Redis unavailable and rate limit exceeded | `tests/unit/limiter.test.ts` (read fallback, writes/links/signing fail closed, link 30/min window), `tests/unit/insights.test.ts` (Redis down falls back to DB, 429 with `Retry-After: 60`), `tests/unit/health.test.ts` | Passed | PR #5, 50f1045, [run 49122682701](https://github.com/morrispes5/nisacloud/actions/runs/49122682701) | Hosted Upstash Free PONG and app login/stats passed. Outage and saturation remain automated tests. |
| T18 | Audit and cache after mutations | `tests/unit/insights.test.ts` (revision bump misses the cache, redacted entries, admin-only keyset paging), `tests/integration/supabase.test.ts` "pages audit events by keyset for admin only", audit writes already covered by `tests/integration/workspace.test.ts` and `tests/unit/links.test.ts` | Passed | PR #5, 50f1045, [run 49122682701](https://github.com/morrispes5/nisacloud/actions/runs/49122682701) | Live on 3246533. Stats showed 5 buckets and 16 files after upload. Admin could see publish/share events and Demo audit was denied. |
| T19 | Public URL from a separate device; landing, demo access, persisted files | `tests/unit/health.test.ts`, `tests/unit/deploy-env.test.ts` (preparation only) | Passed | [3246533 CI](https://github.com/morrispes5/nisacloud/actions/runs/49132478189) | [Public app](https://nisacloud.vercel.app). Independent HTTPS probe, Chromium Admin/Demo and persisted B2 upload all passed. |

## Production evidence 2026-12-13

The original workstation keeps the following real captures under the ignored `.env.phase6-evidence` directory. They came from the public release with a real production account. Mobile captures use Chromium at a mobile viewport. The independent network check is a remote HTTPS request, separate from the laptop's browser.

| Capture | Proof |
|---|---|
| `01-public-landing-mobile.png` | Public landing at mobile size |
| `02-demo-mobile.png` | Authenticated Demo overview at mobile size |
| `03-search-match.png` | Hosted filename search |
| `04-admin-overview.png` | Authenticated Admin and workspace summary |
| `05-empty-demo-bucket-created.png` | Empty demo bucket created through the app |
| `06-empty-demo-bucket-removed.png` | Demo bucket removed, required buckets remain |
| `07-direct-upload-confirmed.png` | Cloud upload verified by the app |

Live destructive tests were bounded to the one empty demo bucket. Published file deletion, a dedicated nonempty-bucket deletion attempt and a forced Redis outage remain covered by automated tests. The smoke retained one extra synthetic upload proof.

The provider and quota checks confirmed the temporary staging key was cleared after its signature window. The final proof file remained visible. No reservations or cleanup bytes remain.
