import "server-only";
import { z } from "zod";
import { authClient } from "../auth";
const paging = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().min(1).max(2048).optional(),
  sort: z.enum(["name", "size", "date"]).default("name"),
  folderId: z.uuid().optional(),
});
const position = z.tuple([
  z.number().int().min(0).max(2),
  z.union([z.string(), z.number()]),
  z.uuid(),
]);
const result = z.object({
  breadcrumb: z.array(z.object({ id: z.uuid(), name: z.string() })),
  entries: z.array(
    z.object({ item: z.record(z.string(), z.unknown()), position }),
  ),
});
export async function listEntries(request: Request, bucketId?: string) {
  const params = new URL(request.url).searchParams;
  const parsed = paging.safeParse(Object.fromEntries(params));
  if (
    !parsed.success ||
    params.size !== Object.keys(Object.fromEntries(params)).length
  )
    return null;
  const { folderId, cursor, sort, limit } = parsed.data;
  if (folderId && !bucketId) return null;
  const scope = {
    bucketId: bucketId ?? null,
    folderId: folderId ?? null,
    sort,
  };
  let after: z.infer<typeof position> | [] = [];
  if (cursor) {
    try {
      const token = JSON.parse(
        Buffer.from(cursor, "base64url").toString("utf8"),
      );
      if (token.scope !== JSON.stringify(scope)) return null;
      after = position.parse(token.position);
    } catch {
      return null;
    }
  }
  const db = await authClient(true);
  const { data, error } = await db.rpc("browse_workspace", {
    scope_in: scope,
    page_size: limit,
    sort_by: sort,
    cursor_in: after,
  });
  if (error) throw error;
  if (data === false) return false;
  const { entries, breadcrumb } = result.parse(data);
  const nextCursor =
    entries.length > limit
      ? Buffer.from(
          JSON.stringify({
            scope: JSON.stringify(scope),
            position: entries[limit - 1].position,
          }),
        ).toString("base64url")
      : null;
  return {
    data: entries.slice(0, limit).map((r) => r.item),
    meta: { breadcrumb, nextCursor },
  };
}
