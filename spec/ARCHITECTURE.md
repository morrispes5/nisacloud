> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# Architecture
```mermaid
flowchart TD
 B[Browser: React + Uppy] --> A[Next.js REST on Vercel]
 A --> S[Supabase Auth]
 A --> D[PostgreSQL metadata and audit]
 A --> C[Upstash Redis cache and limits]
 A --> R[Cloudflare R2 private buckets]
 B -. signed binary requests .-> R
```
Control plane: API validates identity, RBAC, names, quota, operations and signs R2 requests. Data plane: browser sends binary directly to R2. DB authoritative for app metadata/permissions; R2 authoritative for object bytes; cache disposable. No cross-service atomic transaction: durable pending/ready/deleting/error states, idempotency keys, compensation and reconciliation. Never treat provider list as authorization source.

## Repository target
```text
src/app/[locale]/(public)/
src/app/[locale]/(auth)/
src/app/[locale]/(dashboard)/
src/app/api/v1/
src/components/{ui,layout,storage,dashboard}/
src/features/{auth,buckets,folders,files,uploads,search,audit}/
src/lib/{supabase,storage,cache,security,validation}/
src/server/{services,repositories,operations}/
src/messages/{en,id}.json
supabase/migrations/
scripts/{seed,reconcile}/
tests/{unit,integration,e2e}/
```
Route handlers parse/auth/rate limit/call services/serialize; business logic in services; repositories use Supabase SDK/RPC; server-only R2 adapter; no direct browser DB writes. User client for auth/RLS reads; privileged server client only after validated role; DB RPC controls atomic mutation transitions. Auth cookie refresh via supported Supabase SSR integration; locale middleware must not rewrite API paths.

## Consistency
DB reservation before signing; file metadata published only after verified staging-to-immutable-final promotion and transactional finalize. Overwrite uses new immutable object key, swaps metadata atomically, then deletes prior bytes with durable cleanup record. Deletion sets state first, performs R2 operation, finalizes DB and audit. Failed or uncertain operations remain recoverable; reconciliation script runs manually/at admin request in bounded batches; never delete unmanaged objects automatically. Cache invalidation occurs after successful commit. Log request IDs, not URLs/secrets.
