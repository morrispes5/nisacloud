import "server-only";
import { z } from "zod";

const session = z.object({
  accountId: z.string(),
  authorizationToken: z.string().min(1),
  apiInfo: z.object({
    storageApi: z.object({
      apiUrl: z.string().regex(/^https:\/\/api[a-z0-9-]*\.backblazeb2\.com$/),
      allowed: z.object({
        buckets: z.array(z.unknown()).nullable(),
        namePrefix: z.string().nullable(),
        capabilities: z.array(z.string()),
      }),
    }),
  }),
});
const remote = z.object({
  accountId: z.string(),
  bucketId: z.string().min(1),
  bucketName: z.string(),
  bucketType: z.string(),
  bucketInfo: z.record(z.string(), z.unknown()),
  corsRules: z.array(
    z.object({
      allowedOrigins: z.array(z.string()),
      allowedOperations: z.array(z.string()),
      exposeHeaders: z.array(z.string()).nullable(),
    }),
  ),
});
type Remote = z.infer<typeof remote>;
export type ManagedBucket = {
  id: string;
  name: string;
  external_id: string | null;
  required: boolean;
};
export type Outcome = {
  remoteId: string;
  issue: "" | "NAME_CONFLICT" | "BUCKET_NOT_EMPTY";
};
export interface BucketStore {
  ensure(bucket: ManagedBucket): Promise<Outcome>;
  removeEmpty(bucket: ManagedBucket): Promise<Outcome>;
}
const methods = ["s3_get", "s3_head", "s3_put", "s3_post", "s3_delete"];
const root = "/b2api/v4/b2_";
const unavailable = () => new Error("PROVIDER_UNAVAILABLE");
async function request(
  url: string,
  token: string,
  body?: Record<string, unknown>,
) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { Authorization: token, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(7000),
  });
  const value = await response.json();
  if (!response.ok)
    throw new Error(
      response.status === 400 && value.code === "duplicate_bucket_name"
        ? "NAME_CONFLICT"
        : "PROVIDER_UNAVAILABLE",
    );
  return value;
}
// No credentials or storage endpoints cross the server boundary.
export async function connectB2(): Promise<BucketStore> {
  const {
    B2_ACCOUNT_ID: accountId,
    B2_APPLICATION_KEY_ID: key,
    B2_APPLICATION_KEY: secret,
    NEXT_PUBLIC_APP_URL: origin,
  } = process.env;
  if (
    process.env.B2_ENABLE_MANAGEMENT !== "true" ||
    !accountId ||
    !key ||
    !secret ||
    !origin ||
    new URL(origin).origin !== origin ||
    !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
    origin.includes("*")
  )
    throw unavailable();
  const auth = session.parse(
    await request(
      "https://api.backblazeb2.com" + root + "authorize_account",
      "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
    ),
  );
  const { apiUrl, allowed } = auth.apiInfo.storageApi;
  if (
    auth.accountId !== accountId ||
    allowed.buckets !== null ||
    allowed.namePrefix !== null ||
    !["listBuckets", "writeBuckets", "listFiles"].every((c) =>
      allowed.capabilities.includes(c),
    )
  )
    throw unavailable();
  const call = (method: string, body: Record<string, unknown>) =>
    request(apiUrl + root + method, auth.authorizationToken, body);
  async function lookup(name: string) {
    const { buckets } = z
      .object({ buckets: z.array(remote).max(1) })
      .parse(await call("list_buckets", { accountId, bucketName: name }));
    return buckets[0];
  }
  function verify(b: ManagedBucket, r: Remote) {
    if (
      r.accountId !== accountId ||
      r.bucketName !== b.name ||
      r.bucketType !== "allPrivate" ||
      r.bucketInfo.nisacloud !== b.id ||
      (b.external_id && r.bucketId !== b.external_id)
    )
      throw unavailable();
    const rule = r.corsRules[0];
    if (
      r.corsRules.length !== 1 ||
      rule.allowedOrigins.length !== 1 ||
      rule.allowedOrigins[0] !== origin ||
      !methods.every((m) => rule.allowedOperations.includes(m)) ||
      !rule.exposeHeaders?.some((h) => h.toLowerCase() === "etag")
    )
      throw unavailable();
    return { remoteId: r.bucketId, issue: "" } as const;
  }
  return {
    async ensure(b) {
      if (b.external_id) throw unavailable();
      const existing = await lookup(b.name);
      const conflict = { issue: "NAME_CONFLICT", remoteId: "" } as const;
      if (existing)
        return existing.bucketInfo.nisacloud === b.id
          ? verify(b, existing)
          : conflict;
      try {
        const created = remote.parse(
          await call("create_bucket", {
            accountId,
            bucketName: b.name,
            bucketType: "allPrivate",
            bucketInfo: { nisacloud: b.id },
            corsRules: [
              {
                corsRuleName: "nisacloud",
                allowedOrigins: [origin],
                allowedOperations: methods,
                allowedHeaders: ["content-type", "range", "x-amz-*"],
                exposeHeaders: ["ETag", "Location"],
                maxAgeSeconds: 300,
              },
            ],
          }),
        );
        return verify(b, created);
      } catch (e) {
        if (!(e instanceof Error) || e.message !== "NAME_CONFLICT") throw e;
        const retry = await lookup(b.name);
        return retry?.bucketInfo.nisacloud === b.id
          ? verify(b, retry)
          : conflict;
      }
    },
    async removeEmpty(b) {
      if (
        b.required ||
        !b.external_id ||
        process.env.B2_ENABLE_DELETE !== "true" ||
        !allowed.capabilities.includes("deleteBuckets")
      )
        throw unavailable();
      const r = await lookup(b.name);
      const bucketId = b.external_id;
      if (r) {
        verify(b, r);
        const checks = await Promise.all([
          call("list_file_versions", { bucketId, maxFileCount: 1 }),
          call("list_unfinished_large_files", { bucketId, maxFileCount: 1 }),
        ]);
        if (checks.some((v) => z.array(z.unknown()).parse(v.files).length))
          return { remoteId: bucketId, issue: "BUCKET_NOT_EMPTY" };
        const deleted = await call("delete_bucket", { accountId, bucketId });
        if (
          deleted.bucketId !== bucketId ||
          deleted.accountId !== accountId ||
          deleted.bucketName !== b.name
        )
          throw unavailable();
      }
      return { remoteId: bucketId, issue: "" };
    },
  };
}
