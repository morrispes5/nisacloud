import { it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
  redis: new Map<string, unknown>(),
  redisDown: false,
  sets: [] as { key: string; ex: number }[],
  loads: 0,
  revision: 7,
  profile: { id: "11111111-1111-4111-8111-111111111111", role: "admin" } as {
    id: string;
    role: string;
    displayName?: string;
  } | null,
  allow: true as boolean | Error,
  auditRows: [] as Record<string, unknown>[],
  auditCalls: [] as [string, unknown[]][],
}));
vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get(key: string) {
      if (state.redisDown) throw Error("down");
      return state.redis.get(key) ?? null;
    }
    async set(key: string, value: unknown, opts: { ex: number }) {
      if (state.redisDown) throw Error("down");
      state.sets.push({ key, ex: opts.ex });
      state.redis.set(key, value);
    }
  },
}));
vi.mock("../../src/server/config", () => ({
  settings: () => ({ url: "https://db.example.test", key: "k" }),
}));
vi.mock("../../src/server/limiter", () => ({
  allowWorkspace: async () => {
    if (state.allow instanceof Error) throw state.allow;
    return state.allow;
  },
}));
const bucketA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  bucketB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
// Chainable query stub that records calls and resolves to the table's rows.
function chain(result: () => unknown, log?: [string, unknown[]][]) {
  const target: Record<string, unknown> = {};
  const proxy: unknown = new Proxy(target, {
    get(_, prop) {
      if (prop === "then")
        return (resolve: (v: unknown) => void) => resolve(result());
      return (...args: unknown[]) => {
        log?.push([String(prop), args]);
        if (prop === "single") return Promise.resolve(result());
        return proxy;
      };
    },
  });
  return proxy;
}
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) =>
      chain(() => {
        if (table === "workspace_quota")
          return {
            data: {
              limitBytes: 1073741824,
              usedBytes: 700,
              reservedBytes: 100,
              cleanupBytes: 0,
              revision: state.revision,
            },
            error: null,
          };
        state.loads++;
        if (table === "buckets")
          return {
            data: [
              { id: bucketB, name: "bucket-materi" },
              { id: bucketA, name: "bucket-akademik" },
            ],
            error: null,
          };
        if (table === "folders") return { data: null, count: 3, error: null };
        return {
          data: [
            {
              bucket_id: bucketA,
              size_bytes: 300,
              mime_type: "application/pdf",
            },
            { bucket_id: bucketA, size_bytes: 100, mime_type: "image/jpeg" },
            {
              bucket_id: bucketB,
              size_bytes: 300,
              mime_type:
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            },
          ],
          error: null,
        };
      }),
  }),
}));
vi.mock("../../src/server/auth", () => ({
  currentProfile: async () => state.profile,
  authClient: async () => ({
    from: () =>
      chain(() => ({ data: state.auditRows, error: null }), state.auditCalls),
  }),
}));
import { summarize, loadStats, statsResponse } from "../../src/server/stats";
import { statsKey } from "../../src/server/cache";
import {
  parseAudit,
  redact,
  auditCursor,
  auditResponse,
} from "../../src/server/audit";

beforeEach(() => {
  state.redis.clear();
  state.redisDown = false;
  state.sets = [];
  state.loads = 0;
  state.revision = 7;
  state.allow = true;
  state.profile = {
    id: "11111111-1111-4111-8111-111111111111",
    role: "admin",
  };
  state.auditRows = [];
  state.auditCalls = [];
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "t";
  delete process.env.VERCEL_ENV;
});

it("sums ready files per bucket and per type, ignoring unknown buckets", () => {
  const quota = {
    limitBytes: 10,
    usedBytes: 0,
    reservedBytes: 0,
    cleanupBytes: 0,
    revision: 0,
  };
  const s = summarize(
    [{ id: bucketA, name: "bucket-akademik" }],
    2,
    [
      { bucket_id: bucketA, size_bytes: 5, mime_type: "application/pdf" },
      { bucket_id: bucketB, size_bytes: 9, mime_type: "application/pdf" },
    ],
    quota,
  );
  expect(s.totals).toEqual({ buckets: 1, folders: 2, files: 1, bytes: 5 });
  expect(s.types.find((k) => k.kind === "pdf")).toEqual({
    kind: "pdf",
    files: 1,
    bytes: 5,
  });
  expect(s.truncated).toBe(false);
});

it("caches stats per role, actor and revision for 60 seconds", async () => {
  const profile = state.profile!;
  const first = await loadStats(profile);
  expect(first.source).toBe("db");
  expect(first.value.totals).toEqual({
    buckets: 2,
    folders: 3,
    files: 3,
    bytes: 700,
  });
  expect(first.value.buckets.map((b) => [b.name, b.files, b.bytes])).toEqual([
    ["bucket-akademik", 2, 400],
    ["bucket-materi", 1, 300],
  ]);
  expect(state.sets).toEqual([
    { key: statsKey("admin", profile.id, 7), ex: 60 },
  ]);
  expect(statsKey("admin", profile.id, 7)).toBe(
    "nisacloud:local:v1:stats:admin:" + profile.id + ":7",
  );
  const loads = state.loads;
  const second = await loadStats(profile);
  expect(second.source).toBe("cache");
  expect(state.loads).toBe(loads);
  // A write bumps the revision, so the next read misses and reloads fresh counts.
  state.revision = 8;
  const third = await loadStats(profile);
  expect(third.source).toBe("db");
  expect(state.loads).toBeGreaterThan(loads);
});

it("falls back to the database when Redis is down or malformed", async () => {
  state.redisDown = true;
  const down = await loadStats(state.profile!);
  expect(down.source).toBe("db");
  expect(down.value.totals.files).toBe(3);
  state.redisDown = false;
  state.redis.set(statsKey("admin", state.profile!.id, 7), { bogus: true });
  expect((await loadStats(state.profile!)).source).toBe("db");
  delete process.env.UPSTASH_REDIS_REST_URL;
  expect((await loadStats(state.profile!)).source).toBe("db");
});

it("stats endpoint needs a session, answers no-store and maps limits", async () => {
  state.profile = null;
  expect((await statsResponse()).status).toBe(401);
  state.profile = { id: "22222222-2222-4222-8222-222222222222", role: "demo" };
  const ok = await statsResponse();
  expect(ok.status).toBe(200);
  expect(ok.headers.get("cache-control")).toBe("private, no-store");
  expect((await ok.json()).data.totals.files).toBe(3);
  state.allow = false;
  const limited = await statsResponse();
  expect(limited.status).toBe(429);
  expect(limited.headers.get("retry-after")).toBe("60");
});

it("audit query validates filters and cursors strictly", () => {
  expect(parseAudit(new URLSearchParams())).toEqual({
    limit: 50,
    after: null,
    action: undefined,
    outcome: undefined,
  });
  const cursor = auditCursor(
    "2026-12-13T10:00:00.123456+00:00",
    "33333333-3333-4333-8333-333333333333",
  );
  expect(
    parseAudit(new URLSearchParams({ cursor, outcome: "denied", limit: "10" })),
  ).toMatchObject({ limit: 10, outcome: "denied" });
  const bads: Record<string, string>[] = [
    { limit: "101" },
    { outcome: "anything" },
    { action: "DROP TABLE" },
    { cursor: "not-a-cursor" },
    { cursor: Buffer.from('["x","y"]').toString("base64url") },
    { extra: "1" },
  ];
  for (const bad of bads)
    expect(parseAudit(new URLSearchParams(bad))).toBeNull();
  expect(parseAudit(new URLSearchParams("limit=1&limit=2"))).toBeNull();
});

it("audit entries keep allowlisted details only", () => {
  const entry = redact({
    id: "44444444-4444-4444-8444-444444444444",
    created_at: "2026-12-13T10:00:00+00:00",
    actor_id: null,
    action: "file_link",
    target_type: "file",
    target_id: null,
    outcome: "success",
    details: {
      purpose: "download",
      url: "https://signed.example/?X-Amz-Signature=secret",
      email: "someone@example.test",
    },
  });
  expect(entry.details).toEqual({ purpose: "download" });
  expect(JSON.stringify(entry)).not.toContain("secret");
});

it("audit endpoint is admin only and pages by keyset", async () => {
  const req = (q = "") =>
    new Request("https://app.example.test/api/v1/audit" + q);
  state.profile = { id: "22222222-2222-4222-8222-222222222222", role: "demo" };
  expect((await auditResponse(req())).status).toBe(403);
  state.profile = {
    id: "11111111-1111-4111-8111-111111111111",
    role: "admin",
  };
  expect((await auditResponse(req("?limit=0"))).status).toBe(400);
  state.auditRows = [1, 2, 3].map((n) => ({
    id: `5555555${n}-5555-4555-8555-555555555555`,
    created_at: `2026-12-13T10:00:0${n}+00:00`,
    actor_id: null,
    action: "delete_file",
    target_type: "file",
    target_id: null,
    outcome: "success",
    details: {},
  }));
  const page = await auditResponse(req("?limit=2&outcome=success"));
  expect(page.status).toBe(200);
  const body = await page.json();
  expect(body.data).toHaveLength(2);
  expect(body.meta.nextCursor).toBe(
    auditCursor(
      "2026-12-13T10:00:02+00:00",
      "55555552-5555-4555-8555-555555555555",
    ),
  );
  expect(state.auditCalls).toContainEqual(["eq", ["outcome", "success"]]);
  expect(state.auditCalls).toContainEqual(["limit", [3]]);
  state.auditCalls = [];
  await auditResponse(req("?cursor=" + body.meta.nextCursor));
  const or = state.auditCalls.find(([m]) => m === "or");
  expect(or?.[1][0]).toBe(
    'created_at.lt."2026-12-13T10:00:02+00:00",and(created_at.eq."2026-12-13T10:00:02+00:00",id.gt.55555552-5555-4555-8555-555555555555)',
  );
  state.allow = Error("Rate limiter unavailable");
  expect((await auditResponse(req())).status).toBe(503);
});
