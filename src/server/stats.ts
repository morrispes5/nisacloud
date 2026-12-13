import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { currentProfile } from "./auth";
import { settings } from "./config";
import { allowWorkspace } from "./limiter";
import { cached, statsKey } from "./cache";
import type { Database } from "./database.types";

const kinds = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
} as const;
const kindList = ["pdf", "docx", "xlsx", "jpg"] as const;
const count = z.number().int().nonnegative();
export const statsSchema = z.object({
  totals: z.object({
    buckets: count,
    folders: count,
    files: count,
    bytes: count,
  }),
  quota: z.object({
    limitBytes: count,
    usedBytes: count,
    reservedBytes: count,
    cleanupBytes: count,
    revision: count,
  }),
  buckets: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      files: count,
      bytes: count,
    }),
  ),
  types: z.array(
    z.object({ kind: z.enum(kindList), files: count, bytes: count }),
  ),
  truncated: z.boolean(),
});
export type Stats = z.infer<typeof statsSchema>;
type Quota = Stats["quota"];
type FileRow = { bucket_id: string; size_bytes: number; mime_type: string };

// Pure aggregation over ready buckets and ready files.
export function summarize(
  buckets: { id: string; name: string }[],
  folders: number,
  files: FileRow[],
  quota: Quota,
  truncated = false,
): Stats {
  const perBucket = new Map(
    buckets.map((b) => [b.id, { ...b, files: 0, bytes: 0 }]),
  );
  const perKind = new Map(
    kindList.map((kind) => [kind, { kind, files: 0, bytes: 0 }]),
  );
  let bytes = 0,
    total = 0;
  for (const file of files) {
    const bucket = perBucket.get(file.bucket_id);
    if (!bucket) continue;
    bucket.files++;
    bucket.bytes += file.size_bytes;
    const kind = kinds[file.mime_type as keyof typeof kinds];
    if (kind) {
      const entry = perKind.get(kind)!;
      entry.files++;
      entry.bytes += file.size_bytes;
    }
    bytes += file.size_bytes;
    total++;
  }
  return {
    totals: { buckets: buckets.length, folders, files: total, bytes },
    quota,
    buckets: [...perBucket.values()].sort((a, b) =>
      a.name.localeCompare(b.name),
    ),
    types: [...perKind.values()],
    truncated,
  };
}
const PAGE = 1000,
  MAX_PAGES = 20;
function service() {
  return createClient<Database>(
    settings()!.url,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
type Db = ReturnType<typeof service>;
async function readQuota(db: Db): Promise<Quota> {
  const { data, error } = await db
    .from("workspace_quota")
    .select(
      "limitBytes:limit_bytes,usedBytes:used_bytes,reservedBytes:reserved_bytes,cleanupBytes:cleanup_bytes,revision",
    )
    .eq("id", 1)
    .single();
  if (error) throw error;
  return statsSchema.shape.quota.parse(data);
}
async function compute(db: Db, quota: Quota): Promise<Stats> {
  const buckets = await db
    .from("buckets")
    .select("id,name")
    .eq("state", "ready")
    .order("name");
  if (buckets.error) throw buckets.error;
  const ids = buckets.data.map((b) => b.id);
  if (!ids.length) return summarize([], 0, [], quota);
  const folders = await db
    .from("folders")
    .select("id", { count: "exact", head: true })
    .in("bucket_id", ids);
  if (folders.error) throw folders.error;
  const files: FileRow[] = [];
  let truncated = false;
  for (let page = 0; ; page++) {
    if (page === MAX_PAGES) {
      truncated = true;
      break;
    }
    const { data, error } = await db
      .from("files")
      .select("bucket_id,size_bytes,mime_type")
      .eq("state", "ready")
      .in("bucket_id", ids)
      .order("id")
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw error;
    files.push(...data);
    if (data.length < PAGE) break;
  }
  return summarize(buckets.data, folders.count ?? 0, files, quota, truncated);
}
// Workspace statistics for a signed-in profile; cached per role, actor and quota revision.
export async function loadStats(profile: { id: string; role: string }) {
  const db = service();
  const quota = await readQuota(db);
  return cached(
    statsKey(profile.role, profile.id, quota.revision),
    60,
    () => compute(db, quota),
    (value) => {
      const parsed = statsSchema.safeParse(value);
      return parsed.success && parsed.data.quota.revision === quota.revision
        ? parsed.data
        : null;
    },
  );
}
export async function statsResponse() {
  const rid = crypto.randomUUID();
  const headers = { "Cache-Control": "private, no-store", "X-Request-Id": rid };
  const fail = (status: number, code: string) =>
    Response.json(
      { error: { code, message: "Request failed", requestId: rid } },
      {
        status,
        headers: status === 429 ? { ...headers, "Retry-After": "60" } : headers,
      },
    );
  try {
    const profile = await currentProfile();
    if (!profile) return fail(401, "UNAUTHENTICATED");
    if (!(await allowWorkspace(profile.id, false)))
      return fail(429, "RATE_LIMITED");
    const { value, source } = await loadStats(profile);
    return Response.json(
      { data: value, meta: { requestId: rid, source } },
      { headers },
    );
  } catch {
    return fail(503, "PROVIDER_UNAVAILABLE");
  }
}
