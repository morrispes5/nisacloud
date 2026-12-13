> Read [HANDOFF](../HANDOFF.md) first. R2 is the original design baseline. Evaluate Backblaze B2 first under [ADR-10](DECISIONS.md). Stop if any payment method is required.

# UAS traceability matrix
Source: original private exam, reviewed during Phase 0. Page 2 describes simulated bucket storage and public web access; page 3 sets exact tasks and weights. Page 4 general rubric focuses on practical process/product. Page 1 estimates 100 minutes; no separate submission deadline given beyond class schedule. This kit is not the completed exam submission.

| Exam task | Weight | NisaCloud implementation | Evidence / tests |
|---|---:|---|---|
| 1. Create at least five named buckets | 15% | Five private B2 buckets with exact logical names and unique physical suffix (ADR-11, grading interpretation pending) | B2 dashboard + app list; T03 |
| 2. Folder structures appropriate to each bucket | 20% | PostgreSQL folder hierarchy, R2 object paths, empty folder persistence | Screenshots all five bucket folders; T04 |
| 3. Upload >=3 files per bucket, PDF/DOCX/XLSX/JPG, correct folder, drag/drop or button | 15% | Uppy direct R2 uploads, >=15 valid fixtures | Per-bucket file counts, upload progress, R2 object evidence; T05–T09 |
| 4. Filename search and test results | 20% | PostgreSQL literal substring search | Query and matching/no-result screenshots; T13 |
| 5. Cloud deployment accessible publicly | 30% | Vercel public HTTPS app + R2 + Supabase + Redis | Actual URL, deployment status, independent device, T19 |
| Total | 100% | All weighted tasks | Actual evidence pending |

Page 2 also describes deleting unnecessary buckets; show creation and deletion of separate empty `bucket-demo-uas` without risking mandatory buckets (T14). Public app landing and authenticated demo access; confirm lecturer accepts read-only demo and admin live write demo, because PDF does not explicitly require login or unrestricted mutations. Vercel is explicitly listed in deployment alternatives; server directory/configuration interpreted as managed build/deployment, document this. Real R2 exceeds simulation minimum but is not explicitly mandatory. If lecturer insists on other access model, seek approval before changes.

## Seed fixtures (all fictional, generate real format bytes, not renamed text)
| Bucket | Folder | File |
|---|---|---|
| bucket-akademik | Data_Mahasiswa | Data_Mahasiswa.xlsx |
| bucket-akademik | Data_Nilai | Nilai_Mahasiswa.pdf |
| bucket-akademik | Kartu_Rencana_Studi | KRS.docx |
| bucket-akademik | Transkrip_Nilai | Transkrip_Nilai.pdf (optional fourth or empty folder) |
| bucket-dosen | Data_Dosen | Profil_Dosen.docx |
| bucket-dosen | RPS | RPS_Cloud.pdf |
| bucket-dosen | Materi_Pengajaran | Modul_Dosen.pdf |
| bucket-materi | Cloud_Computing | Modul_Cloud.pdf |
| bucket-materi | Pemrograman_Web | Modul_Web.pdf |
| bucket-materi | Basis_Data | Modul_Database.pdf |
| bucket-administrasi | Surat_Masuk | Surat_Masuk.docx |
| bucket-administrasi | Surat_Keluar | Surat_Keluar.docx |
| bucket-administrasi | Laporan | Laporan.xlsx |
| bucket-arsip | 2025 | Arsip_2025.pdf |
| bucket-arsip | 2026 | Arsip_2026.pdf |
| bucket-arsip | Dokumentasi | Dokumentasi.jpg |

First two folder sets are exam examples; remaining names and files are proposed design. Minimum 15 files; optional fourth academic file excluded from minimum. Use synthetic student/lecturer names, no real IDs/photos. Demonstrate upload manually at least once even if seed script prepopulates.

## Submission for regular CK/CS via Mentari
1. ZIP complete project source (frontend/backend/configuration, migrations, README, lockfile; exclude secrets, node_modules, build artifacts).
2. PDF practical report in formal Indonesian containing architecture flow diagram, short explanation of each component and actual screenshots for each stage. Include public URL and test table; demo credentials privately, never admin credentials. See REPORT_GUIDE.
