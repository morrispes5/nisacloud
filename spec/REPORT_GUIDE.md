# Indonesian UAS report guide (template, not completed)
Judul: Rancang Bangun NisaCloud: Aplikasi Bucket Storage Berbasis Cloud untuk Pengelolaan Dokumen Akademik.

Use formal Bahasa Indonesia in final PDF. Suggested sections:
1. Sampul. Fill in identity and course details privately from the original exam.
2. Pendahuluan: masalah penyimpanan terpisah, tujuan dan ruang lingkup.
3. Arsitektur sistem: diagram Browser → Next.js/Vercel → Supabase, Backblaze B2, Upstash; direct signed upload/download; explain each component and reason for independent object storage.
4. Implementasi: autentikasi, bucket, folder, unggah, pencarian, deployment. Explain private storage/public URL and multipart vs TUS decision.
5. Pengujian: table ID, skenario, hasil aktual, status, bukti. Include five required named buckets, each folder tree, three files each, upload progress, successful/failed search, temporary bucket deletion, public URL and deployment dashboard. Capture after implementation; redact secrets and signed URLs.
   Jelaskan pemetaan nama. Kelima nama bucket pada aplikasi mengikuti soal. Karena nama fisik harus unik secara global dan kelima nama tersebut telah digunakan oleh akun lain, setiap bucket privat B2 memakai akhiran unik yang sama. Lampirkan bukti kedua daftar tanpa menampilkan kunci akses.
6. Kesimpulan: measured outcomes, limitations/free-tier risk and future work; no claims unsupported by tests.
7. Lampiran: source tree, actual commit hash, URL, evidence screenshots, relevant official references. Demo credentials delivered privately.

Required final submission: source ZIP and PDF report via Mentari for regular CK/CS. This guide is not a substitute for actual report/evidence. No report PDF created at planning stage.
