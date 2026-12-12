> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# REST API contract v1
Base `/api/v1`, JSON UTF-8 except direct provider data plane. Auth via Supabase SSR cookies; validate user and active profile on server. Require same-origin mutation requests and CSRF protection; no wildcard CORS on app API. Server-only Node runtime. Zod strict schemas, UUID IDs, UTC ISO dates, byte counts integer. All auth responses `Cache-Control: private, no-store`. Limit JSON request body 64 KiB. Request IDs generated server-side. List pagination `limit` default 25 max 100, opaque cursor based on deterministic sort + id; allowlisted sort fields. Successful shape `{data, meta?:{nextCursor,requestId}}`; error `{error:{code,message,requestId,fieldErrors?}}`. Uppy signer response is exception: exact installed plugin `{url,key?}` shape, not enveloped. Do not return provider internals.

| Method/path | Actor | Request | Success |
|---|---|---|---|
| POST /auth/login | visitor | email,password | 200 session via cookies |
| POST /auth/logout | signed in | empty | 204 clear session |
| GET /me | signed in | none | 200 id,displayName,role |
| GET /stats | admin/demo | none | 200 counts,bytes,quota,breakdown |
| GET /buckets | admin/demo | cursor,limit | 200 bucket DTO list |
| POST /buckets | admin | name,description?, Idempotency-Key | 201 ready or 202 pending operation |
| DELETE /buckets/:id | admin | confirmation name, Idempotency-Key | 204 or 202; 409 nonempty/protected |
| GET /buckets/:id/children | admin/demo | folderId?,cursor,limit,sort | 200 folder/file DTOs + breadcrumb |
| POST /buckets/:id/folders | admin | parentId?,name, Idempotency-Key | 201 folder |
| DELETE /folders/:id | admin | confirmation, Idempotency-Key | 204 only empty |
| GET /files | admin/demo | bucketId?,folderId?,cursor,limit,sort | 200 file DTO list |
| GET /search | admin/demo | q,bucketId?,cursor,limit | 200 matching file DTO + location |
| GET /files/:id | admin/demo | none | 200 file metadata |
| POST /uploads | admin | bucketId,folderId?,name,sizeBytes,mimeType,conflictAction?,overwriteFileId?, Idempotency-Key | 201 sessionId,key,expiry,mode |
| POST /uploads/:id/sign | admin | Uppy method,key,uploadId?,partNumber?,contentType? | 200 plugin sign response |
| POST /uploads/:id/bind | admin | uploadId | 200 verified binding |
| POST /uploads/:id/finalize | admin | empty | 200 file DTO or 202 verifying |
| DELETE /uploads/:id | admin | empty | 204 or 202 cleanup |
| GET /uploads/:id | admin owner | none | 200 state and expiry |
| POST /files/:id/link | admin/demo | purpose preview/download | 200 url,expiresAt |
| POST /files/:id/share | admin | empty | 200 url,expiresAt |
| DELETE /files/:id | admin | confirmation name, Idempotency-Key | 204 or 202 |
| GET /audit | admin | cursor,limit,action?,outcome? | 200 redacted entries |
| GET /operations/:id | admin owner | none | 200 state, safe error |
| POST /operations/reconcile | admin | bounded batch limit <=20 | 200 summary or 202 |
| GET /health | visitor | none | 200 app availability only; no dependency secrets |

Bucket DTO `{id,name,description,required,state,fileCount,sizeBytes,createdAt}`; folder DTO `{id,bucketId,parentId,name,createdAt}`; file DTO `{id,bucketId,folderId,name,sizeBytes,mimeType,createdAt,updatedAt}`. Object key only in authenticated upload session contract. Search matches literal substring, q 1–128 chars, empty query returns no search results. Conflict 409 `NAME_CONFLICT` with allowed overwrite/rename and existing file ID; rename suggested suffix, server validates re-reservation. No write based solely on UI role.

Error codes: 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 403 FORBIDDEN/CSRF, 404 NOT_FOUND, 409 NAME_CONFLICT/BUCKET_NOT_EMPTY/PROTECTED_BUCKET/ACTIVE_UPLOAD/STATE_CONFLICT, 413 FILE_TOO_LARGE, 422 INVALID_FILE/QUOTA_EXCEEDED, 429 RATE_LIMITED, 503 PROVIDER_UNAVAILABLE, 500 INTERNAL. For inaccessible records return 404 to limit enumeration. Idempotency key scoped actor+operation; same key/different payload returns 409; persistent operation status supports retry. Do not put passwords or presigned URLs in logs. Test each endpoint authorization and invalid states.
