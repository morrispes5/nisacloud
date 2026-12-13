import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { connectB2 } from "../../src/server/storage/b2";
vi.mock("server-only", () => ({}));
const origin = "http://localhost:3000";
const remote = {
  accountId: "sandbox",
  bucketId: "physical",
  bucketName: "bucket-test",
  bucketType: "allPrivate",
  bucketInfo: { nisacloud: "managed" },
  corsRules: [
    {
      allowedOrigins: [origin],
      allowedOperations: [
        "s3_get",
        "s3_head",
        "s3_put",
        "s3_post",
        "s3_delete",
      ],
      exposeHeaders: ["ETag"],
    },
  ],
};
const local = {
  id: "managed",
  name: "bucket-test",
  external_id: "physical",
  required: false,
};
const fresh = { ...local, external_id: null };
const auth = {
  accountId: "sandbox",
  authorizationToken: "test",
  apiInfo: {
    storageApi: {
      apiUrl: "https://api001.backblazeb2.com",
      allowed: {
        buckets: null,
        namePrefix: null,
        capabilities: [
          "listBuckets",
          "writeBuckets",
          "listFiles",
          "deleteBuckets",
        ],
      },
    },
  },
};
const http = vi.fn();
function replies(...values: unknown[]) {
  for (const v of values) http.mockResolvedValueOnce(Response.json(v));
}
beforeEach(() => {
  vi.stubGlobal("fetch", http);
  for (const [key, value] of Object.entries({
    B2_ENABLE_MANAGEMENT: "true",
    B2_ENABLE_DELETE: "true",
    B2_ACCOUNT_ID: "sandbox",
    B2_APPLICATION_KEY_ID: "local",
    B2_APPLICATION_KEY: "test",
    NEXT_PUBLIC_APP_URL: origin,
  }))
    vi.stubEnv(key, value);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  http.mockReset();
});
it("keeps remote access opt-in and pins the account", async () => {
  vi.stubEnv("B2_ENABLE_MANAGEMENT", "false");
  await expect(connectB2()).rejects.toThrow();
  expect(http).not.toHaveBeenCalled();
  vi.stubEnv("B2_ENABLE_MANAGEMENT", "true");
  replies({ ...auth, accountId: "wrong" });
  await expect(connectB2()).rejects.toThrow();
});
it("requests private exact-origin buckets and recovers lost create responses", async () => {
  replies(auth, { buckets: [] }, remote, { buckets: [remote] });
  const store = await connectB2();
  expect(await store.ensure(fresh)).toEqual({
    remoteId: "physical",
    issue: "",
  });
  expect(JSON.parse(http.mock.calls[2][1].body)).toMatchObject({
    bucketType: "allPrivate",
    bucketInfo: remote.bucketInfo,
    corsRules: [{ allowedOrigins: [origin] }],
  });
  expect((await store.ensure(fresh)).remoteId).toBe("physical");
  expect(http).toHaveBeenCalledTimes(4);
});
it("never adopts a colliding name or accepts public or wildcard CORS state", async () => {
  replies(
    auth,
    { buckets: [{ ...remote, bucketInfo: {} }] },
    { buckets: [{ ...remote, bucketType: "allPublic" }] },
    {
      buckets: [
        {
          ...remote,
          corsRules: [{ ...remote.corsRules[0], allowedOrigins: ["*"] }],
        },
      ],
    },
  );
  const store = await connectB2();
  expect((await store.ensure(fresh)).issue).toBe("NAME_CONFLICT");
  await expect(store.ensure(fresh)).rejects.toThrow();
  await expect(store.ensure(fresh)).rejects.toThrow();
});
it("rejects protected IDs, identity drift, historical versions and unfinished uploads", async () => {
  replies(
    auth,
    { buckets: [remote] },
    { buckets: [remote] },
    { files: [{}] },
    { files: [] },
    { buckets: [remote] },
    { files: [] },
    { files: [{}] },
  );
  const store = await connectB2();
  await expect(
    store.removeEmpty({ ...local, required: true }),
  ).rejects.toThrow();
  await expect(
    store.removeEmpty({ ...local, external_id: "other" }),
  ).rejects.toThrow();
  for (let i = 0; i < 2; i++)
    expect((await store.removeEmpty(local)).issue).toBe("BUCKET_NOT_EMPTY");
  expect(http.mock.calls.some((c) => c[0].endsWith("delete_bucket"))).toBe(
    false,
  );
});
it("removes only the verified empty ID and handles an already absent bucket", async () => {
  replies(auth, { buckets: [remote] }, { files: [] }, { files: [] }, remote, {
    buckets: [],
  });
  const store = await connectB2();
  for (let i = 0; i < 2; i++)
    expect((await store.removeEmpty(local)).issue).toBe("");
  expect(JSON.parse(http.mock.calls[4][1].body)).toEqual({
    accountId: "sandbox",
    bucketId: "physical",
  });
});

import { resolveBucket } from "../../src/server/storage/names";
it("only resolves approved names with the exact private suffix format", () => {
  const logical = { ...local, name: "bucket-materi", required: true };
  const mapped = { ...logical, provider_name: "bucket-materi-nc-1234abcd" };
  expect(resolveBucket(mapped)?.name).toBe(mapped.provider_name);
  expect(resolveBucket({ ...mapped, required: false })).toBeNull();
  expect(
    resolveBucket({ ...mapped, provider_name: "bucket-arsip-nc-1234abcd" }),
  ).toBeNull();
  expect(
    resolveBucket({ ...mapped, provider_name: "bucket-materi-nc-1234abcd/" }),
  ).toBeNull();
  expect(resolveBucket({ ...local, provider_name: local.name })?.name).toBe(
    local.name,
  );
});
