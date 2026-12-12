# Screen specification
Routes are locale-prefixed `/en` and `/id`; API is not localized. Desktop sidebar 240px, header 64px, content max width 1440px; tablet collapsible sidebar, mobile sheet navigation and card rows; avoid horizontal overflow except deliberate table scroll.

| Route | Composition | Actions/states |
|---|---|---|
| / | Logo/nav, hero, product features, five bucket use cases, cloud architecture summary, footer | Sign in, EN/ID, theme; no fake marketing stats |
| /login | Logo, email/password, show password, role-neutral description | Submit/loading/error, no registration |
| /overview | Welcome Nisa/demo, four live stats, storage bar, per-bucket chart, recent activity for admin | Open bucket, refresh; skeleton/error/empty |
| /buckets | Bucket cards/table, search/filter, create dialog admin | Create, browse, delete empty temp; required badges |
| /buckets/[id] | Breadcrumb, folder/file list, grid/list, search, usage, upload/dropzone | New folder, upload, preview, download, share/delete admin; pending and error states |
| /files | All files table, filters/sort/pagination | Preview/download; admin share/delete |
| /search | Query field, results with bucket/path | Open file, clear, no results |
| /activity | Audit table, actor/action/outcome/time filter | Admin only, paginated |
| /settings | Language/theme and account information | Logout, no role edit |

Components: AppShell, Sidebar, Topbar, ThemeSwitcher, LocaleSwitcher, BucketCard, Breadcrumbs, FileTable (TanStack Table), FileGrid, FileIcon, UploadQueue (Uppy custom controls), CreateBucketDialog, CreateFolderDialog, DuplicateDialog, DeleteDialog, PreviewDialog, ShareDialog, StorageChart (Recharts), EmptyState, ErrorState, Skeleton, DemoBanner. All dialog focus trapped/restored, aria labels, accessible upload alternative, visible status/live progress, touch targets. UI must use real API data after phase 3; mock fixtures only tests/dev. Use localized error mapping, keep file names unchanged. No drag/drop-only actions. Use safe preview fallback.
