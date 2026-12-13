# Decision register — 59 user selections
Status: user selections locked; engineering resolutions explicitly identified below. Phase 1 implementation started on 2026-12-13.

| # | Decision | Final selection |
|---:|---|---|
| 1 | Framework | Next.js App Router |
| 2 | Language | TypeScript |
| 3 | Runtime | Node.js LTS |
| 4 | Package manager | pnpm |
| 5 | API | REST |
| 6 | Repository | Single modular full-stack |
| 7 | UI | shadcn/ui |
| 8 | CSS | Tailwind CSS |
| 9 | Typography | Geist |
| 10 | Icons | Lucide React |
| 11 | Animation | Motion |
| 12 | Theme | Light + Dark + System |
| 13 | Design | Modern minimal SaaS, Vercel/Linear inspired |
| 14 | Locale | English + Indonesia |
| 15 | Landing | Professional landing + dashboard |
| 16 | Responsive | Desktop/tablet/mobile |
| 17 | Database | Supabase PostgreSQL |
| 18 | Data layer | Supabase JS SDK + SQL migrations |
| 19 | Auth | Supabase Auth |
| 20 | Login | Email/password |
| 21 | Roles | Admin + read-only demo |
| 22 | Registration | No public registration |
| 23 | Storage | Backblaze B2 is the owner's first candidate for Phase 3 verification. See ADR-10. |
| 24 | Provider | Single + abstraction |
| 25 | Buckets | Five real buckets + dynamic creation |
| 26 | Access | Private + signed URLs |
| 27 | Folders | Database metadata + object path |
| 28 | Uploader | Uppy 6 + AWS S3 multipart (resolved from TUS) |
| 29 | Max file | 50 MB (50,000,000 bytes) |
| 30 | Formats | PDF DOCX XLSX JPG/JPEG |
| 31 | Duplicate | Ask overwrite or rename |
| 32 | Distributed cache | Upstash Redis |
| 33 | Server state | TanStack Query |
| 34 | Client state | Zustand |
| 35 | Rate limit | Upstash Ratelimit |
| 36 | Search | PostgreSQL filename search + TanStack Query |
| 37 | Sync | Query invalidation + background refetch |
| 38 | Explorer | Grid + List toggle |
| 39 | Preview | PDF/JPG; DOCX/XLSX download |
| 40 | Delete | Permanent + confirmation |
| 41 | Sharing | Temporary signed download link |
| 42 | Activity | Full application audit log |
| 43 | Analytics | Stats/charts/storage breakdown |
| 44 | Versioning | Not v1 |
| 45 | Quota | Global application quota |
| 46 | Download | Single file only |
| 47 | Hosting | Vercel |
| 48 | Domain | Free hosting subdomain |
| 49 | Budget | 100% free-tier target, conditional |
| 50 | CI/CD | GitHub Actions + automatic deployment |
| 51 | Monitoring | Provider logs only |
| 52 | Traffic analytics | None |
| 53 | Testing | Vitest + Playwright + integration |
| 54 | Quality | ESLint + Prettier |
| 55 | Agents | Codex + Claude Code |
| 56 | Workflow | Plan → phase implementation → test → commit |
| 57 | Docs | English |
| 58 | Report | Formal Indonesian |
| 59 | PRD depth | Exhaustive specification |

## Engineering resolutions and assumptions (not separate user selections)
- ADR-01: Replace TUS with Uppy 6 AWS S3 multipart because R2 is S3-compatible; avoid additional TUS service. 10 MiB threshold, 5 MiB parts, session resume not reload recovery; confirm exact plugin behavior with live isolated test.
- ADR-02: Direct-to-R2 binary, server JSON signing only because 50 MB exceeds standard function payload. Immutable final key via staging/copy protects against replay; verify source precondition or wait for expiry. SECURITY.md is authoritative for this stricter protocol; schema includes staging/final keys and accounting for both copies. For quota reserve 2× expected bytes for staging plus final; finalize release reservation, count final used and staging/old copies in cleanup until deleted, never undercount. All quota and storage implementations must follow this double-reservation rule.
- ADR-03: Public landing plus protected demo/admin; lecturer acceptance of authenticated demo is not explicitly specified; validate before submission. Admin-only share links and audit; demo can preview/download.
- ADR-04: Real bucket CRUD requires administrative R2 key; dedicated account, managed allowlist, mandatory five protected; delete empty temporary bucket only. No automatic recursive delete.
- ADR-05: Target Rp0 within free allowances. The owner permits R2 only if activation requires no payment method. Stop activation if any payment method is required, including a method already on file. Keep the 1 GiB accounting quota, 20 managed-bucket limit, bounded sessions, and rate limits. See the [Phase 0 storage alternatives](PHASE_0_REVIEW.md#storage-alternatives) if activation is blocked.
- ADR-06: Added next-intl, next-themes, TanStack Table, React Hook Form, Zod, Sonner, Recharts, AWS SDK and Supabase SSR as supporting libraries; version pinning after compatibility check; Node 24 LTS subject to Vercel runtime confirmation.
- ADR-07: Audit means durable application-level events, not complete provider-level data access audit; no file versioning, cross-reload resume, multi-file ZIP, malware scanner or public registration.
- ADR-08: Supabase free pausing, provider failure, and cross-service consistency require explicit manual recovery. No scheduled paid infrastructure. Provider credentials, real integration tests, actual deployment and screenshots pending.
- ADR-09: Use exact uploaded logo and brand JPG; palette is approved concept values, additional semantic contrast colors are design defaults. Technical docs English, academic report Indonesian.

- ADR-10 (owner direction, 2026-12-13). Evaluate Backblaze B2 first during Phase 3. Cancel onboarding as soon as any payment method is requested, including an existing payment method or a verification charge. Keep all storage credentials and provider checks out of Phase 1. Before accepting B2, verify the five exact private bucket names, isolated bucket management, CORS with the intended origins, the Uppy 6 signing contract, and cleanup of previous versions. The original R2-specific PRD and security constraints remain the comparison baseline. Record the result and resolve any conflict before switching the implementation. [Evaluation notes](PHASE_0_REVIEW.md#storage-alternatives)

- ADR-11 (owner approval, 2026-12-13). All five required literal names returned duplicate_bucket_name on B2. Retain each exact logical name and append the same random -nc- plus eight lowercase hexadecimal characters to the B2 name only. Resolve through server-side metadata and the existing ownership marker. Never adopt unrecognized buckets. Document this distinction in the report and verify lecturer acceptance. Permission covered these five private buckets, an application key and CORS, without any payment method.
