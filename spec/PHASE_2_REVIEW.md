# Phase 2 visual review · 2026-12-13

## Plan and design references

1. Authenticated shell and explorer first. Adapt the [Linear redesign](https://linear.app/now/how-we-redesigned-the-linear-ui) hierarchy and [shadcn sidebar](https://ui.shadcn.com/docs/components/sidebar) grouping into a 240 px rail and a native mobile dialog. Keep the original NisaCloud mark, indigo and bilingual labels. Omit issue management features.
2. Combine the [Geist table](https://vercel.com/geist/table) row alignment and [Drive search](https://support.google.com/drive/answer/2375114?hl=en) filename discovery in a scoped, keyboard-accessible explorer using [TanStack Table v8](https://tanstack.com/table/v8/docs/framework/react/react-table). Avoid advanced operators. Follow [Dropbox preview](https://help.dropbox.com/view-edit/preview) for preserving context in details dialogs, without document editing.
3. Landing, login and overview. Use [Geist typography](https://vercel.com/geist/typography) for product hierarchy and reuse the explorer's file identity in a clearly labeled illustration. Keep login focused. Display unknown usage explicitly until storage is connected.
4. Review real browser captures and keyboard flows before asking for owner visual approval. Synthetic workspace data belongs only in Playwright fixtures. No simulated cloud writes.
## Anchor review

Local Windows, base d40c70e. Added @tanstack/react-table 8.21.3. Passed pnpm lint, pnpm format:check, pnpm typecheck, pnpm build, pnpm test (3), pnpm test:integration (5 passed, real Supabase test skipped locally), pnpm test:e2e (5 passed). The live Supabase CI evidence applies to Phase 1 only. Fixed unstable table rows after the initial grid transition timed out. Updated desktop column fit and progress styling after inspection.

Reviewed Playwright renders in test-results including landing-1440.png, landing-dark-390.png, signin-dark-390.png, overview-admin-1440.png, explorer-admin-1440.png, mobile-demo-390.png and grid-admin-390.png. The workspace renders show synthetic metadata from the test HTTP server. They are not UAS evidence. Checks cover 320/390/768/1280/1440 across cases, ID/EN, light/dark, role visibility, folder navigation, local filtering, empty state, dialog Escape, mobile drawer and logout.

Open: human review of anchors, remaining dialog flows and exceptional-state captures, accessibility regression and live storage integration. Admin write controls explain unavailability. No provider connection or upload. Quota display uses ready file sizes only and is not a reservation control. No production deployment.
