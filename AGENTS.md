# Agent instructions — NisaCloud

## GitHub continuity

The owner requests ongoing GitHub documentation. At every meaningful milestone or blocker, update HANDOFF.md and spec/TASKS.md immediately, while the session is active. Include the tested revision, results, outstanding work and first safe next action. Record partial work honestly and flag anything still local. Commit and push the reviewed, sanitized handoff to the project repository and verify the remote commit. Keep unrelated edits out. This authorization covers documentation only. Respect the existing scope for code pushes and live resources. Never include keys, private mappings, screenshots with personal details or raw logs.

Start with [HANDOFF.md](HANDOFF.md) and [spec/INDEX.md](spec/INDEX.md). The shared source of project state is spec/TASKS.md. The original private kit in docs/ may be absent or stale. Prioritize the five weighted exam outcomes. Follow ADR-10 for storage.

Read spec/PRD.md, spec/DECISIONS.md, spec/ARCHITECTURE.md, spec/SECURITY.md, spec/UAS_REQUIREMENTS.md, spec/TASKS.md and relevant subsystem specs before editing. Original exam PDF controls grading; DECISIONS controls approved technical resolutions; PRD controls product scope; subsystem specs refine it. If conflict remains, record it and stop that operation rather than silently changing scope.

- Work one phase at a time: inspect repository and installed versions; propose plan; implement smallest coherent slice; run lint/typecheck/tests/build as appropriate; update TASKS with evidence; commit only when permitted. Never push without permission. Do not overwrite unrelated changes.
- Single Next.js App Router repository, Node runtime for REST handlers, strict TypeScript, pnpm lockfile; use server-only service modules. No alternate frameworks/providers, TUS service, public registration, or fake cloud implementations in production.
- Verify official API docs against installed major versions; Uppy 6 signRequest is the chosen contract. No legacy Uppy callbacks. Pin compatible versions and document them. Never invent commands/results.
- Authorization on every server request; deny demo mutations; use scoped queries, RLS, server-only secrets; no raw object keys or arbitrary S3 signing from clients. Never bypass quota, validation, or audit rules.
- Never run destructive migrations, deploy, create billable resources, or delete actual cloud buckets without explicit owner approval. Use mocks/local DB for routine CI and dedicated isolated cloud resources only for opt-in integration tests.
- Preserve original brand files. Implement bilingual labels, keyboard accessibility and mobile layout. Do not add unrelated features.
- Capture exact test outcomes and blockers; mark incomplete work honestly. No fake screenshots, deployment URLs, or academic evidence. Write technical docs in English; report in formal Indonesian.
