import "server-only";
import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { authClient, currentProfile } from "./auth";
export async function loadWorkspace(id?: string) {
  const user = await currentProfile();
  if (!user) redirect("/" + (await getLocale()) + "/login");
  const db = await authClient(true);
  const { data: buckets } = await db
    .from("buckets")
    .select("id,name,required")
    .eq("state", "ready")
    .order("name");
  if (id && buckets && !buckets.some((b) => b.id === id)) notFound();
  const base = { user, buckets, id };
  if (!buckets?.length) return { ...base, items: null };
  // Refuse truncated totals until the paginated storage API replaces this bounded read.
  const ids = id ? [id] : buckets.map((b) => b.id);
  const [folders, files] = await Promise.all([
    db
      .from("folders")
      .select("id,name,bucket_id,parent_id,created_at", { count: "exact" })
      .in("bucket_id", ids),
    db
      .from("files")
      .select("id,name,bucket_id,folder_id,updated_at,size_bytes", {
        count: "exact",
      })
      .eq("state", "ready")
      .in("bucket_id", ids),
  ]);
  if (
    !folders.data ||
    !files.data ||
    folders.count !== folders.data.length ||
    files.count !== files.data.length
  )
    return { ...base, items: null };
  return {
    ...base,
    items: [
      ...folders.data.map((f) => ({
        id: f.id,
        name: f.name,
        parent: f.parent_id,
        bucket: f.bucket_id,
        date: f.created_at,
        size: null,
      })),
      ...files.data.map((f) => ({
        id: f.id,
        name: f.name,
        parent: f.folder_id,
        bucket: f.bucket_id,
        date: f.updated_at,
        size: f.size_bytes,
      })),
    ],
  };
}
export type WorkspaceData = Awaited<ReturnType<typeof loadWorkspace>>;
