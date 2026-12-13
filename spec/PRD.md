> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

> Current naming exception (ADR-11). Use five private B2 buckets with one common physical suffix. Keep exact exam names in the app. The owner approved the exception. Lecturer acceptance remains unconfirmed.

# NisaCloud — Master Product Requirements Document
![NisaCloud](../public/brand/logo.png)
**Your academic space, organized.**
Version 1.0 | 2026-12-11 | Requirements baseline. See [handoff](../HANDOFF.md) for current progress and MVP priorities.

## 1. Product definition
A single-workspace academic document management application that demonstrates real cloud object storage. Educational institutions need centralized organization of student, lecturer, course, administrative and archival documents instead of isolated local computers. NisaCloud is a public HTTPS web application with protected management features, not a generic consumer drive or an institutional production system.

## 2. Objectives and measures
- Satisfy all five weighted UAS requirements (100% rubric coverage, not a guarantee of marks).
- Create five actual private R2 buckets with exact mandated names, folders and at least three valid sample files per bucket; demonstrate create/delete on a separate temporary bucket.
- Demonstrate public URL access from another device, persistence across sessions and a real 50 MB direct upload without routing bytes through Vercel.
- Deliver frontend/backend/config ZIP and Indonesian PDF report with architecture, explanations and real evidence. Source: exam PDF pp. 2–3.
- Target Rp0 monthly under free allowances; never assume guaranteed zero charges.

## 3. Actors
Visitor: landing and login. Admin (Nisa): full workspace management, signed sharing, audit access. Demo (lecturer): authenticated read-only browsing, searching, previewing and downloading; no creating links intended for sharing or viewing audit logs. No self-registration. Owner supplies demo credentials privately; admin performs graded write demonstrations. No real student data.

## 4. Functional requirements
| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Public branded landing, email/password login, logout, protected dashboard | P0 |
| FR-02 | Real R2 bucket list/create/delete; exact five seed names; protect mandatory buckets from deletion; demonstrate with temporary bucket | P0 |
| FR-03 | Create nested virtual folders persisted in PostgreSQL including empty folders; browse with breadcrumbs | P0 |
| FR-04 | Multi-file drag/drop and picker, progress, retry and multipart resumability; 50,000,000-byte per-file cap; PDF DOCX XLSX JPG/JPEG only | P0 |
| FR-05 | Filename substring search across workspace or selected bucket; case-insensitive, paginated and scoped | P0 |
| FR-06 | Public Vercel deployment, no localhost-only storage | P0 |
| FR-07 | Grid/list toggle, folder navigation, sort, empty/loading/error states | P1 |
| FR-08 | PDF/JPG preview; single-file download; DOCX/XLSX download only | P1 |
| FR-09 | Admin permanent file deletion with confirmation; overwrite or rename conflict dialog; no version history | P1 |
| FR-10 | Admin temporary bearer signed link, expiry shown, no public bucket | P1 |
| FR-11 | Dashboard live-derived bucket/file counts, usage, per-bucket breakdown and charts | P1 |
| FR-12 | Durable append-only application audit for authenticated actions and denied mutations | P1 |
| FR-13 | EN/ID language switcher, light/dark/system, desktop/tablet/mobile accessibility | P1 |
| FR-14 | Global quota with reservations and bounded upload sessions; rate limit and recover failed operations | P0 |

## 5. Nonfunctional requirements
Private R2 Standard buckets, no public r2.dev URLs. Server-side authorization, RLS, strict input validation, signed URL scoping, no sensitive logging, CSRF protection for cookie mutations. Metadata and files remain consistent through durable operation states and reconciliation. All primary workflows keyboard accessible, visible focus, reduced motion, WCAG AA contrast target. Paginate at 25 items, max 100; debounce search 300 ms. Aim for usable dashboard within 3 seconds on ordinary broadband (measure, not guarantee). Avoid background polling when hidden. 1 GiB global app quota, 20 managed buckets maximum, 50 MB file max. No uptime/SLA promise on free tiers.

## 6. Scope boundaries
No public signup, paid plans, collaboration, version history, bulk download, full-text contents indexing, malware-scanning infrastructure, multi-tenancy, alternate storage adapter implementation, Redis as authoritative data store, TUS server or public bucket. Preview only synthetic trusted docs; use safe delivery and disclose no antivirus guarantee. Audit captures application operations, not every direct signed URL access.

## 7. Architecture and implementation contracts
Next.js + TypeScript + pnpm + Node LTS, REST Route Handlers, shadcn/ui, Tailwind, Geist, Motion, Lucide, TanStack Query, Zustand; Supabase Auth/PostgreSQL; R2 via AWS SDK v3; Uppy 6 AWS S3 multipart signing; Upstash Redis and Ratelimit; Vercel Hobby + GitHub Actions. See linked contracts: [architecture](ARCHITECTURE.md), [database](DATABASE_SCHEMA.md), [storage](STORAGE_SPEC.md), [API](API_SPEC.md), [security](SECURITY.md), [cache](CACHE_STRATEGY.md), [design](DESIGN_SYSTEM.md), [UI](UI_SPEC.md), [flows](USER_FLOWS.md). Exact user choices and resolutions: [decisions](DECISIONS.md).

## 8. Delivery and release
P0 before P1; all selected P1 features required for final v1 unless owner approves deferral. Phase gates in [roadmap](ROADMAP.md). Release only after [acceptance](ACCEPTANCE_CRITERIA.md), [testing](TESTING.md) and [exam traceability](UAS_REQUIREMENTS.md) pass with evidence. [Deployment](DEPLOYMENT.md) documents manual account/billing actions. [Report guide](REPORT_GUIDE.md) is a template, not a completed report.

## 9. Risks and assumptions
R2 activation/billing approval, provider availability and credentials are external blockers. Supabase free inactivity pausing requires pre-demo check. Signed URLs are bearer credentials until expiry; cannot promise instant revocation or complete download audit. S3 direct upload may accept bytes beyond intended limits unless signed length constraints are supported/enforced; verify actual bytes, restrict signing and clean invalid objects. Multipart interrupted session resume is required within active session; cross-reload recovery is not promised. Verify Uppy 6/R2 contract with isolated integration tests. No cloud account provisioned, code generated, or tests executed by this kit.
