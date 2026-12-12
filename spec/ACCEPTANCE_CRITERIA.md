> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# Release acceptance criteria
All are pending until evidence is recorded. P0 gates cannot be waived without owner and exam impact review.

| Gate | Given / When / Then | Test |
|---|---|---|
| AC01 | Public URL opened without login → landing accessible; protected dashboard redirects; demo can sign in | T01,T19 |
| AC02 | Admin creates bucket → R2 actual bucket and DB ready; exactly named required five present | T03 |
| AC03 | Admin creates empty folder → reload preserves hierarchy and nested path | T04 |
| AC04 | Each bucket contains >=3 valid files, correct formats/folders, downloads match fixtures | T05 |
| AC05 | Admin uploads valid 50 MB via picker/drop → direct R2 upload, progress, ready after verification; invalid input blocked | T06,T07 |
| AC06 | Interrupted multipart resumes failed parts within session; cancel/expiry cleanup | T08,T22 |
| AC07 | Duplicate prompts overwrite/rename; cancel leaves old file; overwrite immutable replacement and quota correct | T09,T10,T12 |
| AC08 | Search exact/partial/case-insensitive keyword → expected file results, no unrelated records | T13 |
| AC09 | Admin deletes file and temporary empty bucket; required/nonempty bucket protected | T14 |
| AC10 | Demo or anonymous attempts mutation or arbitrary signing → denied server-side, no side effect | T02,T11,T21 |
| AC11 | PDF/JPG preview and single download work; DOCX/XLSX download only; share expires | T16 |
| AC12 | Stats/charts reflect real DB counts and R2 metadata; audit records relevant app actions | T18 |
| AC13 | Provider/Redis failure handled with recovery, no false success or quota leakage | T15,T17,T22 |
| AC14 | EN/ID, light/dark/system, desktop/tablet/mobile, keyboard and contrast checks pass | T20 |
| AC15 | CI passes, source ZIP and Indonesian PDF report contain actual evidence, no secrets | all + manual review |
