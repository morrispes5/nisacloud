import "server-only";
import { z } from "zod";
import { authClient, currentProfile } from "./auth";
import { allowWorkspace } from "./limiter";

// Only these detail keys leave the server; everything else in details is dropped.
const detailKeys = ["purpose"] as const;
const position = z.tuple([
  z.iso.datetime({ offset: true, local: false }),
  z.uuid(),
]);
const query = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().max(200).optional(),
  action: z
    .string()
    .regex(/^[a-z_]{1,40}$/)
    .optional(),
  outcome: z.enum(["success", "pending", "denied", "conflict"]).optional(),
});
export type AuditQuery = {
  limit: number;
  after: [string, string] | null;
  action?: string;
  outcome?: string;
};
export function auditCursor(at: string, id: string) {
  return Buffer.from(JSON.stringify([at, id])).toString("base64url");
}
export function parseAudit(params: URLSearchParams): AuditQuery | null {
  const raw: Record<string, string> = {};
  for (const [key, value] of params) {
    if (Object.hasOwn(raw, key)) return null;
    raw[key] = value;
  }
  const input = query.safeParse(raw);
  if (!input.success) return null;
  let after: [string, string] | null = null;
  if (input.data.cursor) {
    try {
      const decoded = position.safeParse(
        JSON.parse(
          Buffer.from(input.data.cursor, "base64url").toString("utf8"),
        ),
      );
      if (!decoded.success) return null;
      after = decoded.data;
    } catch {
      return null;
    }
  }
  const { limit, action, outcome } = input.data;
  return { limit, after, action, outcome };
}
type Row = {
  id: string;
  created_at: string;
  actor_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  outcome: string;
  details: unknown;
};
export function redact(row: Row) {
  const details: Record<string, string> = {};
  if (row.details && typeof row.details === "object")
    for (const key of detailKeys) {
      const value = (row.details as Record<string, unknown>)[key];
      if (typeof value === "string" && value.length <= 40) details[key] = value;
    }
  return {
    id: row.id,
    createdAt: row.created_at,
    actorId: row.actor_id,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    outcome: row.outcome,
    details,
  };
}
export type AuditEntry = ReturnType<typeof redact>;
// Newest first; keyset on (created_at desc, id asc) matching the audit_page index.
export async function listAudit(input: AuditQuery) {
  const db = await authClient(true);
  let request = db
    .from("audit_events")
    .select(
      "id,created_at,actor_id,action,target_type,target_id,outcome,details",
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(input.limit + 1);
  if (input.action) request = request.eq("action", input.action);
  if (input.outcome) request = request.eq("outcome", input.outcome);
  if (input.after) {
    const [at, id] = input.after;
    request = request.or(
      `created_at.lt."${at}",and(created_at.eq."${at}",id.gt.${id})`,
    );
  }
  const { data, error } = await request;
  if (error) throw error;
  const rows = data.slice(0, input.limit);
  const last = rows.at(-1);
  return {
    data: rows.map(redact),
    nextCursor:
      data.length > input.limit && last
        ? auditCursor(last.created_at, last.id)
        : null,
  };
}
export async function auditResponse(request: Request) {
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
    if (profile.role !== "admin") return fail(403, "FORBIDDEN");
    if (!(await allowWorkspace(profile.id, false)))
      return fail(429, "RATE_LIMITED");
    const input = parseAudit(new URL(request.url).searchParams);
    if (!input) return fail(400, "VALIDATION_ERROR");
    const page = await listAudit(input);
    return Response.json(
      {
        data: page.data,
        meta: { requestId: rid, nextCursor: page.nextCursor },
      },
      { headers },
    );
  } catch {
    return fail(503, "PROVIDER_UNAVAILABLE");
  }
}
