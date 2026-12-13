import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { currentProfile } from "../auth";
import { settings, appOrigin } from "../config";
import { sameOrigin, jsonBody } from "../requests";
import { allowWorkspace } from "../limiter";
import type { Database } from "../database.types";
import { connectB2 } from "./b2";
import { runBucket } from "./management";
import { listEntries } from "./read";
import { searchFiles } from "./search";
import { bucketFor, deleter, finishFileDelete } from "./delete-file";

const name = z
  .string()
  .trim()
  .normalize()
  .min(1)
  .max(128)
  .refine((s) => s !== "." && s !== ".." && !/[\/\\\p{Cc}]/u.test(s));
const confirmation = z.strictObject({ confirmation: name });
const schemas = {
  create_bucket: z.strictObject({
    name: z
      .string()
      .max(63)
      .regex(/^bucket-[a-z0-9][a-z0-9-]*$/)
      .refine((n) => !n.endsWith("-")),
    description: z.string().trim().max(300).optional(),
  }),
  create_folder: z.strictObject({
    name,
    parentId: z.uuid().nullable().optional(),
  }),
  delete_bucket: confirmation,
  delete_folder: confirmation,
  reconcile: z.strictObject({
    limit: z.number().int().min(1).max(20).default(1),
    dryRun: z.boolean().default(false),
  }),
};
type Action =
  keyof typeof schemas | "operation" | "buckets" | "children" | "search";
const conflicts = [
  "NAME_CONFLICT",
  "FOLDER_NOT_EMPTY",
  "BUCKET_NOT_EMPTY",
  "PROTECTED_BUCKET",
  "STATE_CONFLICT",
  "BUCKET_LIMIT",
  "DEPTH_LIMIT",
];
export async function manage(request: Request, action: Action, id?: string) {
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
  const ok = (data: unknown, status = 200) =>
    Response.json({ data, meta: { requestId: rid } }, { status, headers });
  const invalid = () => fail(400, "VALIDATION_ERROR");
  try {
    const write = request.method !== "GET";
    if (write && !sameOrigin(request, appOrigin())) return fail(403, "CSRF");
    const profile = await currentProfile();
    if (!profile) return fail(401, "UNAUTHENTICATED");
    const actor = profile.id;
    if (!(await allowWorkspace(actor, write))) return fail(429, "RATE_LIMITED");
    if (id !== undefined && !z.uuid().safeParse(id).success) return invalid();
    const db = createClient<Database>(
      settings()!.url,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    async function audit(outcome: string) {
      const result = await db.from("audit_events").insert({
        actor_id: actor,
        action,
        target_type:
          action === "search"
            ? "file"
            : action.includes("folder")
              ? "folder"
              : "bucket",
        outcome,
        request_id: rid,
      });
      if (result.error) throw Error("Audit unavailable");
    }
    if (action === "children" || action === "buckets" || action === "search") {
      const data =
        action === "search"
          ? await searchFiles(request)
          : await listEntries(request, id);
      if (data === null) return invalid();
      if (data === false) return fail(404, "NOT_FOUND");
      await audit("success");
      return Response.json(
        { ...data, meta: { ...data.meta, requestId: rid } },
        { headers },
      );
    }
    if (profile.role !== "admin") {
      await audit("denied");
      return fail(403, "FORBIDDEN");
    }
    if (action === "operation") {
      const { data, error } = await db
        .from("operations")
        .select("id,state,last_error_code")
        .eq("actor_id", actor)
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      return data
        ? ok({ id: data.id, state: data.state, code: data.last_error_code })
        : fail(404, "NOT_FOUND");
    }
    const raw = await jsonBody(request);
    if (action === "reconcile") {
      const input = schemas.reconcile.safeParse(raw);
      if (!input.success) return invalid();
      const ops = await db
        .from("operations")
        .select("*")
        .eq("actor_id", actor)
        .eq("state", "pending")
        .in("kind", ["create_bucket", "delete_bucket", "delete_file"])
        .order("updated_at")
        .limit(input.data.limit);
      if (!ops.data) throw Error();
      // A dry run reports pending work without contacting the provider.
      if (input.data.dryRun) {
        await audit("success");
        return ok(
          ops.data.map((op) => ({
            id: op.id,
            kind: op.kind,
            state: op.state,
            attempts: op.attempts,
            code: op.last_error_code,
          })),
        );
      }
      const buckets = ops.data.filter((op) => op.kind !== "delete_file");
      const store = buckets.length ? await connectB2() : null;
      const summary = [];
      for (const op of ops.data) {
        if (op.kind === "delete_file") {
          if (process.env.B2_ENABLE_DELETE !== "true") continue;
          const file = await db
            .from("files")
            .select("bucket_id")
            .eq("id", op.target_id)
            .eq("state", "deleting")
            .maybeSingle();
          if (file.error) throw file.error;
          if (!file.data) continue;
          const done = await finishFileDelete(
            db,
            deleter(),
            await bucketFor(db, file.data.bucket_id),
            actor,
            op.id,
          );
          summary.push({ id: op.id, state: done ? "done" : "pending" });
          continue;
        }
        if (
          op.kind === "delete_bucket" &&
          process.env.B2_ENABLE_DELETE !== "true"
        )
          continue;
        const result = await runBucket(db, store!, op, rid);
        summary.push({ id: result.id, state: result.state });
      }
      await audit("success");
      return ok(summary);
    }
    const input = schemas[action].safeParse(raw);
    const key = z.uuid().safeParse(request.headers.get("idempotency-key"));
    if (!input.success || !key.success) return invalid();
    const bucket = action.endsWith("_bucket");
    if (action === "delete_bucket" && process.env.B2_ENABLE_DELETE !== "true")
      return fail(503, "STORAGE_DISABLED");
    if (bucket && process.env.B2_ENABLE_MANAGEMENT !== "true")
      return fail(503, "STORAGE_DISABLED");
    const existing = await db
      .from("operations")
      .select("state")
      .eq("actor_id", actor)
      .eq("kind", action)
      .eq("idempotency_key", key.data)
      .maybeSingle();
    if (existing.error) throw existing.error;
    const store =
      bucket && (!existing.data || existing.data.state === "pending")
        ? await connectB2()
        : null;
    const change = await db.rpc("manage_entry", {
      actor,
      action_name: action,
      idem: key.data,
      rid,
      payload_in: id ? { ...input.data, id } : input.data,
    });
    if (change.error || !change.data) {
      const code =
        change.error?.code === "23505"
          ? "NAME_CONFLICT"
          : (change.error?.message ?? "");
      await audit("denied");
      if (code === "NOT_FOUND") return fail(404, code);
      if (code === "FORBIDDEN") return fail(403, code);
      if (conflicts.includes(code)) return fail(409, code);
      throw Error();
    }
    const op = store
      ? await runBucket(db, store, change.data, rid)
      : change.data;
    if (op.state === "pending")
      return ok({ operationId: op.id, state: op.state }, 202);
    if (op.state === "error")
      return fail(409, op.last_error_code ?? "STATE_CONFLICT");
    return action.startsWith("delete")
      ? new Response(null, { status: 204, headers })
      : ok(op.reply, 201);
  } catch {
    return fail(503, "PROVIDER_UNAVAILABLE");
  }
}
