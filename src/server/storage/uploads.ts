import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { currentProfile } from "../auth";
import { settings, appOrigin } from "../config";
import { sameOrigin, jsonBody } from "../requests";
import { allowWorkspace, allowSign } from "../limiter";
import type { Database } from "../database.types";
import { resolveBucket } from "./names";
import {
  checkParts,
  cleanKey,
  operation,
  promote,
  sign,
  signInput,
  storage,
} from "./upload-store";
import { maxBytes, mimeFor, multipartAt } from "@/lib/upload";

const reserve = z
  .strictObject({
    bucketId: z.uuid(),
    folderId: z.uuid().nullable().optional(),
    name: z
      .string()
      .trim()
      .normalize()
      .min(1)
      .max(128)
      .refine((x) => !/[\/\\\p{Cc}]/u.test(x)),
    sizeBytes: z.number().int().positive(),
    mimeType: z.string().max(128),
    conflictAction: z.enum(["rename", "overwrite"]).optional(),
    overwriteFileId: z.uuid().optional(),
  })
  .refine((x) => (x.conflictAction === "overwrite") === !!x.overwriteFileId);
const codes: Record<string, number> = {
  INVALID_FILE: 422,
  INVALID_PART: 422,
  QUOTA_EXCEEDED: 422,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  STATE_CONFLICT: 409,
  ACTIVE_UPLOAD: 409,
  NAME_CONFLICT: 409,
};
export async function upload(
  req: Request,
  action:
    "reserve" | "bind" | "sign" | "finalize" | "status" | "cancel" | "cleanup",
  sid = "",
) {
  const rid = crypto.randomUUID();
  const headers = { "Cache-Control": "private, no-store", "X-Request-Id": rid };
  const fail = (status: number, code: string, extra = {}) =>
    Response.json(
      {
        error: {
          code,
          message: "Upload request failed",
          requestId: rid,
          ...extra,
        },
      },
      {
        status,
        headers: status === 429 ? { ...headers, "Retry-After": "60" } : headers,
      },
    );
  const ok = (data: unknown, status = 200) =>
    Response.json({ data, meta: { requestId: rid } }, { status, headers });
  const invalid = () => fail(400, "VALIDATION_ERROR");
  try {
    if (req.method !== "GET" && !sameOrigin(req, appOrigin()))
      return fail(403, "CSRF");
    const user = await currentProfile();
    if (!user) return fail(401, "UNAUTHENTICATED");
    const actor = user.id;
    if (
      !(await (action === "sign"
        ? allowSign(actor)
        : allowWorkspace(actor, req.method !== "GET")))
    )
      return fail(429, "RATE_LIMITED");
    const db = createClient<Database>(
      settings()!.url,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    async function audit(outcome: string) {
      const { error } = await db.from("audit_events").insert({
        actor_id: actor,
        action: "upload_" + action,
        target_type: "upload",
        outcome,
        request_id: rid,
      });
      if (error) throw Error();
    }
    if (user.role !== "admin") {
      await audit("denied");
      return fail(403, "FORBIDDEN");
    }
    if (
      !["reserve", "cleanup"].includes(action) &&
      !z.uuid().safeParse(sid).success
    )
      return invalid();
    const body = req.method === "POST" ? await jsonBody(req) : {};
    if (
      !["reserve", "sign", "bind"].includes(action) &&
      !z.strictObject({}).safeParse(body).success
    )
      return invalid();
    async function bucket(id: string) {
      const { data } = await db
        .from("buckets")
        .select("id,name,required,external_id,provider_name")
        .eq("id", id)
        .eq("state", "ready")
        .maybeSingle();
      const b = data && resolveBucket(data);
      if (!b?.external_id) throw Error("NOT_FOUND");
      return b.name;
    }
    const transition = async (step: string, remote = "", id = sid) => {
      const { data, error } = await db.rpc("upload_transition", {
        actor,
        sid: id,
        step,
        remote,
        rid,
      });
      if (error) throw error;
      return data;
    };
    try {
      if (action === "reserve") {
        const parsed = reserve.safeParse(body),
          key = z.uuid().safeParse(req.headers.get("idempotency-key"));
        if (!parsed.success || !key.success) return invalid();
        const x = parsed.data;
        if (x.sizeBytes > maxBytes) return fail(413, "FILE_TOO_LARGE");
        if (mimeFor(x.name) !== x.mimeType) return fail(422, "INVALID_FILE");
        storage();
        await bucket(x.bucketId);
        const { data: s, error } = await db.rpc("reserve_upload", {
          actor,
          bucket: x.bucketId,
          folder: x.folderId ?? null,
          filename: x.name,
          bytes: x.sizeBytes,
          mime: x.mimeType,
          idem: key.data,
          overwrite_id: x.overwriteFileId ?? null,
        });
        if (error) {
          if (error.message === "NAME_CONFLICT") {
            await audit("conflict");
            const q = db
              .from("files")
              .select("id")
              .eq("bucket_id", x.bucketId)
              .eq("state", "ready")
              .eq("name_key", x.name.toLowerCase());
            const { data } = await (
              x.folderId
                ? q.eq("folder_id", x.folderId)
                : q.is("folder_id", null)
            ).maybeSingle();
            return fail(409, "NAME_CONFLICT", { existingFileId: data?.id });
          }
          throw error;
        }
        if (
          !["reserved", "uploading"].includes(s.state) ||
          Date.parse(s.expires_at) <= Date.now()
        )
          throw Error("STATE_CONFLICT");
        return ok(
          {
            sessionId: s.id,
            key: s.candidate_key,
            expiry: s.expires_at,
            mode: s.expected_bytes >= multipartAt ? "multipart" : "single",
          },
          201,
        );
      }
      if (action === "cleanup") {
        const client = storage();
        const now = new Date().toISOString();
        const stale = await db
          .from("upload_sessions")
          .select("*")
          .eq("actor_id", actor)
          .or(
            "state.eq.error,and(state.in.(reserved,uploading),expires_at.lt." +
              now +
              ")",
          )
          .or(
            "max_write_signature_expires_at.is.null,max_write_signature_expires_at.lt." +
              now,
          )
          .limit(3);
        if (stale.error) throw stale.error;
        let cleaned = 0;
        for (const row of stale.data) {
          const s = await transition("cancel", "", row.id);
          if (
            s.state !== "error" ||
            (s.max_write_signature_expires_at &&
              Date.parse(s.max_write_signature_expires_at) > Date.now())
          )
            continue;
          const b = await bucket(s.bucket_id);
          await cleanKey(client, b, s.candidate_key);
          await cleanKey(client, b, s.final_key);
          const { error } = await db.rpc("abort_upload", {
            actor,
            sid: s.id,
            confirmed: true,
          });
          if (error) throw error;
          cleaned++;
        }
        const ops = await db
          .from("operations")
          .select("*")
          .eq("actor_id", actor)
          .eq("state", "pending")
          .in("kind", ["cleanup_stage", "cleanup_old"])
          .order("created_at")
          .limit(5);
        if (ops.error) throw ops.error;
        for (const op of ops.data) {
          const { data: s } = await db
            .from("upload_sessions")
            .select("*")
            .eq("actor_id", actor)
            .eq("id", op.target_id)
            .eq("state", "completed")
            .maybeSingle();
          if (!s || !op.provider_ref || op.provider_ref === s.final_key)
            continue;
          if (
            op.kind === "cleanup_stage"
              ? op.provider_ref !== s.candidate_key ||
                Date.parse(s.max_write_signature_expires_at ?? "") > Date.now()
              : !op.provider_ref.startsWith("objects/")
          )
            continue;
          const active = await db
            .from("files")
            .select("id")
            .eq("object_key", op.provider_ref)
            .limit(1);
          if (!active.data || active.data.length) continue;
          await cleanKey(client, await bucket(s.bucket_id), op.provider_ref);
          const { error } = await db.rpc("finish_cleanup", {
            actor,
            operation: op.id,
            confirmed: true,
          });
          if (error) throw error;
          cleaned++;
        }
        await audit("success");
        return ok({ cleaned });
      }
      const { data: s, error } = await db
        .from("upload_sessions")
        .select("*")
        .eq("id", sid)
        .eq("actor_id", actor)
        .maybeSingle();
      if (error) throw error;
      if (!s) return fail(404, "NOT_FOUND");
      if (action === "status") {
        await audit("success");
        return ok({ state: s.state, expiry: s.expires_at });
      }
      if (action === "cancel") {
        await transition("cancel");
        return ok({ state: "cleanup" }, 202);
      }
      const client = storage(),
        b = await bucket(s.bucket_id);
      if (action === "bind") {
        const input = z
          .strictObject({ uploadId: z.string().min(1).max(1024) })
          .safeParse(body);
        if (!input.success) return invalid();
        if (
          s.state !== "uploading" ||
          s.expected_bytes < multipartAt ||
          (s.provider_upload_id && s.provider_upload_id !== input.data.uploadId)
        )
          throw Error("STATE_CONFLICT");
        await checkParts(client, b, s, input.data.uploadId, false);
        await transition("bind", input.data.uploadId);
        return ok({ bound: true });
      }
      if (action === "sign") {
        const input = signInput.safeParse(body);
        if (!input.success) return invalid();
        const kind = operation(s, input.data);
        const result = await sign(client, b, s, input.data);
        await transition(kind, input.data.uploadId);
        return Response.json(result, { headers });
      }
      if (s.state === "verifying") return ok({ state: s.state }, 202);
      const claimed = await transition("verify");
      if (claimed.state !== "completed") {
        try {
          const tag = await promote(client, b, claimed);
          const result = await db.rpc("finalize_upload", {
            actor,
            sid,
            verified_bytes: s.expected_bytes,
            verified_key: s.final_key,
            verified_etag: tag,
          });
          if (result.error) throw result.error;
        } catch (err) {
          await db.rpc("fail_upload", { actor, sid, rid });
          throw err;
        }
      }
      const file = await db
        .from("files")
        .select(
          "id,bucketId:bucket_id,folderId:folder_id,name,sizeBytes:size_bytes,mimeType:mime_type,createdAt:created_at,updatedAt:updated_at",
        )
        .eq("bucket_id", s.bucket_id)
        .eq("object_key", s.final_key)
        .eq("state", "ready")
        .maybeSingle();
      if (!file.data) throw Error("NOT_FOUND");
      return ok(file.data);
    } catch (e) {
      await audit("denied");
      const code = (e as { message?: string })?.message;
      if (code && Object.hasOwn(codes, code)) return fail(codes[code], code);
      throw e;
    }
  } catch {
    return fail(503, "PROVIDER_UNAVAILABLE");
  }
}
