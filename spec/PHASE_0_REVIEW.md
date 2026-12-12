> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# Phase 0 review

**Reviewed on 2026-12-11.** P0-01 and P0-02 are complete. The owner approved R2 as the first choice conditional on activation without a payment method and confirmed the live demonstration plan. Published Cloudflare terms block R2 activation under that condition. This phase consisted of local setup, source review, and checks against public documentation.

## Exam and product decisions

Reviewed all four pages of the original exam (private local reference) and checked them against the [PRD](PRD.md), [decision register](DECISIONS.md), [traceability matrix](UAS_REQUIREMENTS.md), and [acceptance criteria](ACCEPTANCE_CRITERIA.md). The weighted tasks match the matrix.

| Exam task | Weight | NisaCloud evidence to collect |
| --- | ---: | --- |
| Create five named buckets | 15% | App and R2 listing for `bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, and `bucket-arsip` |
| Create appropriate folders in each bucket | 20% | Folder structure across all five buckets, including the academic and lecturer examples |
| Upload at least three files per bucket | 15% | At least 15 valid synthetic PDF, DOCX, XLSX, or JPG files in suitable folders, with a live upload through the UI |
| Implement and test filename search | 20% | Search for an uploaded filename with a matching result and verify the empty result state |
| Deploy to a publicly reachable cloud URL | 30% | Public HTTPS URL, deployment status, and an access check from a second device |

Page 2 also describes removing unnecessary buckets. The kit covers this with the creation and deletion of a separate empty demonstration bucket. Page 3 calls for a source ZIP and a PDF report with an architecture flow, implementation explanations, and actual screenshots for regular CK/CS classes. Vercel is listed as a deployment option. The exam calls for public web access. The owner plans to demonstrate the authenticated workflows directly to the lecturer.

The locked architecture remains Next.js on Vercel, Supabase Auth and PostgreSQL for metadata and access control, private Cloudflare R2 for object bytes, and Upstash for cache and rate limits. Uppy sends binary uploads directly to R2. The 50,000,000-byte upload demonstration, physical R2 buckets, and private object access are project decisions recorded in the kit. [Architecture](ARCHITECTURE.md) · [Storage contract](STORAGE_SPEC.md) · [Security](SECURITY.md)

## Local toolchain and import evidence

| Check | Result |
| --- | --- |
| `node --version` | `v24.11.0` |
| `pnpm --version` | `11.25.0` |
| `git --version` | `2.51.0.windows.1` |
| `git init --initial-branch=main` and `git status --short --branch` | Local repository initialized with an unborn `main`. No commits or remotes configured. |
| PowerShell ZIP extraction and SHA-256 comparison | All 29 extracted files matched their corresponding ZIP entries before the documentation updates below. |
| Google Drive raw download and `Get-FileHash -Algorithm SHA256` | [UI/UX playbook](NISACLOUD_PREMIUM_UI_UX.md), 37,788 bytes, SHA-256 `8c04c941de821efc83f4d75f3741fd736aa79613cc83c2840c621c570f33ed08`. |
| `pdfinfo` and `pdftoppm` | Exam PDF contained four pages. Rendered and visually reviewed all four. |

There is no application manifest or lockfile at this stage. The versions above describe the development host. Pin the compatible dependencies and package manager during Phase 1 and confirm the build uses the intended versions. App lint, type checks, builds, and service integration tests are tied to later roadmap gates.

## Brand and interface

| Asset | Inspection | SHA-256 |
| --- | --- | --- |
| [logo.png](../public/brand/logo.png) | Valid 223 × 223 PNG. Visually checked the original white cloud-and-N mark. Use this file for the application identity. | `c4aa1edf83ac4f200e133245e4c8eb0194f79b01e0146d0ab6d8ec82f8eda012` |
| brand-reference.jpg (private local reference) | The original bytes identify a 1536 × 1479 WebP despite the `.jpg` suffix. A temporary preview with a `.webp` suffix decoded successfully. The kit original is preserved as a visual reference. | `4ee8464d9e88590edad8ecf4eab1dacf13a65608bb01910f843ad491bde4827d` |
| Exam PDF (private local reference) | The four source pages were readable. | `31b6c66d843dcfe2ac645e067bf043898c3a1b1a92517169c542d7607af3c09a` |

Use the playbook's Quiet Violet direction and proposed semantic colors with the [design system](DESIGN_SYSTEM.md) and [screen specification](UI_SPEC.md). Start Phase 1 with Geist, shared light and dark CSS tokens, system theme, EN/ID routing, and one compatible set of shadcn primitives. The next visual review should cover contrast and focus in both themes, longer Indonesian labels, keyboard navigation, and mobile touch targets. Phase 2 should validate the workspace shell and the proposed list-first explorer with the existing grid toggle. Reference layouts inform hierarchy and density. Use NisaCloud's own components, content, and assets. Verify upload queue, retry, and finalized states against the application lifecycle as those integrations land. [UI/UX playbook](NISACLOUD_PREMIUM_UI_UX.md)

Recomputed the playbook's opaque color pairs. The primary action pairs reach 7.90:1 in light mode and 9.39:1 in dark mode. White text on the brand indigo and violet reaches 4.47:1 and 4.23:1 respectively, below the 4.5:1 target for normal text. Keep these accent colors in the appropriate roles and verify the rendered interaction states.

## Official documentation checks

| Area | Documented result and remaining verification |
| --- | --- |
| Next.js, Node.js, pnpm | Next.js documents Node 20.9 as its minimum. Node 24 is an LTS line and Vercel supports 24.x. Vercel lists pnpm 11 support and documents Corepack for a pinned package-manager version. Check the lockfile and actual build logs after scaffolding. [Next.js](https://nextjs.org/docs/app/getting-started/installation) · [Node.js releases](https://nodejs.org/en/about/previous-releases) · [Vercel runtimes](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) · [Vercel package managers](https://vercel.com/docs/package-managers) |
| Vercel upload size and eligibility | The default request limit is 4.5 MB. The documented 20 MiB beta is also smaller than the project's 50,000,000-byte upload. Keep browser-to-R2 transfer with JSON control requests. Confirm the intended account and use meet Hobby terms before applying deployment settings. [Function limits](https://vercel.com/docs/functions/limitations) · [Hobby terms](https://vercel.com/legal/terms) |
| R2 and AWS SDK | The S3 compatibility table lists bucket operations and source ETag conditions for `CopyObject`. Cloudflare documents account-level Admin Read & Write permissions for dynamic bucket operations. Verify the conditional copy with the installed client and an isolated R2 bucket before approving immutable promotion. [R2 S3 operations](https://developers.cloudflare.com/r2/api/s3/api/) · [R2 tokens](https://developers.cloudflare.com/r2/api/tokens/) · [AWS SDK v3](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/javascript_s3_code_examples.html) |
| Uppy 6 and browser uploads | The official S3 plugin documents `signRequest`, the six operation shapes, optional response headers and canonical object keys, and separate controls for the multipart threshold and part size. Carry the kit's 10 MiB threshold and 5 MiB parts into the Phase 4 spike. Verify preflight and exposed `ETag` from exact origins, signed request headers and checksums, upload ID binding, completion XML, expected part lengths, abort, and replay isolation against R2. [Uppy AWS S3](https://uppy.io/docs/aws-s3/) · [Uppy R2 guide](https://uppy.io/docs/guides/cloudflare-r2-s3-multipart/) · [R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/) · [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) |
| Supabase and frontend | Reviewed SSR client setup and Postgres RLS. Test server-side identity, role enforcement, and RLS locally once migrations and auth exist. For the fresh UI scaffold, evaluate shadcn's Base UI default against the pinned dependencies and test focus behavior before generating components. Check next-intl route handling and TanStack Query integration against the versions selected for their phases. [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/nextjs) · [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [shadcn default](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default) · [shadcn theming](https://ui.shadcn.com/docs/theming) · [next-intl](https://next-intl.dev/docs/getting-started/app-router) · [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr) |

## Billing and owner decisions

1. **R2 account and billing.** Use a dedicated Cloudflare account with R2 Standard only if activation proceeds without any payment method. Stop activation if Cloudflare requires adding or using any payment method, including one already on file. Cloudflare currently documents subscription checkout and a valid payment method for activation, so activation was skipped. The published allowance is 10 GB-months of storage, 1 million Class A requests and 10 million Class B requests per month, with free internet egress. Overages can be billed. The kit specifies a 1 GiB accounting quota, 20 managed buckets, bounded upload sessions, and rate limits. [R2 setup](https://developers.cloudflare.com/r2/get-started/) · [R2 pricing](https://developers.cloudflare.com/r2/pricing/) · [Cloudflare billing policy](https://developers.cloudflare.com/billing/understand/billing-policy/)
2. **Other services.** Plan for Supabase Free, Upstash Redis Free, and eligible Vercel Hobby hosting. Supabase lists a 500 MB database allowance and pausing after one inactive week. Upstash lists 250 MB and 500,000 commands per month. Check current quotas and account eligibility before provisioning and before the demonstration. [Supabase pricing](https://supabase.com/pricing) · [Upstash pricing](https://upstash.com/pricing/redis) · [Vercel Hobby](https://vercel.com/docs/plans/hobby)
3. **Lecturer demonstration.** The owner confirmed a live demonstration and asked to be able to exercise both roles. Prepare two separate accounts for the owner at the relevant phase. Use Admin for create, upload, and delete, and Demo for read-only browsing, search, preview, and download. Keep the landing URL public and management operations authenticated. The owner confirmed the presentation format. Independent lecturer acceptance has not been reported. [UAS traceability](UAS_REQUIREMENTS.md) · [Roadmap](ROADMAP.md)

## Storage alternatives

Keep the PRD and its UAS evidence requirements as the acceptance criteria for any proposed replacement. Reuse the existing server-side S3 boundary, AWS SDK v3, and Uppy 6 `signRequest` design. Keep the original five exact private bucket names, app-driven list/create/delete, the 50,000,000-byte direct upload, and the Admin and Demo roles. Record an approved provider decision before changes to storage implementation or provisioning.

| Option | Fit and open checks |
| --- | --- |
| Backblaze B2 private buckets | Preferred cloud candidate. B2 advertises S3 signup without a credit card, and its payment-history requirement is documented for public buckets. Its S3 APIs cover bucket lifecycle, CORS configuration, and multipart operations. Bucket names are globally unique, so verify all five exact names in an isolated account before choosing B2. Verify exact-origin CORS and exposed `ETag` for browser signing, safe staged copy with a source condition or the existing expiry-and-reverification path, and permanent deletion including old versions. Confirm the private account flow requires no payment method. [S3 signup](https://www.backblaze.com/sign-up/s3) · [Integration guide](https://www.backblaze.com/docs/en/cloud-storage-get-started-with-a-backblaze-integration) · [Bucket names](https://www.backblaze.com/docs/cloud-storage-buckets) · [S3 capabilities](https://www.backblaze.com/docs/cloud-storage-s3-compatible-app-keys) · [Lifecycle rules](https://www.backblaze.com/docs/cloud-storage-lifecycle-rules) |
| Supabase Storage Free | Candidate using the Supabase service already in the plan. Its S3 API documents bucket lifecycle, presigning, multipart upload, and conditional copy. It omits S3 bucket CORS operations, so first verify that the hosted endpoint can meet the current exact-origin CORS contract and expose `ETag` to the browser. Check that its published 1 GB storage allowance and 50 MB upload limit support the 1 GiB app accounting policy, including staging, cleanup and the boundary-size test. [S3 compatibility](https://supabase.com/docs/guides/storage/s3/compatibility) · [Storage allowance](https://supabase.com/docs/guides/storage/pricing) · [Upload limits](https://supabase.com/docs/guides/storage/uploads/file-limits) |

Phase 1 scaffold, CI, theme, locale, and local Supabase Auth/RLS work can proceed with the existing scope. Confirm the provider before the live bucket and upload checks in Phases 3 and 4. Cloudflare's local R2 simulation can support development checks through its experimental S3-compatible endpoint. Public deployment and UAS storage evidence require a real cloud service. [Cloudflare local R2](https://developers.cloudflare.com/r2/local-development/) · [Backlog](TASKS.md)
