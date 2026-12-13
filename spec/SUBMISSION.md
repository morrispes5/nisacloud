# Phase 7 submission kit

Mentari needs two deliverables for regular CK/CS. The owner submits both. Agents prepare them but never submit or hold credentials.

1. **Source ZIP.** Run `pnpm package:source` on a clean checkout. It archives `HEAD` only, so env files, dependencies, builds and the ignored `docs/` coursework never enter it. It refuses to run with uncommitted changes. The script fails if a blocked path is tracked or the lockfile, `.env.example`, README, `src/` or migrations are missing. Output goes to the ignored `submission/` folder as `nisacloud-source-<sha>.zip`. Unzip it once and inspect the listing before upload.
2. **PDF report.** Write it in formal Indonesian following [REPORT_GUIDE](REPORT_GUIDE.md). Keep the draft and the final PDF outside the public repository, because they are coursework. Fill the cover identity privately.

## Report sections mapped to UAS weights

| Report section | UAS task | Weight | Source of facts | Captures |
|---|---|---:|---|---|
| 4.2 Bucket, 5.1 | 1. Five named buckets | 15% | T03, ADR-11 name mapping | App bucket list, B2 bucket list with keys hidden |
| 4.3 Folder, 5.2 | 2. Folder structure | 20% | T04, T10, fixture matrix | One folder tree per bucket (5) |
| 4.4 Unggah, 5.3 | 3. Upload ≥3 files per bucket | 15% | T05–T12, T22, production upload proof | Upload progress, `07-direct-upload-confirmed.png`, per-bucket file lists |
| 4.5 Pencarian, 5.4 | 4. Filename search | 20% | T13, live search checks | `03-search-match.png`, a no-result search |
| 4.6 Deployment, 5.5 | 5. Public cloud deployment | 30% | T19, production verification, health | `01`, `02`, Vercel deployment status, a second device |
| 5.6 Pendukung | Bucket deletion (page 2), roles, audit | – | T14, T16–T18 | `04`, `05`, `06` |

## Capture checklist

Seven authentic captures exist on the original workstation ([list](TEST_EVIDENCE.md#production-evidence-2026-12-13)). The report guide also asks for the items below. Take them from the public release with the Admin or Demo account. Hide keys, account IDs, email addresses and signed URLs before inserting them.

- [ ] B2 dashboard listing the five private buckets.
- [ ] Folder tree with files for each of the five buckets.
- [ ] Upload progress bar during a manual upload.
- [ ] A search with no result, for example `tidak_ada`.
- [ ] Vercel deployment status for the production commit.
- [ ] The public URL opened on a phone or another computer.

Never generate, edit or stage a capture. A missing capture stays marked as missing in the report.

## Secret check

`pnpm secrets:scan` checks every tracked text file for credential shapes: Supabase secret keys, JWTs, private key blocks, AWS-style access keys, signed S3 URLs, database URLs with a remote password, and filled `SECRET`, `TOKEN`, `PASSWORD` or `APPLICATION_KEY` assignments. It prints the file, line and rule, never the value. CI runs it on every push, and `pnpm package:source` refuses to build the ZIP when it finds anything. A one-off scan of every line added in the 37 commits reachable on 2026-12-14 found nothing. The scan cannot recognize a bare B2 or Upstash key that has no assignment around it, so still read the diff before each push.

## Before you submit

1. Run `pnpm secrets:scan` and `pnpm package:source` on a clean `main`.
2. Unzip the archive once. Confirm `.env.example` is the only env file and that `docs/`, `node_modules/` and `.next/` are absent.
3. Fill the report cover, insert the real captures, delete the author note and export the PDF.
4. Open the public URL once more and confirm the landing loads.
5. Upload the ZIP and the PDF to Mentari.
6. Send the Demo account to the lecturer privately.

## Private items

Send the Demo account to the lecturer privately, outside the report and the repository. Never share the Admin account. The public URL is <https://nisacloud.vercel.app>.
