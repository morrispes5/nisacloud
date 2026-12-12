# References and verification
Reviewed 2026-12-11; provider docs and pricing may change. Original exam PDF included locally.
- Exam PDF (private local reference), pp. 1–4.
- [Cloudflare R2 S3 compatibility](https://developers.cloudflare.com/r2/api/s3/api/) — bucket/object operations, unsupported ACLs, auto region.
- [R2 authentication](https://developers.cloudflare.com/r2/api/tokens/) — administrative credential permissions and activation requirement.
- [R2 pricing](https://developers.cloudflare.com/r2/pricing/) — Standard free allowance, billable overages.
- [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) — temporary bearer access.
- [R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/) — browser origin configuration.
- [R2 upload methods](https://developers.cloudflare.com/r2/objects/upload-objects/) — multipart and direct PUT.
- [Uppy R2 multipart guide](https://uppy.io/docs/guides/cloudflare-r2-s3-multipart/) and [AWS S3 plugin](https://uppy.io/docs/aws-s3/) — Uppy 6 signRequest.
- [Vercel Functions limits](https://vercel.com/docs/functions/limitations) and [platform limits](https://vercel.com/docs/limits) — standard payload and runtime limits.
- [Supabase pricing](https://supabase.com/pricing), [free project pausing](https://supabase.com/docs/guides/platform/free-project-pausing).
- [Upstash Redis pricing](https://upstash.com/pricing/redis).

Implementation agent must verify installed-version docs for Next.js, Supabase SSR/RLS, Uppy, AWS SDK, TanStack Query, next-intl, shadcn and Vercel runtime/Hobby eligibility. The kit is a design review, not a live compatibility test; unresolved provider details are explicit phase gates.

## Phase 1 interface references · 2026-12-13

The [NisaCloud playbook](NISACLOUD_PREMIUM_UI_UX.md) defines the visual direction. The login page uses the original 48 px mark, a 32 px header lockup, locally packaged Geist Sans, violet action tokens, and a restrained contour pattern. The following references informed specific choices.

- Use type weight, spacing and neutral surfaces to establish hierarchy. [Geist](https://vercel.com/geist/introduction) · [Linear design process](https://linear.app/now/how-we-redesigned-the-linear-ui)
- Keep labels visible, show validation near the affected field and provide an accessible password visibility toggle. [Carbon text inputs](https://carbondesignsystem.com/components/text-input/usage/)
- Keep keyboard focus visible and maintain the same interaction pattern for the primary action in both themes. [W3C focus guidance](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html) · [shadcn button](https://ui.shadcn.com/docs/components/base/button) · [Base UI button](https://base-ui.com/react/components/button)
- Route locales through Next.js Proxy and verify identity on the server with request-specific clients. [Next.js Proxy](https://nextjs.org/docs/app/api-reference/file-conventions/proxy) · [next-intl setup](https://next-intl.dev/docs/routing/setup) · [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/nextjs)
