> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# Roadmap
| Phase | Deliverable | Exit gate |
|---|---|---|
| 0 | Confirm decisions, provider docs, asset integrity, billing approval plan | PRD reviewed, no cloud mutations |
| 1 | Scaffold, CI, UI tokens, locale/theme, auth migrations | lint/typecheck/build, local auth/RLS tests |
| 2 | Landing and responsive dashboard shell, bucket explorer UI | keyboard/mobile/locale smoke, mock data clearly test-only |
| 3 | R2 adapter, real bucket lifecycle, folder metadata, quota RPC | isolated provider tests, T03/T04/T10 |
| 4 | Uppy upload, signing, immutable promotion, conflict, cleanup | T05–T12,T22 pass, no binary proxy |
| 5 | Search, preview/download/share, delete, stats, audit, cache | T13–T18, auth tests |
| 6 | Full E2E/security, production deploy and live smoke | AC01–AC14, owner deploy approval |
| 7 | Evidence, Indonesian PDF report, source ZIP | AC15, all five weighted tasks verified |

Do not begin next phase until prior exit gate passes or a documented blocker is approved. Prefer core grading path before UI polish; no scope additions. Each phase commits after tests and owner permission.
