> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# Locked technology stack
| Layer | Selection |
|---|---|
| App | Next.js App Router, React, strict TypeScript, Node.js 24 LTS (verify host support) |
| Tooling | pnpm, ESLint, Prettier, Git, GitHub |
| API | REST Route Handlers, Node runtime, Zod validation |
| UI | shadcn/ui, Tailwind CSS, Geist, Lucide React, Motion, next-themes, next-intl |
| Client | TanStack Query, Zustand, TanStack Table, React Hook Form, Sonner, Recharts |
| Preview | Native browser PDF/JPEG viewer, safe sandbox/attachment fallback |
| Auth/DB | Supabase Auth, @supabase/ssr, @supabase/supabase-js, SQL migrations/RPC, no ORM |
| Object storage | Cloudflare R2 Standard, AWS SDK v3 client-s3 and s3-request-presigner |
| Upload | Uppy 6 @uppy/core, @uppy/aws-s3 signRequest, custom shadcn upload UI |
| Cache | @upstash/redis, @upstash/ratelimit |
| Tests | Vitest, Playwright, isolated integration tests |
| Hosting | Vercel Hobby, free vercel.app subdomain, GitHub Actions |

Use stable compatible releases, inspect peer deps before installation, commit exact lockfile and package manager version, set engines, avoid canary/beta. Uppy packages must share compatible major version 6. No TUS or Companion. Use current Next.js scaffolding conventions; auth proxy/middleware filename depends on installed version. Validate Vercel Node runtime choice at setup. Install dependencies per phase only. No analytics SDK, Sentry, alternate DB, ORM or second storage provider. Added supporting libraries are engineering decisions, not exam requirements.
