> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# Verification strategy
Vitest unit: validators, role matrix, name normalization, literal search escaping, quota calculations, duplicate naming, signing operation mapping, cache keys, expiry, redaction, idempotency. Integration: local Supabase migrations/RLS/RPC with actual anon/demo/admin JWT; mocked R2/Redis adapter failures; opt-in dedicated R2 sandbox tests for create/CORS, upload 50 MB, multipart resume, ETag/source precondition, copy, replay isolation, abort, delete; Upstash limiter and cache invalidation. Never use production credentials in CI. Use synthetic fixtures, random temporary bucket prefix with cleanup and explicit approval. Playwright: desktop/mobile EN/ID, theme, login, demo read-only, admin flows, keyboard and visual states. CI uses test-only services/mocks; actual provider smoke separately and report which ran.

| ID | Test | Expected |
|---|---|---|
| T01 | Login invalid/valid and logout | Generic error / session / protected page denied after logout |
| T02 | Demo directly invokes every mutation | 403, no R2/DB mutation |
| T03 | Create five buckets and temp | R2 dashboard confirms actual names, DB ready |
| T04 | Create root/nested empty folders, reload | Persist, correct breadcrumb |
| T05 | Seed 3 valid files each bucket | >=15 valid downloads, folder mapping correct |
| T06 | Drop 50,000,000 byte valid fixture | Direct R2 path, no Vercel binary, ready after verification |
| T07 | Oversize, wrong extension/MIME/magic, zero bytes | Rejected or cleaned; no ready metadata |
| T08 | Multipart interrupted and retried | Failed part resumes, final size/hash match |
| T09 | Duplicate overwrite/rename/cancel | Unique name, correct replacement, no visible partial file |
| T10 | Parallel quota reservations | Cannot exceed configured accounting limit |
| T11 | Arbitrary key/uploadId/part sign and expired session | Denied, no URL minted |
| T12 | Replay staging URL after finalize | Published final key unchanged; cleanup tracked |
| T13 | Search lowercase/uppercase/substring/%/_ | Literal correct results, scoped, paginated |
| T14 | Delete file/temp empty bucket; protected/nonempty bucket | Correct provider/DB effects, 409 for protected/nonempty |
| T15 | R2 fails after DB pending; retry/reconcile | No false success, idempotent recovery |
| T16 | Preview/download/share expiry | Works when authorized; unsigned/expired URL denied |
| T17 | Redis unavailable and rate limit exceeded | Read fallback; sensitive 503; 429 Retry-After |
| T18 | Audit and cache after mutations | Durable redacted events, fresh counts |
| T19 | Public URL from separate device | Landing and demo access; persisted files |
| T20 | Mobile/keyboard/theme/language | No overflow, focus, labels and translated controls |
| T21 | CSRF, cross-folder IDOR, direct RLS writes | Rejected |
| T22 | Provider copy/cleanup failure and late PUT | No unsafe publication, accounting preserved |

Evidence: record test ID, date, environment, command, result, screenshot/path, failure notes; do not mark passed before execution. CI required `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm build`, `pnpm test:e2e`. Use GitHub Actions with frozen lockfile, cache pnpm, no secrets for PRs; upload test artifacts. Separate opt-in live smoke job. No fabricated screenshots.
