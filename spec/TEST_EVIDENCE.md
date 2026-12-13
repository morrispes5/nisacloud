# Test evidence register

Source for the Phase 7 report's test-results section (see [REPORT_GUIDE](REPORT_GUIDE.md)). One row per [TESTING](TESTING.md) scenario touched so far. "Automated" means it ran in CI against mocks, PGlite or a disposable local Supabase, never against the live B2 account or the hosted database. "Live" records only what was actually executed on real resources, with owner approval. Do not upgrade a row to live without a dated entry in [TASKS](TASKS.md).

Screenshots for the report must be real captures from the deployed app (Phase 6/7). Never use Playwright fixture screenshots as exam evidence.

| ID | Scenario | Automated evidence | Result | Commit / CI | Live status |
|---|---|---|---|---|---|
| T13 | Filename search: lowercase, uppercase, substring, literal `%` `_` `\`, scope, pagination | `tests/integration/search.test.ts` (4 tests), `tests/unit/search.test.ts`, explorer check in `tests/e2e/visual.ts` (run from `tests/e2e/login.spec.ts`) | Passed | PR #1, 066b560, [run 49113433979](https://github.com/morrispes5/nisacloud/actions/runs/49113433979) | Not run on the hosted database. Needs the private import first. |
| T14 | Delete file (typed name, idempotent, B2 object versions removed before the row) | `tests/unit/delete-file.test.ts` (12 tests: flag gate, resolved B2 bucket, wrong name 409, demo 403, validation, CSRF, 404, active upload 409, provider failure 202, shared object key 409, finished retry, reconcile dry run and repair); `begin_delete`/`finish_delete` in `tests/integration/workspace.test.ts` "publishes, overwrites, cleans up and deletes exactly once"; UI confirmation in `tests/e2e/visual.ts` | Passed | PR #3, be5fe05, [run 49118622110](https://github.com/morrispes5/nisacloud/actions/runs/49118622110) | Not run. Needs `B2_ENABLE_DELETE=true` on an approved environment and one synthetic file. |
| T14 | Delete temporary empty bucket; required bucket → `PROTECTED_BUCKET`, nonempty → `BUCKET_NOT_EMPTY` (409) | `tests/integration/workspace.test.ts` "protects pending resources…", "blocks deletion during reservations and restores a bucket when remote versions remain", "persists all five required metadata trees and rejects removal of any required bucket"; `tests/unit/b2.test.ts` `removeEmpty` | Passed | Phase 3, [run 49101223005](https://github.com/morrispes5/nisacloud/actions/runs/49101223005) at 7eabb56 | Done once on 2026-12-13: one empty `bucket-demo-uas-nc-<random>` created and removed with owner approval, five required buckets confirmed intact ([T03 live results](TASKS.md#t03-live-results)). Not yet through the app UI. |
| T16 | Preview (PDF/JPG inline, 5 min), download (5 min), admin share (10 min), DOCX/XLSX download only | `tests/unit/links.test.ts` (6 tests: expiry, response overrides, final key only, role matrix, CSRF, read flag, audit without URL); dialog checks in `tests/e2e/visual.ts` | Passed | PR #2, bcbcdbe, [run 49116906398](https://github.com/morrispes5/nisacloud/actions/runs/49116906398) | Not run. B2 must be shown to honour the response overrides and to refuse an expired URL. |
| T19 | Public URL from a separate device; landing, demo access, persisted files | `tests/unit/health.test.ts`, `tests/unit/deploy-env.test.ts` (preparation only) | Not run | Phase 6 prep | Not deployed yet. Checklist in [DEPLOYMENT](DEPLOYMENT.md#uas-task-5-checklist-30-t19). |

## Open live checks

Each needs fresh owner approval and an approved environment. Record the outcome in TASKS and update the row above.

1. **B2 links (T16).** With `B2_ENABLE_READ=true`, one synthetic PDF: preview opens inline, download saves with the original name, share link works, and the same URL is refused after expiry.
2. **Search on the hosted database (T13).** After the private import into the approved Supabase project: `Nilai_Mahasiswa.pdf`, `nilai`, a missing term and a literal `%`.
3. **File delete (T14).** With `B2_ENABLE_DELETE=true`, delete one synthetic file through the UI, confirm the object and its versions are gone in the B2 console, and that quota drops.
4. **Temporary bucket through the app (T14).** Create and delete empty `bucket-demo-uas` from the UI, then try to delete a required bucket and a nonempty bucket and capture the 409 messages.
5. **Deployment (T19).** Every item of the [UAS task 5 checklist](DEPLOYMENT.md#uas-task-5-checklist-30-t19), after the owner approves provisioning.
