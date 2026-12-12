# NisaCloud

**[Resume here · MVP handoff](HANDOFF.md)** · [Full PRD](spec/PRD.md) · [Milestones](spec/TASKS.md) · [All specifications](spec/INDEX.md) · [Secrets](SECRETS.md)

<img src="public/brand/logo.png" alt="NisaCloud" width="72" height="72">

**Your academic space, organized.**

NisaCloud is a bilingual workspace for managing academic documents. The current build includes Indonesian and English sign-in, light and dark themes, a protected account view, and a PostgreSQL foundation for private document storage.

## Implementation

- Next.js App Router and TypeScript with Tailwind CSS, Geist and Base UI
- Supabase SSR authentication with Admin and read-only Demo profiles
- PostgreSQL migrations for role-based access, upload reservations, quota accounting and audit events
- Vitest and Playwright checks with a local Supabase workflow on GitHub Actions

The explorer reads authorized metadata. Cloud writes and deployment are pending.

## Local development

Use Node.js 24 and pnpm 11.25.0. Run `pnpm install --frozen-lockfile` and `pnpm dev`. The root opens a localized landing page. Use `/id/login` or `/en/login` to select a language explicitly.

For working accounts, start an isolated Supabase stack with `supabase start` from this directory. Windows requires a Docker-compatible runtime. The CLI applies the migrations in `supabase/migrations`. Copy `.env.example` to `.env.local` and set the app origin to the exact scheme, host, and port in the browser. Use the local API URL, publishable or anon key, and server secret or service role key from `supabase status`. Configure separate synthetic Admin and Demo email addresses and passwords of at least 12 characters. Run `pnpm seed:demo` and restart Next.js. The script only seeds loopback instances and preserves existing seed account passwords. Local Supabase disables public and anonymous signup.

Login uses an in-memory limiter on loopback during local development. Deployed environments require Upstash credentials. The service key is server-only. Keep seed credentials and generated local files out of Git.

## Checks

- Run `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, and `pnpm test:integration`. Regenerate TypeScript database definitions with `pnpm db:types` after migration changes.
- Run `pnpm exec playwright install chromium --only-shell`, `pnpm build`, and `pnpm test:e2e`. The browser suite starts the app on port 3147. It uses an isolated HTTP fixture on port 55491 by default. PostgreSQL tests apply the migrations in PGlite and exercise role policies with signed test claims.
- For the full local Supabase checks, export the local service values and seed variables in the test process, set `NISA_LOCAL_SUPABASE=1`, seed the accounts, then run the integration and browser suites. The [CI workflow](.github/workflows/ci.yml) uses ephemeral local credentials and a Supabase instance on port 54321.
