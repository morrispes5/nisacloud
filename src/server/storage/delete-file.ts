import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { S3Client } from "@aws-sdk/client-s3";
import { z } from "zod";
import { currentProfile } from "../auth";
import { settings, appOrigin } from "../config";
import { sameOrigin, jsonBody } from "../requests";
import { allowWorkspace } from "../limiter";
import type { Database } from "../database.types";
import { resolveBucket } from "./names";
import { cleanKey, storage } from "./upload-store";

type Db = SupabaseClient<Database>;
const confirmation = z.strictObject({
  confirmation: z.string().min(1).max(128),
});
// Object deletion shares the destructive-storage flag with bucket deletion.
export function deleter() {
  if (process.env.B2_ENABLE_DELETE !== "true") throw Error("STORAGE_DISABLED");
  return storage();
}
export async function bucketFor(db: Db, id: string) {
  const { data, error } = await db
    .from("buckets")
    .select("id,name,required,external_id,provider_name")
    .eq("id", id)
    .eq("state", "ready")
    .maybeSingle();
  if (error) throw error;
  const bucket = data && resolveBucket(data);
  if (!bucket?.external_id) throw Error("NOT_FOUND");
  return bucket.name;
}
// Removes every version of the object, then settles the database row.
// Returns false when the provider step must be retried by reconciliation.
export async function finishFileDelete(
  db: Db,
  client: S3Client,
  Bucket: string,
  actor: string,
  operation: string,
) {
  const { data: op, error } = await db
    .from("operations")
    .select("id,state,provider_ref,target_id")
    .eq("id", operation)
    .eq("actor_id", actor)
    .eq("kind", "delete_file")
    .single();
  if (error) throw error;
  if (op.state === "done") return true;
  if (!op.provider_ref) throw Error("STATE_CONFLICT");
  const shared = await db
    .from("files")
    .select("id")
    .eq("object_key", op.provider_ref)
    .neq("id", op.target_id)
    .limit(1);
  if (shared.error) throw shared.error;
  if (shared.data.length) throw Error("STATE_CONFLICT");
  try {
    await cleanKey(client, Bucket, op.provider_ref);
  } catch {
    return false;
  }
  const done = await db.rpc("finish_delete", {
    actor,
    operation,
    confirmed: true,
  });
  if (done.error) throw done.error;
  return true;
}
const codes: Record<string, number> = {
  NOT_FOUND: 404,
  STATE_CONFLICT: 409,
  ACTIVE_UPLOAD: 409,
};
export async function deleteFile(request: Request, id: string) {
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
  const invalid = () => fail(400, "VALIDATION_ERROR");
  try {
    if (!sameOrigin(request, appOrigin())) return fail(403, "CSRF");
    const profile = await currentProfile();
    if (!profile) return fail(401, "UNAUTHENTICATED");
    const actor = profile.id;
    if (!(await allowWorkspace(actor, true))) return fail(429, "RATE_LIMITED");
    if (!z.uuid().safeParse(id).success) return invalid();
    const input = confirmation.safeParse(await jsonBody(request));
    const key = z.uuid().safeParse(request.headers.get("idempotency-key"));
    if (!input.success || !key.success) return invalid();
    const db = createClient<Database>(
      settings()!.url,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    async function audit(outcome: string) {
      const { error } = await db.from("audit_events").insert({
        actor_id: actor,
        action: "delete_file",
        target_type: "file",
        target_id: id,
        outcome,
        request_id: rid,
      });
      if (error) throw Error("Audit unavailable");
    }
    if (profile.role !== "admin") {
      await audit("denied");
      return fail(403, "FORBIDDEN");
    }
    try {
      const { data: file, error } = await db
        .from("files")
        .select("id,name,bucket_id,state")
        .eq("id", id)
        .in("state", ["ready", "deleting"])
        .maybeSingle();
      if (error) throw error;
      if (!file) throw Error("NOT_FOUND");
      // The typed name must match exactly, as for buckets and folders.
      if (file.name !== input.data.confirmation.normalize())
        throw Error("STATE_CONFLICT");
      const client = deleter();
      const Bucket = await bucketFor(db, file.bucket_id);
      const begun = await db.rpc("begin_delete", {
        actor,
        file_id: id,
        idem: key.data,
      });
      if (begun.error)
        throw Error(
          begun.error.code === "P0002" ? "STATE_CONFLICT" : begun.error.message,
        );
      const operation = begun.data;
      if (await finishFileDelete(db, client, Bucket, actor, operation))
        return new Response(null, { status: 204, headers });
      return Response.json(
        {
          data: { operationId: operation, state: "pending" },
          meta: { requestId: rid },
        },
        { status: 202, headers },
      );
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (code === "STORAGE_DISABLED") return fail(503, code);
      if (Object.hasOwn(codes, code)) {
        await audit("denied");
        return fail(codes[code], code);
      }
      throw e;
    }
  } catch {
    return fail(503, "PROVIDER_UNAVAILABLE");
  }
}
