# User journeys
## Visitor and demo
Landing → sign in → validate email/password → dashboard → choose bucket → folder → search filename → preview PDF/JPG or download → logout. Invalid credentials generic error; disabled account denied. Demo sees read-only banner and no mutation controls; direct REST mutations still 403. Locale/theme switches preserve current route and filters.

## Admin bucket and folder
Dashboard → Buckets → New bucket → input valid unique bucket name → confirm → pending indicator → actual R2 creation/CORS verified → ready. On error show retry/reconcile. Select bucket → New folder → parent breadcrumb → name → create → empty folder remains after refresh. Delete only a temporary empty bucket, type exact name, confirm; protected/nonempty buckets show clear reason and no destructive cascade.

## Upload
Open folder → drop or choose files → show validation and queue → reserve each file → conflict dialog overwrite/rename/cancel → Uppy direct upload → progress/retry/cancel → verify and promote → metadata ready → refresh list/stats/audit. On provider failure retain recovery state, explain retry, never show uploaded until verified. On navigation show active upload warning; reload loses local file handle; stale session can be cancelled/reconciled.

## Search and preview
Global search debounce → results by filename including breadcrumb and bucket → select result → preview drawer/modal or download. Empty search prompt and no-results state; clear resets; keyboard accessible. Expired preview link refreshed on user action. Share admin copies short-lived URL only after acknowledgement that anyone holding link can access until expiry.

## Delete and recover
Admin selects file → confirmation exact name → mark deleting → provider deletion → DB finalize → toast and refreshed stats. If deletion uncertain, show pending/error and operation retry; no fake success. Audit page shows timestamp/action/actor/result, never raw URL. Admin reconcile uses bounded dry-run review before destructive repair; unknown provider objects never deleted automatically.
