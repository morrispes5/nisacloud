import { z } from "zod";

export const searchMax = 128;
const query = z.strictObject({
  q: z.string().max(searchMax).default(""),
  bucketId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().min(1).max(2048).optional(),
});
const position = z.tuple([z.string(), z.uuid()]);
type Position = z.infer<typeof position>;

// Terms are matched literally; trimming keeps accidental spaces from hiding results.
export function normalizeTerm(value: string) {
  return value.normalize().trim();
}
function scopeOf(term: string, bucketId: string | null) {
  return JSON.stringify([term.toLowerCase(), bucketId]);
}
export function searchCursor(
  term: string,
  bucketId: string | null,
  after: Position,
) {
  return Buffer.from(
    JSON.stringify({ scope: scopeOf(term, bucketId), position: after }),
  ).toString("base64url");
}
export function parseSearch(params: URLSearchParams) {
  const raw = Object.fromEntries(params);
  if (params.size !== Object.keys(raw).length) return null;
  const parsed = query.safeParse(raw);
  if (!parsed.success) return null;
  const term = normalizeTerm(parsed.data.q);
  const bucketId = parsed.data.bucketId ?? null;
  let after: Position | [] = [];
  if (parsed.data.cursor) {
    if (!term) return null;
    try {
      const token = JSON.parse(
        Buffer.from(parsed.data.cursor, "base64url").toString("utf8"),
      );
      if (token.scope !== scopeOf(term, bucketId)) return null;
      after = position.parse(token.position);
    } catch {
      return null;
    }
  }
  return { term, bucketId, limit: parsed.data.limit, after };
}
