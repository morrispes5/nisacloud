import "server-only";
import { z } from "zod";
import { authClient } from "../auth";
import { parseSearch, searchCursor } from "@/lib/search";

const result = z.object({
  entries: z.array(
    z.object({
      item: z.record(z.string(), z.unknown()),
      position: z.tuple([z.string(), z.uuid()]),
    }),
  ),
});
// Literal filename search across the workspace or one bucket. Never logs or audits the term.
export async function searchFiles(request: Request) {
  const input = parseSearch(new URL(request.url).searchParams);
  if (!input) return null;
  const { term, bucketId, limit, after } = input;
  if (!term) return { data: [], meta: { nextCursor: null } };
  const db = await authClient(true);
  const { data, error } = await db.rpc("search_files", {
    term,
    scope_in: { bucketId },
    page_size: limit,
    cursor_in: after,
  });
  if (error) throw error;
  if (data === false) return false;
  const { entries } = result.parse(data);
  return {
    data: entries.slice(0, limit).map((r) => r.item),
    meta: {
      nextCursor:
        entries.length > limit
          ? searchCursor(term, bucketId, entries[limit - 1].position)
          : null,
    },
  };
}
