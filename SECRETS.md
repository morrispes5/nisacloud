# Credentials across environments

The public repo contains names and templates only. B2_ACCOUNT_ID, B2_APPLICATION_KEY_ID and B2_APPLICATION_KEY are configured in GitHub Actions Secrets and the original workstation's ignored .env.local. Never use these in routine CI. The [CI workflow](.github/workflows/ci.yml) uses disposable credentials and needs no production secrets. Keep it that way, including for pull requests.

GitHub Actions also holds NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. All eight repository secret names were verified on 2026-12-13. Exclude management tokens, database connection strings and seed logins. Rotate values separately in Vercel and GitHub when needed.

## Where to configure a value

| Consumer | Configuration |
|---|---|
| Trusted GitHub Actions release job | Use [GitHub Actions secrets](https://github.com/morrispes5/nisacloud/settings/secrets/actions) or protected production environment secrets. Prefer environment approval and minimal permissions. Only expose individual values to the trusted step that needs them. No production job exists yet. |
| Next.js deployed runtime | Configure required server variables separately in the approved hosting environment. Never pass privileged values into client bundles, preview builds from untrusted code, build logs or artifacts. |
| Local Codex / Claude Code | Use isolated local Supabase values in ignored .env.local or injected process variables. Never commit them. |
| Cloud Codex / Claude Code | Clone the same revision and run disposable tests. If authorized integration is necessary use a dedicated limited test environment and its own secure injection settings. A clone does not import Actions secrets. |

## Inventory

- Public configuration in [.env.example](.env.example) includes NEXT_PUBLIC_APP_URL (exact origin), NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. These may be Actions variables when needed.
- Server-only runtime values are SUPABASE_SECRET_KEY, UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Deployed login fails closed without the configured limiter. Never use a service key as a public key.
- R2 names in the template are historical placeholders. For B2, agree on the adapter before adding secrets. The disabled native management adapter reads B2_ACCOUNT_ID, B2_APPLICATION_KEY_ID and B2_APPLICATION_KEY. Both B2_ENABLE_MANAGEMENT and B2_ENABLE_DELETE default to false. Keep them disabled pending account verification and separate owner approval for isolated operations. An isolated B2 account has been authenticated. Deletion remains disabled. Separate management permissions from object access where possible. Never reuse personal master keys.
- SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_DEMO_EMAIL and SEED_DEMO_PASSWORD belong only to disposable seeding. The existing seed script rejects non-loopback hosts. Production users require a separate approved process. Never publish demo passwords.
- Limits and allowed origins are configuration. Do not weaken them for a quick demo.

## Adding real values later

An authorized maintainer can use the GitHub settings link above or run the following command from a trusted terminal with GitHub CLI installed and authenticated. Enter the value at the hidden prompt. Repeat only for required names.

```sh
gh secret set SUPABASE_SECRET_KEY --repo morrispes5/nisacloud
gh secret list --repo morrispes5/nisacloud
```

Verify presence by name. Never echo values, request them in chat, place them on a command line, or create a workflow to extract them. Rotate any exposed credential at the provider, update each authorized consumer and revoke the old value. Never share a GitHub token between accounts. See [GitHub secret usage](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) and [CLI reference](https://cli.github.com/manual/gh_secret_set).
## Phase 4 upload settings

B2_ENABLE_UPLOAD defaults to false. The server also requires B2_REGION (eu-central-003 for the approved account) plus the existing application key pair. Keep bucket management and deletion flags off. Enable uploads only in an approved environment with matching private bindings, trusted origin, complete migrations and CORS. Keep the ignored .env.uat-files directory, .env.uat-sessions.json, .env.b2-pg and .env.uat-import.sql out of Git. The original workstation holds these files. GitHub Actions secrets do not automatically configure development sessions or hosting.

## Phase 5 file link settings

B2_ENABLE_READ defaults to false. When true, the server signs GetObject URLs for ready files with the same B2_REGION and application key pair: 5 minutes for preview and download, 10 minutes for an admin share. The key needs read access to the private buckets. Responses override Content-Type, Content-Disposition and Cache-Control, which a live B2 check must confirm before the demo. Signed URLs are bearer credentials. Never log, cache, paste or store them.

B2_ENABLE_DELETE also gates file deletion (Phase 5). When true, and B2_ENABLE_UPLOAD plus the key pair are set, DELETE /api/v1/files/:id removes every version of the file's final object and any unfinished multipart upload for that key, then deletes the row and releases quota. If the provider step fails the row stays in `deleting` and POST /api/v1/operations/reconcile retries it. `{"dryRun": true}` lists pending operations without contacting the provider. The key needs deleteFiles and listFiles on the private buckets. Keep it false until a live check is approved.

Phase 6. The production variable list, what each comes from and the deployment order are in [DEPLOYMENT](spec/DEPLOYMENT.md#phase-6-runbook-b2-under-adr-10-and-adr-11). Check a filled env file offline with `node --env-file=<file> scripts/deploy-check.mjs`, which prints names only. Seed credentials and the import SQL never go to Vercel. `scripts/b2-cors.mjs` reads the private bindings file and the B2 key, so run it only on the original workstation, dry run first.

## Hosted demo handoff

Production is deployed at https://nisacloud.vercel.app. Server credentials are stored as sensitive Production variables in Vercel. The three browser settings are Config variables, and Preview gets no runtime secrets. On the original workstation, `.env.hosted` holds the Admin/Demo credentials and Supabase access, `.env.redis` holds the Redis connection, and the B2 key and bindings are ignored local files. The SQL import was applied once. Use the public deployment for verification and keep credentials out of logs, test evidence and Git. No Vercel PAT was needed for this deployment.
