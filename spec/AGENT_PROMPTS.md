> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# Agent kickoff and phase prompts
## First message (copy into Codex or Claude Code)
> You are the implementation engineer for NisaCloud. Read AGENTS.md, CLAUDE.md, docs/PRD.md, docs/DECISIONS.md, docs/ARCHITECTURE.md, docs/SECURITY.md, docs/UAS_REQUIREMENTS.md and docs/TASKS.md. Inspect the repository and original brand assets. This is a specification-only kit, not an implemented project. First produce a concise Phase 0/1 plan, identify version/API/billing blockers and validate the Uppy 6 + R2 signing contract using official sources. Do not provision cloud resources, deploy, delete files, or incur costs without my approval. Implement only the approved phase; use strict TypeScript, pnpm, Next.js App Router, REST, shadcn, Supabase DB/Auth, R2, Upstash. Preserve all UAS requirements. Run checks, record real results, update TASKS and propose a commit. Never fabricate evidence or expose credentials.

## Follow-up phase prompts
- Phase 1: Implement scaffold, local migrations/RLS, auth and CI. Validate role matrix. Stop before cloud provisioning.
- Phase 2: Build accessible branded EN/ID landing/dashboard and explorer shell; use fixture data only in isolated development/test mode. Preserve original assets.
- Phase 3: Implement R2 provider adapter and managed lifecycle plus folder metadata, quotas and operation journal. Ask before real provider integration tests.
- Phase 4: Validate Uppy 6 signRequest and R2 multipart contract, immutable promotion and replay defenses first. Implement direct uploads and tests; no TUS or binary Vercel proxy.
- Phase 5: Implement search, download/preview/share, delete, audit, stats and cache; test server authorization and provider failures.
- Phase 6: Run all tests, list failures truthfully, obtain approval for deployment and live provider smoke. Verify real public URL and free-tier usage.
- Phase 7: Gather actual screenshots and create formal Indonesian report, source ZIP, and mapping. No invented evidence.

## Handoff format
Phase / completed tasks / changed files / exact commands and results / evidence / blockers / decisions / next phase. Include proposed commit message. Update docs/DECISIONS only with explicit owner approval for scope changes.
