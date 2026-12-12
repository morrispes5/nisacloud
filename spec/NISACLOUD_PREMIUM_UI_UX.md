# NisaCloud — Premium UI/UX & Anti-Slop Playbook

**Version:** 1.0 · Research reviewed 2026-12-11 · **Placement:** `docs/NISACLOUD_PREMIUM_UI_UX.md`

**Audience:** Codex, Claude Code, and the human product owner. **Status:** supplemental design specification; implementation and visual approval pending. This is a single repository guidance document, not an installable agent skill or an alternative PRD.

![Approved NisaCloud logo](../public/brand/logo.png)

**Your academic space, organized.**

> Design thesis: a calm, precise academic workspace. Premium means clear hierarchy, confident typography, predictable interactions, accessible controls, and trustworthy feedback — not expensive effects or a large collection of UI components.

## 1. Read this first: authority and scope

Read `../AGENTS.md`, `PRD.md`, `DECISIONS.md`, `DESIGN_SYSTEM.md`, `UI_SPEC.md`, `USER_FLOWS.md`, `SECURITY.md`, `STORAGE_SPEC.md`, `UAS_REQUIREMENTS.md`, `ROADMAP.md` and `ACCEPTANCE_CRITERIA.md`. This playbook refines visual composition and review gates; it does not override technical contracts, security rules, approved features or the UAS rubric. If a conflict is discovered, report it and propose a resolution before implementation.

- Preserve the existing Next.js App Router / TypeScript / pnpm / shadcn/ui / Tailwind CSS / Geist / Lucide / Motion stack. Keep Supabase, Cloudflare R2 and Upstash as specified. No new UI framework, paid design tools, extra cloud service or external MCP is required.
- Preserve all eight phases (0–7), both languages, light/dark/system themes, responsive support, existing user roles, exact required bucket names and the five graded tasks. Do not add product features just because a reference has them.
- Build the graded journey before cosmetic extras: sign in → open or create bucket → create folder → upload → verify → search → public deployment. The UI must not obstruct these tasks.
- All mock screens are development/test-only and visibly marked as prototypes when shown. Never ship mock storage stats or present a visual prototype as real evidence of cloud integration.
- The original ZIP is unchanged. Add this file manually; tell the coding agent to read it explicitly in its first prompt. Reading a Markdown file alone does not install a skill or guarantee adherence.

## 2. Research: what to borrow from excellent products

Use references for principles and interaction patterns, not brand imitation. The dates below distinguish 2026 updates from living documentation. All links were reviewed on 2026-12-11; availability and free access may change. The prescriptions in sections 3–10 are NisaCloud-specific design decisions, not rules claimed to be issued by these brands.

| Source | Pattern worth studying | NisaCloud translation |
|---|---|---|
| [Linear — March 12, 2026 design refresh](https://linear.app/now/behind-the-latest-design-refresh) | Less visual competition; consistent placement of location and view controls | Keep the sidebar quiet; put breadcrumbs and contextual toolbar in predictable locations; make the document list the dominant surface. |
| [Vercel Geist design system](https://vercel.com/geist/introduction) | Coherent type, color scales, materials, grid and component system | Use Geist and shared semantic tokens; align page edges; treat surface differences as functional hierarchy. Do not adopt Vercel's identity or assume its internal component packages are available. |
| [Apple HIG design principles — June 8, 2026](https://developer.apple.com/design/human-interface-guidelines/design-principles) and [layout — September 9, 2026](https://developer.apple.com/design/human-interface-guidelines/layout) | Intent, accessibility, familiar interaction, alignment and adaptive layout | Make work easy to complete; preserve context while switching device sizes; use motion to communicate state. Do not copy native Apple controls or imitate Liquid Glass on a document table. |
| [Dropbox file preview — November 12, 2026](https://help.dropbox.com/view-edit/preview) | Viewing documents without losing the file-browsing context | Design PDF/JPG preview as a focused dialog, with file identity and download action; return focus and browsing position on close. Do not add editing, comments, signatures or unsupported previews. |

**The synthesis:** Linear supplies the workspace discipline, Vercel the design-system precision, Apple the product craft, and Dropbox the document workflow. NisaCloud supplies its own violet identity and academic information architecture. Do not make a replica of any reference.

### 2.1 Free research and implementation resources

| Resource | Free-access status | What to use |
|---|---|---|
| [21st.dev](https://21st.dev/) · [2026 changelog](https://21st.dev/changelog) | Public browsing and selected reusable components; paid features/templates also exist; per-item license matters | Research a sidebar, hero, sign-in, uploader, empty state or navigation. Prefer one small pattern at a time. Never assume that a public preview grants code reuse. |
| [shadcn/ui docs](https://ui.shadcn.com/docs) · [source and MIT license](https://github.com/shadcn-ui/ui) | Free open-source foundation | Primary component source: Sidebar, Breadcrumb, Dialog, Alert Dialog, Sheet, Input, Table, Tooltip, Progress, Skeleton, Empty, Pagination and Toggle Group. |
| [SaaSFrame](https://www.saasframe.io/) | Limited free browsing; full access, flows and exports may require Pro | Search real product screens: dashboard, empty state, login, settings, dark mode. Treat free screenshots as study material. |
| [Lapa Ninja](https://www.lapa.ninja/) | Public gallery browsing; premium features may exist | Study SaaS landing pages, restrained typography and product-first hero composition. Do not download a paid template. |
| [Geist documentation](https://vercel.com/geist/introduction) and [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/) | Free public guidance | Foundation, typography, spacing, accessibility, visual hierarchy. |
| [WCAG 2.2](https://www.w3.org/TR/wcag/) and [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots) | Free public specifications/docs; Playwright already selected | Measurable accessibility and browser-rendered visual regression. |

For current shadcn tooling, review its [July 2026 Base UI default change](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default) and [March 2026 agent tooling update](https://ui.shadcn.com/docs/changelog/2026-03-cli-v4). A fresh project's default primitive may differ from an older component's assumptions. Inspect `components.json`, installed dependencies, and generated code first. If scaffolding is still unconfigured, prefer the current supported shadcn default, subject to compatibility validation in Phase 0/1; otherwise retain the already-selected primitive. Never mix Radix/Base UI/React Aria variants blindly or migrate an existing project merely for aesthetics. Official [shadcn skills documentation](https://ui.shadcn.com/docs/skills) describes optional agent tooling; it is not required for this playbook and should not be installed without owner approval and code review.

### 2.2 Reference-to-code workflow

1. Pick a screen and its main user task. Open two relevant public references, ideally one shipped product and one official design system or component example.
2. Record in the phase plan: URL, observation, intended adaptation, and what will *not* be copied. If internet is unavailable, use the concrete layout rules below and state that references were not reopened.
3. Use shadcn primitives first. If a 21st.dev pattern saves work, inspect actual source, author, license, dependencies, keyboard interaction, responsive behavior and theme support. Obtain permission before adding a third-party dependency or executing unfamiliar registry code. Free-to-view is not necessarily free-to-redistribute. Retain required notices in the source ZIP. If unclear, reproduce the general idea with original code instead.
4. Replace example copy, fonts, colors, spacing and demo data with project-specific content. One canonical `Button`, `FileTable`, `FileGrid`, `EmptyState`, `UploadQueue`, and shell; no per-page forks of core primitives.
5. Test the real screen and its states, not just the reference screenshot. Do not install a component library solely to import one decorative effect.

## 3. Art direction — Quiet Violet / Academic Precision

Mood: organized, calm, modern, reliable, slightly warm; a professional workspace rather than a student portal or a futuristic AI startup. Neutral canvas, strong typography, a restrained violet accent, and purposeful information density. Keep the strongest visual attention on content or the next meaningful action.

### 3.1 Locked brand

Original brand reference (private local reference)

Use the exact PNG at `public/brand/logo.png` for application identity, and the JPG at `public/brand/brand-reference.jpg` as reference only. Both are already included in the existing ZIP and were byte-compared with the original uploads. Do not redraw the white cloud/N mark, recolor its purple-to-indigo tile, add a glow, crop/stretch it, or replace it with a Lucide cloud. Use the existing 32px sidebar, 48px login and 72px landing logo sizes; preserve clear space. A compact header lockup may use a 32px mark plus a live-text wordmark. Use the actual PNG for any derived favicon. No external stock photography or competitor logos required.

### 3.2 Semantic colors

The following extend the approved `DESIGN_SYSTEM.md` tokens. They are proposed semantic assignments, not a new brand palette. Implement via shared CSS variables (map to the project's actual Tailwind/shadcn format). Never scatter hard-coded color utilities across product screens.

| Role | Light | Dark |
|---|---|---|
| Canvas | `#FFFFFF` | `#0B1220` |
| Quiet sidebar / secondary | `#F1F5F9` | `#172033` |
| Main surface | `#FFFFFF` | `#172033` when raised, otherwise canvas |
| Foreground | `#0F172A` | `#F1F5F9` |
| Secondary text | `#475569` | `#CBD5E1` |
| Primary action fill / text | `#4338CA` / `#FFFFFF` | `#A5B4FC` / `#0B1220` |
| Selected background / text | `#EEF2FF` / `#312E81` | `#252547` / `#C7D2FE` |
| Subtle decorative divider | `#E2E8F0` | `#334155` |
| Essential control border | `#64748B` | `#94A3B8` |
| Visible focus indicator | `#4338CA` | `#A5B4FC` |
| Brand accent / chart | `#6366F1`, `#8B5CF6` | same with contrast-checked treatment |

Use semantic success/warning/danger colors with descriptive text/icons, never hue alone. Keep the approved light danger `#B91C1C` and choose an accessible dark counterpart (e.g. `#FCA5A5`). Neutral surfaces should dominate the workspace. One clearly primary action per contextual toolbar. Restrict violet to selected navigation, primary action, focus, selected controls, and purposeful charts. Do not paint every card violet. The logo already contains a gradient; no dashboard gradient is required. At most one very subdued decorative brand tint on the landing page, never under essential text.

Contrast sanity checks (WCAG relative luminance, opaque colors): white on `#4338CA` ≈ 7.90:1; white on `#6366F1` ≈ 4.47:1; white on `#8B5CF6` ≈ 4.23:1. The last two are insufficient for AA normal-size white text. Dark `#0B1220` on `#A5B4FC` ≈ 9.39:1. Test actual rendered colors including hover, focus, overlays, alpha, error and disabled states; decorative dividers do not substitute for essential control boundaries.

### 3.3 Type and spacing

- Geist Sans throughout; use tabular numerals for sizes, counts and dates. Use monospace only where it conveys technical identifiers, not every filename. Limit weights to 400/500/600/700. No display font or second font family.
- Landing headline: 48–56px desktop, 32–36px mobile, line-height 1.1–1.2, max ~16–22 characters per line where natural; allow translated text to wrap. This is the only display-scale exception to the existing design system.
- Workspace page title: 28–32px / 600. Section title: 20–24px / 600. Toolbar/row: 14px / 400–500. Body: 14–16px. Secondary metadata: 12–13px, not low contrast. Use consistent line-height and avoid excessive uppercase or letter spacing.
- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64px. Major workspace groups 24–32px apart, adjacent labels/controls 8–12px. Align left edges rather than centering everything.
- Controls 36–40px high on desktop, at least 44px touch targets on mobile. Row height ~48px desktop / 64px minimum mobile. Icon sizes 16–20px, consistent strokes. Radius 8px controls / 10–12px panels; circular only avatars or intentionally circular icon controls. No blanket `rounded-full` or `rounded-3xl`.
- Use borders and spacing for structure. Reserve soft elevation for overlays/dialogs or a single landing product illustration; no heavy shadow on every card. Keep theme depth through surface differences rather than inversion.

## 4. Composition contract

These are low-fidelity layout contracts, not pixel screenshots. Follow the route list and scope in `UI_SPEC.md`. The existing `240px` desktop sidebar, `64px` header and `1440px` workspace content maximum remain intact.

### 4.1 Landing: editorial product introduction

Desktop content width ~1120–1200px; consistent left/right gutters 24–40px. Header: small logo/wordmark left; language, theme and Sign in right. Hero: two columns, text about 45%, product preview about 55%, stacked on mobile; 64–80px vertical padding on desktop and 40–48px on mobile. Headline should communicate actual purpose, not a vague SaaS promise.

```text
[mark NisaCloud]                          [EN/ID] [theme] [Sign in]

Academic Cloud Storage Platform           +-----------------------+
Your academic space,                      | NisaCloud explorer    |
organized.                                | bucket-akademik      |
Manage campus documents in five           | Data_Mahasiswa       |
organized storage spaces.                 | KRS.pdf              |
[Sign in]                                 | Data_Mahasiswa.xlsx  |
                                          +-----------------------+

Five academic storage spaces / concise use cases
How the storage works / short real architecture summary
Footer / project name and navigation
```

Use a product-shaped preview built from reusable UI or an approved screenshot of the actual app with synthetic files. If data is illustrative, label it `Illustrative preview` / `Pratinjau ilustrasi`. No active upload, login shortcuts or fake buttons inside a decorative screenshot. No fake testimonials, logos of customers, marketing metrics, pricing, social proof, stock people, parallax or rotating hero headlines. Avoid full-screen hero emptiness; the use-case section should follow naturally. On public pages, never embed signed URLs or real private dashboard data.

### 4.2 Login: clarity and trust

Centered 360–420px-wide form, simple logo, heading, two labeled inputs, show password control, one submit button, role-neutral explanation, language/theme controls. No public signup link or password-recovery flow unless already supported by the approved scope. Allow paste, password managers and native autocomplete; never use placeholders as labels. Inline validation, associated field errors, pending state that prevents repeated submit, generic invalid-credentials feedback. No second promotional panel on small screens. Keep focus and entered email when safe after a failure.

### 4.3 Shared workspace shell

```text
+----------------------+----------------------------------------------+
| [N] NisaCloud        |  Breadcrumb / current view   Search  Theme   |
| Academic workspace   |                              Language  User  |
|                      +----------------------------------------------+
| Overview             |  Page title                   Primary action |
| Buckets              |  Short contextual metadata                   |
| All files            |  ------------------------------------------  |
|                      |  View toolbar / filters                      |
| BUCKETS              |  Primary content                             |
| Akademik             |                                              |
| Dosen                |                                              |
| Materi               |                                              |
| Administrasi         |                                              |
| Arsip                |                                              |
| ...managed buckets   |                                              |
| Activity (admin)     |                                              |
| Settings             |                                              |
| [usage bar]          |                                              |
+----------------------+----------------------------------------------+
```

One current-page indicator with subtle indigo fill and semantically marked active state. Bucket labels may use translated display names, but exact actual bucket identifiers remain visible on bucket pages/details. Keep sidebar items scannable with restrained icons and no decorative badges. Support scrolling dynamic bucket lists without burying settings. Storage usage is actual used vs 1 GiB quota according to PRD; unknown is not zero. Global search opens the existing search view, not a new product feature; use the scoped search control in the bucket explorer for local search. Mobile header should expose navigation, search and essential actions without crowding.

### 4.4 Overview: answer useful questions

Page title `Overview` / `Ringkasan`, short greeting where appropriate. Use four live metrics in a single aligned group (bucket count, file count, used storage, remaining storage); one quota progress bar, one per-bucket horizontal bar chart, and recent activity for admin only. No speculative trends or growth percentages; use count/bytes derived from real data. On mobile, metrics use a 2-column or single-column grid depending on width. The chart must include values or a readable table equivalent, with no color-only distinction. Use actual bucket labels and a calm neutral palette. Avoid a stack of unrelated analytics widgets. Distinguish empty, unavailable and loading data. The overview should point to buckets, not become the primary workspace.

### 4.5 Buckets and file explorer: the signature screen

**This is the highest-priority design surface.** A lecturer should recognize the storage architecture and find create folder, upload and filename search immediately. Default to list view for practical scanning; retain grid/list toggle.

```text
Workspace / Buckets / bucket-akademik / Data_Mahasiswa
Data_Mahasiswa                             [New folder] [Upload files]
Bucket: bucket-akademik · storage usage

[Search in this bucket........................] [Sort] [List | Grid]
---------------------------------------------------------------------
Name                                Size          Modified       More
[folder] Data_Nilai                 —             11 Dec 2026    ...
[PDF] KRS.pdf                       240 KB        11 Dec 2026    ...
[XLSX] Data_Mahasiswa.xlsx           120 KB        11 Dec 2026    ...
---------------------------------------------------------------------
Showing 1–3 of 3                                       [pagination]
```

The content is illustrative; don't seed these rows on every page or claim these dates/sizes as real.

- Bucket index: readable compact rows or simple tiles with actual identifier, friendly description, real count/usage, and relevant actions. Show required-bucket protection using small meaningful label. Put create bucket in the header for admin, and destructive actions under a clearly named menu. Do not represent the five real buckets as merely fake directories.
- Explorer: breadcrumbs preserve actual path, page title identifies folder, toolbar places `New folder` secondary and `Upload files` primary for admin. Keep search visible. File grid cards are actual document objects, not cards wrapped around cards. No giant drag-drop box taking half of the workspace when files exist: use a compact upload target and visible drag feedback; in an empty folder, make dropzone more prominent.
- Table: prioritize name; size uses right-aligned tabular numerals; modified and action columns remain predictable. Folder size must not be fabricated. Sortable column headers have accessible state. Truncate long names without changing stored filename; offer full name via focusable details/tooltip and preview header. Preserve sort, pagination and query where practical when returning from preview. No bulk-download controls or multiselect actions beyond existing product scope.
- Use familiar file-type icon + extension labels; PDF/JPG preview action and single download. DOCX/XLSX must not imply preview is supported. Show row hover and focus; click/tap targets must be discoverable and keyboard operable. Provide an explicit row action button with accessible name, e.g. `Actions for KRS.pdf`.
- Search results: display filename and bucket/folder path, match highlighting as plain text (not injected HTML), clear query, show no-results message distinct from empty folder and network error. Debounce per PRD, preserve user input, and do not display stale results as if they matched the new query. Never index actual document contents or introduce AI search.

### 4.6 Other screens and overlays

- All files: reuse FileTable/FileGrid style and path context. Search: global query, result counts, clear filters and navigation. Activity: compact paginated table for admin only, actor/action/outcome/time; no fake timeline or exposure of raw signed URLs. Settings: simple grouped rows for language/theme/account/logout; no unsupported settings.
- PDF/JPG preview: focused modal/sheet with filename, safe preview area, download and close. Fit image/document to viewport, offer scroll within the viewer, error/expired-link recovery, keyboard close and focus restoration. Respect signed URL access and existing safe-preview security contract. DOCX/XLSX use download only.
- Create bucket/folder: compact dialog, explicit name label, concise constraints, inline validation and server errors; prevent double-submit; no invented naming rules. Delete: destructive confirmation identifies exact object, communicates permanence, explains protected/nonempty bucket restrictions; cancel is the safe action. Never use a success toast before backend confirmation.
- Duplicate dialog: show actual conflicting name and folder, clear `Overwrite`, `Rename`, `Cancel` choices, explain replacement/no version history. Respect API conflict rechecks. Share dialog (admin only): expiry, copy link, warning that anyone with an unexpired link can use it; no false instant-revocation promise.
- Demo user: show a compact `Read-only demo` / `Demo hanya baca` indicator. Do not render write controls that cannot be used; keep browse/search/preview/download accessible. Hiding controls is not authorization: backend policies remain authoritative. Do not hide permitted link generation for preview/download simply because its HTTP method is POST.

## 5. Upload and failure UX — premium means truthful

Use the Uppy/R2 flow in `STORAGE_SPEC.md`; never replace multipart with binary proxy or fabricate progress. UI labels may be derived from actual existing server states; do not invent new backend state names. Show queue per file with filename, size, actual bytes/progress, and available cancel/retry actions. When all bytes transfer, show verification rather than immediate success. A network failure retains actionable context and supports the approved same-session resume behavior. Do not promise recovery after closing/reloading the browser. Only display ready when backend verification and metadata commit succeed. Respect reservation cleanup and actual cancellation results.

| Situation | Visible treatment / next action |
|---|---|
| Empty bucket/folder | Clear place-specific message; admin create/upload actions, read-only explanation for demo |
| Initial load | Skeleton aligned to eventual content; no layout jump or fake values |
| Background refetch | Keep useful data; small busy state only when necessary |
| Invalid file / over 50 MB | Inline reason; explain PDF, DOCX, XLSX, JPG/JPEG and exact PRD file limit; keep valid queue items |
| Sending bytes | Per-file progress, accessible status; cancel only when supported |
| Verifying / waiting for metadata | Indeterminate verification message; no green success yet |
| Failed / expired upload | Localized cause if safe, retry/cancel when supported; never reveal credentials |
| Quota reached | Explain used/remaining quota, reject upload and offer appropriate admin action; never ask user to purchase a plan |
| R2/DB unavailable | Contextual error and retry; no false completion or fabricated counts |
| Signed link expired | Request a fresh authorized link, or ask user to sign in again as appropriate |
| Deleting / cleanup pending | Pending/error wording until confirmed; never imply deletion completed prematurely |

Example microcopy (adapt to real states; EN/ID dictionaries, not hard-coded bilingual strings):

| English | Indonesian |
|---|---|
| Upload files | Unggah file |
| New folder | Folder baru |
| This folder is empty. | Folder ini masih kosong. |
| Upload complete. Verifying file… | Unggah selesai. Memverifikasi file… |
| File is ready. | File siap digunakan. |
| No files match your search. | Tidak ada file yang cocok dengan pencarian. |
| You have read-only access. | Anda memiliki akses hanya baca. |
| Could not load files. Try again. | File tidak dapat dimuat. Coba lagi. |

Keep copy short, useful, professional and honest. Do not use marketing filler such as "seamless intelligent experience", exaggerated security claims, or claims about compliance/certification that the project has not earned.

## 6. Responsive, accessibility and motion contracts

- 1440×900 and 1280×800: desktop shell, aligned title/toolbar/content. At narrower desktop widths allow toolbar wrap instead of squeezing search or primary actions. At 768×1024: collapsible/sidebar sheet as appropriate, usable search and list. At 390×844 and 320px width: sheet navigation, single-column sections, compact file rows/cards with readable name and metadata, one row actions button, full-width dialogs where needed. Avoid document-level horizontal scrolling. A deliberate table scroll may be used on intermediate widths with a clear affordance; on narrow mobile prefer the card rows specified in UI_SPEC.
- Use semantic header/nav/main, accessible landmarks, skip link, proper heading order, real labels, native buttons/links and visible focus. Test keyboard-only sign in, navigation, create folder, file picker, searching, preview, dialog close, and cancel delete. File picker is always available as an alternative to drag/drop. Dialog focus is trapped and restored; no hidden sticky element covers keyboard focus. Tooltips cannot be the only source of important instructions. Provide live progress/status without announcing every percent.
- WCAG 2.2 AA target: normal text >=4.5:1, qualifying large text >=3:1, essential non-text control/state boundaries >=3:1 when applicable. Test actual rendered contrast; mobile targets >=44px as an intentionally stronger project rule than the general WCAG AA minimum of 24 CSS px with exceptions. Test text resize/zoom and narrow reflow. Do not label an automated scan as full WCAG conformance.
- Motion: 120–200ms, mostly opacity or small translations for open/close/selection. Use CSS transitions where sufficient, Motion only where meaningful. Honor `prefers-reduced-motion`, no entrance sequence delaying file access, no cursor-following effects, constant background animation, parallax, scroll hijacking, springy dialogs, or hover-only actions. Preserve focus through transitions. Avoid layout shifts; size image/preview placeholders.
- Light and dark are separate reviewed themes. Test system preference, manual override and persistence without layout flash where possible. Language switching preserves meaningful route/context. Use locale-aware dates/numbers and actual localized status strings; keep user filenames and required bucket identifiers unchanged. Stress-test longer Indonesian labels.

## 7. Hard anti-slop rules (reject violations)

| Reject this | Implement this instead |
|---|---|
| Generic SaaS hero with giant gradient headline and vague claims | Clear academic purpose plus recognizable product preview |
| Entire canvas purple, glass cards, neon glows or gradient every button | White/slate surfaces, original purple mark, restrained action accents |
| Bento grid and cards around every element | One coherent page structure with clear sections and aligned rows |
| Repeated oversized headings and excessive empty vertical space | Compact app typography and useful content above the fold |
| Unmodified default template / inconsistent UI libraries | Shared branded primitives, spacing and token variants |
| Random illustrations, emojis, mixed icon packs | Original mark and consistent Lucide icons; meaningful status text |
| Decorative charts, fabricated numbers, placeholder avatars or testimonials | Actual data, honest empty/error states, real role context |
| Every button filled, destructive action next to primary action | One dominant action; secondary controls quiet; destructive confirmation |
| Disappearing mobile actions, tiny hit areas, hover-only menus | Responsive alternatives, keyboard/touch-accessible controls |
| Over-animation, skeleton forever, success before verification | Purposeful feedback; honest loading/error/retry states |
| Screenshot-only visual approval or a green build claimed as design proof | Render, inspect, fix, re-test, and get human approval |

## 8. Agent workflow and gates (within existing phases)

**Phase 0:** inspect existing documents, assets, current dependencies, official component docs; identify UI risks, reference patterns and planned tokens. No cloud changes. **Phase 1:** create semantic tokens, typography, locale/theme setup and reusable primitive variants; test focus and theme before building pages. **Phase 2:** implement shell and file explorer prototype as the first visual slice; then landing/login/overview and remaining screens. Use clearly marked deterministic test fixtures, not a production fallback. Pause for human visual review of these anchor screens before polishing the rest. **Phases 3–5:** bind to actual API states, preserve accessibility and show failure cases. **Phase 6:** rerun visual and functional regression with real integration, then owner-approved deployment. **Phase 7:** capture genuine UAS evidence; no fake screenshots.

For each screen follow: **reference → layout plan → implement → run browser → inspect screenshots → correct → verify interactions → record review.** Prefer one coherent screen slice over generating ten loosely related screens at once. If visual browser inspection is unavailable, explicitly mark visual review blocked and ask owner for screenshots; do not claim it passed. Do not use design improvement as a reason to redesign unrelated modules.

### 8.1 Screenshot matrix and regression

Use the existing Playwright stack. Take real local renders and open the PNGs for visual inspection. Save under an agreed development evidence path (e.g. `artifacts/visual/phase-2/`), not a public directory. No credentials, signed URLs or personal data in evidence.

| Required capture | Viewports / variants |
|---|---|
| Landing, login | 1440, 390; light/dark; at least EN and ID examples |
| Explorer populated | 1440, 1280, 768, 390; light/dark; list and grid; admin and demo |
| Explorer exceptional | 1440 and 390; empty, loading, failed fetch, long filename, upload progress/verification/failure, quota reached, no search match |
| Overview, buckets, search | 1440 and 390; normal, empty/unavailable, ID copy |
| Dialogs and preview | 1440 and 390; create folder, duplicate, delete, PDF/JPG, share admin only; focus/error states |
| Activity/settings | 1440 and 390; authorized role, responsive layout |

Also check a 320px viewport, 200% zoom/text resizing where applicable, system theme, reduced-motion, keyboard navigation, and a long unbroken synthetic filename (100+ chars). Include at least one compact tablet check of the landing and navigation. Pair captures intelligently rather than multiplying every dimension into hundreds of screenshots.

For deterministic baseline tests, use controlled fixture data, timezone/locale, viewport, theme and loaded fonts. Wait for the intended UI state, not arbitrary sleep. Stabilize animations and transient timestamps; never mask a meaningful visual defect. Use `expect(page).toHaveScreenshot()` for approved baselines in a consistent browser/OS environment. First baseline creation is not evidence of aesthetic correctness. Never blindly update snapshots to hide regressions. Review diffs and explain intentional changes; run full behavior tests separately. See [Playwright snapshot docs](https://playwright.dev/docs/test-snapshots).

### 8.2 Design review scorecard (human/agent judgment, not a benchmark)

Score each 0 = fail, 1 = acceptable but needs improvement, 2 = clearly passes. Proposed threshold: >=14/16 with no zero; owner must approve the visual direction. Hard blockers below override a numeric score.

| Criterion | A score of 2 means |
|---|---|
| Brand identity | Exact logo, recognizable indigo/violet identity without purple overload |
| Hierarchy | Primary task obvious, page title/action/content align, navigation recedes |
| Composition | Appropriate density, spacing rhythm, no clipping, unnecessary boxes or template filler |
| Typography/color | Consistent type roles, readable metadata, coherent themes, verified contrast |
| Interaction | Familiar controls, accessible dialogs, predictable navigation and touch/keyboard usability |
| State completeness | Loading/empty/error/progress/conflict/recovery honest and actionable |
| Responsiveness/localization | Tested widths and EN/ID without unintended overflow or hidden essential controls |
| Craft/consistency | Small details, icon alignment, row rhythm, component reuse, stable layout |

Hard blockers: changed original logo; any missing UAS action; fake production data; misleading security/success feedback; unauthorized management action; broken mobile navigation; inaccessible primary controls; severe contrast failure; unreviewed visual regression; paid/unlicensed dependency; or a required screenshot/test falsely marked passed.

### 8.3 Task-based review (more important than a pretty screenshot)

Ask an owner/representative to perform tasks without a walkthrough: sign in; identify required buckets; create folder in a permitted bucket; upload a valid file; find it by partial name; preview/download; return to the same folder; create and delete a temporary empty bucket; repeat browsing/searching as demo. Record actual success, wrong turns, confusion and blockers; don't assume a timing result. For a design target, a familiar desktop user should identify the next action within about five seconds and complete simple browse/search navigation without unnecessary clicks. Treat this as a usability hypothesis, not an observed result. Confirm protected buckets cannot be deleted and demo cannot mutate. Actual UAS acceptance criteria and security tests are still required.

## 9. Copyable prompt for Codex / Claude Code

```text
Read AGENTS.md, docs/PRD.md, docs/DECISIONS.md, docs/DESIGN_SYSTEM.md,
docs/UI_SPEC.md, docs/ROADMAP.md and docs/NISACLOUD_PREMIUM_UI_UX.md.
Treat the premium UI/UX playbook as a supplemental visual quality contract.
Preserve the original logo and approved brand colors and technology stack.
Before implementing the UI phase, inspect the actual repository configuration
and the playbook's relevant free references. Present a compact layout plan
for the workspace shell and file explorer first, with a reference-to-pattern
mapping, component choices, responsive behavior and state coverage.
Do not copy a full template, install paid/unverified libraries, change product
scope, or add unrelated features. Keep the UAS core workflows immediately usable.
Work within the approved phase. Render the real local UI using Playwright;
inspect actual desktop and mobile screenshots, repair visible problems, test
keyboard/locale/theme and error states, and record honest evidence. Do not
claim visual approval based on a build or automatically generated baseline.
Request my visual approval at the Phase 2 gate before polishing other screens.
```

## 10. Completion report template

At the end of each UI slice, report in the existing phase/task documentation:

- Screen and phase; reference URLs and what was adapted; component/dependency changes and license status if any.
- Screenshots inspected (paths, viewport, theme, locale, state, role); observed defects and fixes.
- Functional, accessibility and visual test outcomes; explicitly distinguish passed, failed, not run and blocked.
- Scorecard results and reasons; open design decisions requiring owner approval; remaining UAS-related gaps.

**No claim of guaranteed premium appearance:** this document supplies a concrete art direction and quality process. The new semantic token mappings, layout measurements, list-view default and review threshold are proposed design refinements, not user-approved pixel mockups. Actual visual quality requires implementation, real browser review and human approval. No code, dependency, account, asset or existing ZIP has been modified by preparing this file.
