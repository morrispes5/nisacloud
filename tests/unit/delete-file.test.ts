import { it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  profile: null as null | { id: string; role: "admin" | "demo" },
  file: null as null | Row,
  bucket: null as null | Row,
  op: null as null | Row,
  pending: [] as Row[],
  shared: [] as Row[],
  begin: { data: null as unknown, error: null as null | Row },
  rpcs: [] as { name: string; args: Row }[],
  audits: [] as Row[],
  cleaned: [] as string[],
  cleanFails: false,
  connected: 0,
}));
vi.mock("../../src/server/auth", () => ({
  currentProfile: async () => state.profile,
}));
vi.mock("../../src/server/limiter", () => ({
  allowWorkspace: async () => true,
}));
vi.mock("../../src/server/storage/b2", () => ({
  connectB2: async () => {
    state.connected++;
    return {};
  },
}));
vi.mock("../../src/server/storage/search", () => ({ searchFiles: vi.fn() }));
vi.mock("../../src/server/storage/read", () => ({ listEntries: vi.fn() }));
vi.mock("../../src/server/storage/management", () => ({ runBucket: vi.fn() }));
vi.mock("../../src/server/storage/upload-store", () => ({
  storage: () => {
    if (process.env.B2_ENABLE_UPLOAD !== "true")
      throw Error("STORAGE_DISABLED");
    return { kind: "s3" };
  },
  cleanKey: async (_client: unknown, bucket: string, key: string) => {
    if (state.cleanFails) throw Error("CLEANUP_PENDING");
    state.cleaned.push(bucket + "/" + key);
  },
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      if (table === "audit_events")
        return {
          insert: async (row: Row) => {
            state.audits.push(row);
            return { error: null };
          },
        };
      const value = () =>
        table === "files"
          ? state.file
          : table === "buckets"
            ? state.bucket
            : state.op;
      const chain = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        neq: () => chain,
        order: () => chain,
        limit: async () => ({
          data: table === "operations" ? state.pending : state.shared,
          error: null,
        }),
        maybeSingle: async () => ({ data: value(), error: null }),
        single: async () => ({ data: value(), error: null }),
      };
      return chain;
    },
    rpc: async (name: string, args: Row) => {
      state.rpcs.push({ name, args });
      if (name === "begin_delete") return state.begin;
      if (name === "finish_delete" && state.op) state.op.state = "done";
      return { data: null, error: null };
    },
  }),
}));
import { deleteFile, deleter } from "../../src/server/storage/delete-file";
import { manage } from "../../src/server/storage/handler";

const origin = "http://localhost:3000";
const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
const op = "9b2d4c1e-7f3a-4e8b-9c6d-1a2b3c4d5e6f";
const idem = "3e1f0a9b-2c4d-4e6f-8a1b-5c7d9e0f1a2b";
const key = "objects/root/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf";
const headers = {
  origin,
  host: "localhost:3000",
  "content-type": "application/json",
};
function remove(body: unknown, extra: Record<string, string> = {}) {
  return deleteFile(
    new Request(origin + "/api/v1/files/" + id, {
      method: "DELETE",
      body: JSON.stringify(body),
      headers: { ...headers, "idempotency-key": idem, ...extra },
    }),
    id,
  );
}
beforeEach(() => {
  Object.assign(process.env, {
    NEXT_PUBLIC_APP_URL: origin,
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test",
    SUPABASE_SECRET_KEY: "test",
    B2_ENABLE_DELETE: "true",
    B2_ENABLE_UPLOAD: "true",
  });
  state.profile = { id: "a", role: "admin" };
  state.file = {
    id,
    name: "Nilai Mahasiswa.pdf",
    bucket_id: "b",
    state: "ready",
  };
  state.bucket = {
    id: "b",
    name: "bucket-akademik",
    provider_name: "bucket-akademik-nc-0a1b2c3d",
    required: true,
    external_id: "remote",
  };
  state.op = { id: op, state: "pending", provider_ref: key, target_id: id };
  state.pending = [];
  state.shared = [];
  state.begin = { data: op, error: null };
  state.rpcs = [];
  state.audits = [];
  state.cleaned = [];
  state.cleanFails = false;
  state.connected = 0;
});

it("keeps object deletion off unless the delete flag is on", () => {
  process.env.B2_ENABLE_DELETE = "false";
  expect(() => deleter()).toThrow("STORAGE_DISABLED");
  process.env.B2_ENABLE_DELETE = "true";
  expect(deleter()).toEqual({ kind: "s3" });
});

it("deletes the B2 object in the resolved bucket, then settles the row", async () => {
  const response = await remove({ confirmation: "Nilai Mahasiswa.pdf" });
  expect(response.status).toBe(204);
  expect(state.cleaned).toEqual(["bucket-akademik-nc-0a1b2c3d/" + key]);
  expect(state.rpcs.map((r) => r.name)).toEqual([
    "begin_delete",
    "finish_delete",
  ]);
  expect(state.rpcs[0].args).toEqual({ actor: "a", file_id: id, idem });
  expect(state.rpcs[1].args).toEqual({
    actor: "a",
    operation: op,
    confirmed: true,
  });
});

it("rejects a wrong typed name before touching storage", async () => {
  const response = await remove({ confirmation: "nilai mahasiswa.pdf" });
  expect(response.status).toBe(409);
  expect((await response.json()).error.code).toBe("STATE_CONFLICT");
  expect(state.rpcs).toEqual([]);
  expect(state.cleaned).toEqual([]);
  expect(state.audits.at(-1)).toMatchObject({
    action: "delete_file",
    outcome: "denied",
  });
});

it("denies demo users and audits the attempt", async () => {
  state.profile = { id: "d", role: "demo" };
  const response = await remove({ confirmation: "Nilai Mahasiswa.pdf" });
  expect(response.status).toBe(403);
  expect(state.audits).toEqual([
    expect.objectContaining({ action: "delete_file", outcome: "denied" }),
  ]);
  expect(state.rpcs).toEqual([]);
});

it("validates the body, the key and the origin", async () => {
  expect((await remove({})).status).toBe(400);
  expect((await remove({ confirmation: "x", extra: 1 })).status).toBe(400);
  expect(
    (
      await remove(
        { confirmation: "Nilai Mahasiswa.pdf" },
        { "idempotency-key": "nope" },
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await remove(
        { confirmation: "Nilai Mahasiswa.pdf" },
        { origin: "https://evil.example" },
      )
    ).status,
  ).toBe(403);
  expect(state.rpcs).toEqual([]);
});

it("returns 503 STORAGE_DISABLED while the flag is off", async () => {
  process.env.B2_ENABLE_DELETE = "false";
  const response = await remove({ confirmation: "Nilai Mahasiswa.pdf" });
  expect(response.status).toBe(503);
  expect((await response.json()).error.code).toBe("STORAGE_DISABLED");
  expect(state.rpcs).toEqual([]);
});

it("maps missing files and active uploads to 404 and 409", async () => {
  state.file = null;
  expect((await remove({ confirmation: "Nilai Mahasiswa.pdf" })).status).toBe(
    404,
  );
  state.file = { id, name: "Nilai Mahasiswa.pdf", bucket_id: "b" };
  state.begin = { data: null, error: { message: "ACTIVE_UPLOAD" } };
  const busy = await remove({ confirmation: "Nilai Mahasiswa.pdf" });
  expect(busy.status).toBe(409);
  expect((await busy.json()).error.code).toBe("ACTIVE_UPLOAD");
  expect(state.cleaned).toEqual([]);
});

it("keeps the row in deleting and reports 202 when B2 fails", async () => {
  state.cleanFails = true;
  const response = await remove({ confirmation: "Nilai Mahasiswa.pdf" });
  expect(response.status).toBe(202);
  expect((await response.json()).data).toEqual({
    operationId: op,
    state: "pending",
  });
  expect(state.rpcs.map((r) => r.name)).toEqual(["begin_delete"]);
});

it("refuses to remove an object another file row still points to", async () => {
  state.shared = [{ id: "other" }];
  const response = await remove({ confirmation: "Nilai Mahasiswa.pdf" });
  expect(response.status).toBe(409);
  expect(state.cleaned).toEqual([]);
  expect(state.rpcs.map((r) => r.name)).toEqual(["begin_delete"]);
});

it("treats a retry of a finished delete as done without a second B2 call", async () => {
  state.op!.state = "done";
  state.file = { ...state.file!, state: "deleting" };
  const response = await remove({ confirmation: "Nilai Mahasiswa.pdf" });
  expect(response.status).toBe(204);
  expect(state.cleaned).toEqual([]);
});

function reconcile(body: unknown) {
  return manage(
    new Request(origin + "/api/v1/storage/reconcile", {
      method: "POST",
      body: JSON.stringify(body),
      headers,
    }),
    "reconcile",
  );
}

it("lists pending work in a dry run without contacting the provider", async () => {
  state.pending = [
    {
      id: op,
      kind: "delete_file",
      state: "pending",
      attempts: 1,
      last_error_code: null,
      target_id: id,
    },
  ];
  const response = await reconcile({ dryRun: true });
  expect(response.status).toBe(200);
  expect((await response.json()).data).toEqual([
    { id: op, kind: "delete_file", state: "pending", attempts: 1, code: null },
  ]);
  expect(state.connected).toBe(0);
  expect(state.cleaned).toEqual([]);
});

it("finishes a pending file delete during reconciliation", async () => {
  state.pending = [{ id: op, kind: "delete_file", target_id: id }];
  state.file = { bucket_id: "b" };
  const response = await reconcile({});
  expect((await response.json()).data).toEqual([{ id: op, state: "done" }]);
  expect(state.connected).toBe(0);
  expect(state.cleaned).toEqual(["bucket-akademik-nc-0a1b2c3d/" + key]);
  process.env.B2_ENABLE_DELETE = "false";
  state.cleaned = [];
  state.op!.state = "pending";
  expect((await (await reconcile({})).json()).data).toEqual([]);
  expect(state.cleaned).toEqual([]);
});
