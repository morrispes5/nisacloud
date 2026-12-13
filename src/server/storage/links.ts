import "server-only";
import { createClient } from "@supabase/supabase-js";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
import { authClient, currentProfile } from "../auth";
import { settings, appOrigin } from "../config";
import { sameOrigin, jsonBody } from "../requests";
import { allowWorkspace } from "../limiter";
import type { Database } from "../database.types";
import { resolveBucket } from "./names";
import { formats } from "../../lib/upload.ts";

export type Purpose = "preview" | "download" | "share";
export const linkInput = z.strictObject({
  purpose: z.enum(["preview", "download"]),
});
// Preview, download and admin share lifetimes from STORAGE_SPEC.
export const lifetimes: Record<Purpose, number> = {
  preview: 300,
  download: 300,
  share: 600,
};
const finalKey =
  /^objects\/(root|[a-f0-9-]{36})\/[a-f0-9-]{36}\.(pdf|xlsx|docx|jpg|jpeg)$/;
export function previewable(mime: string) {
  return mime === "application/pdf" || mime === "image/jpeg";
}
// RFC 6266 header with an ASCII fallback and the exact UTF-8 name.
export function disposition(kind: "inline" | "attachment", name: string) {
  const fallback = name.replace(/[^\x20-\x7e]|["\\%;]/g, "_");
  const exact = encodeURIComponent(name).replace(
    /['()*]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
  );
  return kind + '; filename="' + fallback + "\"; filename*=UTF-8''" + exact;
}
export function reader() {
  const {
    B2_APPLICATION_KEY_ID: accessKeyId,
    B2_APPLICATION_KEY: secretAccessKey,
    B2_REGION: region,
  } = process.env;
  if (
    process.env.B2_ENABLE_READ !== "true" ||
    !accessKeyId ||
    !secretAccessKey ||
    !region ||
    !/^[a-z]{2}-[a-z]+-\d{3}$/.test(region)
  )
    throw Error("STORAGE_DISABLED");
  return new S3Client({
    region,
    endpoint: "https://s3." + region + ".backblazeb2.com",
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    maxAttempts: 1,
  });
}
export async function signRead(
  client: S3Client,
  Bucket: string,
  file: { object_key: string; name: string; mime_type: string },
  purpose: Purpose,
  now = Date.now(),
) {
  if (
    !finalKey.test(file.object_key) ||
    !Object.values(formats).includes(file.mime_type) ||
    (purpose === "preview" && !previewable(file.mime_type))
  )
    throw Error("INVALID_FILE");
  const expiresIn = lifetimes[purpose];
  const url = await getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket,
      Key: file.object_key,
      ResponseContentType: file.mime_type,
      ResponseContentDisposition: disposition(
        purpose === "preview" ? "inline" : "attachment",
        file.name,
      ),
      ResponseCacheControl: "private, no-store",
    }),
    { expiresIn, signingDate: new Date(now) },
  );
  return { url, expiresAt: new Date(now + expiresIn * 1000).toISOString() };
}
export async function fileLink(
  request: Request,
  action: "link" | "share",
  id: string,
) {
  const rid = crypto.randomUUID();
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Request-Id": rid,
  };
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
    if (!(await allowWorkspace(actor, action === "share")))
      return fail(429, "RATE_LIMITED");
    if (!z.uuid().safeParse(id).success) return invalid();
    const raw = await jsonBody(request);
    const input =
      action === "share"
        ? z
            .strictObject({})
            .transform(() => ({ purpose: "share" as const }))
            .safeParse(raw)
        : linkInput.safeParse(raw);
    if (!input.success) return invalid();
    const purpose: Purpose = input.data.purpose;
    const db = createClient<Database>(
      settings()!.url,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    // Audit keeps IDs and purpose only, never the signed URL.
    async function audit(outcome: string) {
      const { error } = await db.from("audit_events").insert({
        actor_id: actor,
        action: action === "share" ? "file_share" : "file_link",
        target_type: "file",
        target_id: id,
        outcome,
        request_id: rid,
        details: { purpose },
      });
      if (error) throw Error("Audit unavailable");
    }
    if (action === "share" && profile.role !== "admin") {
      await audit("denied");
      return fail(403, "FORBIDDEN");
    }
    if (process.env.B2_ENABLE_READ !== "true")
      return fail(503, "STORAGE_DISABLED");
    // Row-level security decides visibility before the service lookup.
    const visible = await (
      await authClient(true)
    )
      .from("files")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (visible.error) throw visible.error;
    if (!visible.data) return fail(404, "NOT_FOUND");
    const { data: file, error } = await db
      .from("files")
      .select("object_key,name,mime_type,bucket_id")
      .eq("id", id)
      .eq("state", "ready")
      .maybeSingle();
    if (error) throw error;
    if (!file) return fail(404, "NOT_FOUND");
    const { data: row, error: missing } = await db
      .from("buckets")
      .select("id,name,required,external_id,provider_name")
      .eq("id", file.bucket_id)
      .eq("state", "ready")
      .maybeSingle();
    if (missing) throw missing;
    const bucket = row && resolveBucket(row);
    if (!bucket?.external_id) return fail(404, "NOT_FOUND");
    if (purpose === "preview" && !previewable(file.mime_type)) {
      await audit("denied");
      return invalid();
    }
    const link = await signRead(reader(), bucket.name, file, purpose);
    await audit("success");
    return Response.json(
      { data: { ...link, purpose }, meta: { requestId: rid } },
      { headers },
    );
  } catch (e) {
    if (e instanceof Error && e.message === "STORAGE_DISABLED")
      return fail(503, "STORAGE_DISABLED");
    return fail(503, "PROVIDER_UNAVAILABLE");
  }
}
