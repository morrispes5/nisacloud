import { it, expect, vi, beforeEach } from "vitest";
import { S3Client } from "@aws-sdk/client-s3";
vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({
  profile: null as null | { id: string; role: "admin" | "demo" },
  visible: true,
  file: null as null | Record<string, string>,
  bucket: null as null | Record<string, unknown>,
  audits: [] as Record<string, unknown>[],
}));
vi.mock("../../src/server/auth", () => ({
  currentProfile: async () => state.profile,
  authClient: async () => ({
    from: () => query(() => (state.visible ? { id: "x" } : null)),
  }),
}));
vi.mock("../../src/server/limiter", () => ({
  allowWorkspace: async () => true,
  allowLink: async () => true,
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) =>
      table === "audit_events"
        ? {
            insert: async (row: Record<string, unknown>) => {
              state.audits.push(row);
              return { error: null };
            },
          }
        : query(() => (table === "files" ? state.file : state.bucket)),
  }),
}));
function query(value: () => unknown) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => ({ data: value(), error: null }),
  };
  return chain;
}
import {
  disposition,
  fileLink,
  previewable,
  reader,
  signRead,
} from "../../src/server/storage/links";

const origin = "http://localhost:3000";
const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
const key = "objects/root/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf";
const client = new S3Client({
  region: "eu-central-003",
  endpoint: "https://s3.eu-central-003.backblazeb2.com",
  forcePathStyle: true,
  credentials: { accessKeyId: "test", secretAccessKey: "test" },
});
function call(action: "link" | "share", body: unknown, headers = {}) {
  return fileLink(
    new Request(origin + "/api/v1/files/" + id + "/" + action, {
      method: "POST",
      body: JSON.stringify(body),
      headers: {
        origin,
        host: "localhost:3000",
        "content-type": "application/json",
        ...headers,
      },
    }),
    action,
    id,
  );
}
beforeEach(() => {
  Object.assign(process.env, {
    NEXT_PUBLIC_APP_URL: origin,
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test",
    SUPABASE_SECRET_KEY: "test",
    B2_ENABLE_READ: "true",
    B2_APPLICATION_KEY_ID: "test",
    B2_APPLICATION_KEY: "test",
    B2_REGION: "eu-central-003",
  });
  state.profile = { id: "a", role: "admin" };
  state.visible = true;
  state.file = {
    object_key: key,
    name: "Nilai Mahasiswa (final).pdf",
    mime_type: "application/pdf",
    bucket_id: "b",
  };
  state.bucket = {
    id: "b",
    name: "bucket-akademik",
    provider_name: "bucket-akademik-nc-0a1b2c3d",
    required: true,
    external_id: "remote",
  };
  state.audits = [];
});

it("builds safe inline and attachment headers that keep the exact name", () => {
  expect(disposition("attachment", 'Rapor "Akhir";ä.pdf')).toBe(
    'attachment; filename="Rapor _Akhir___.pdf"; ' +
      "filename*=UTF-8''Rapor%20%22Akhir%22%3B%C3%A4.pdf",
  );
  expect(disposition("inline", "A (1).jpg")).toBe(
    "inline; filename=\"A (1).jpg\"; filename*=UTF-8''A%20%281%29.jpg",
  );
  expect(previewable("application/pdf")).toBe(true);
  expect(previewable("image/jpeg")).toBe(true);
  expect(
    previewable(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ),
  ).toBe(false);
});

it("signs a 5 minute preview and a 10 minute share for the final key only", async () => {
  const now = Date.parse("2026-12-13T13:00:00Z");
  const file = { object_key: key, name: "A.pdf", mime_type: "application/pdf" };
  const preview = await signRead(client, "bucket-x", file, "preview", now);
  const url = new URL(preview.url);
  expect(url.pathname).toBe("/bucket-x/" + key);
  expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
  expect(url.searchParams.get("response-content-disposition")).toMatch(
    /^inline; /,
  );
  expect(url.searchParams.get("response-content-type")).toBe("application/pdf");
  expect(url.searchParams.get("response-cache-control")).toBe(
    "private, no-store",
  );
  expect(preview.expiresAt).toBe("2026-12-13T13:05:00.000Z");
  const share = await signRead(client, "bucket-x", file, "share", now);
  const shared = new URL(share.url).searchParams;
  expect(shared.get("X-Amz-Expires")).toBe("600");
  expect(shared.get("response-content-disposition")).toMatch(/^attachment; /);
  expect(share.expiresAt).toBe("2026-12-13T13:10:00.000Z");
  for (const bad of [
    { ...file, object_key: "staging/root/" + key.slice(13) },
    { ...file, object_key: "../" + key },
    { ...file, mime_type: "text/html" },
  ])
    await expect(signRead(client, "bucket-x", bad, "download")).rejects.toThrow(
      "INVALID_FILE",
    );
  await expect(
    signRead(
      client,
      "bucket-x",
      {
        object_key: key.replace(".pdf", ".docx"),
        name: "A.docx",
        mime_type:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      },
      "preview",
    ),
  ).rejects.toThrow("INVALID_FILE");
});

it("keeps the read client off unless explicitly enabled", () => {
  process.env.B2_ENABLE_READ = "false";
  expect(() => reader()).toThrow("STORAGE_DISABLED");
  process.env.B2_ENABLE_READ = "true";
  expect(reader()).toBeInstanceOf(S3Client);
});

it("issues a download link through the B2 bucket name and audits without the URL", async () => {
  const response = await call("link", { purpose: "download" });
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const { data } = await response.json();
  expect(new URL(data.url).pathname).toBe(
    "/bucket-akademik-nc-0a1b2c3d/" + key,
  );
  expect(data.purpose).toBe("download");
  expect(state.audits).toEqual([
    expect.objectContaining({
      action: "file_link",
      target_type: "file",
      target_id: id,
      outcome: "success",
      details: { purpose: "download" },
    }),
  ]);
  expect(JSON.stringify(state.audits)).not.toContain("X-Amz");
});

it("lets demo preview but denies demo share", async () => {
  state.profile = { id: "d", role: "demo" };
  expect((await call("link", { purpose: "preview" })).status).toBe(200);
  const denied = await call("share", {});
  expect(denied.status).toBe(403);
  expect(state.audits.at(-1)).toMatchObject({
    action: "file_share",
    outcome: "denied",
  });
  state.profile = { id: "a", role: "admin" };
  const shared = await call("share", {});
  expect(shared.status).toBe(200);
  expect((await shared.json()).data.purpose).toBe("share");
});

it("rejects cross-site, anonymous, malformed, hidden and preview-only-misuse requests", async () => {
  expect(
    (
      await call(
        "link",
        { purpose: "download" },
        { origin: "https://evil.test" },
      )
    ).status,
  ).toBe(403);
  for (const body of [{}, { purpose: "share" }, { purpose: "download", x: 1 }])
    expect((await call("link", body)).status).toBe(400);
  expect((await call("share", { purpose: "download" })).status).toBe(400);
  state.file!.mime_type =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  state.file!.object_key = key.replace(".pdf", ".xlsx");
  expect((await call("link", { purpose: "preview" })).status).toBe(400);
  expect((await call("link", { purpose: "download" })).status).toBe(200);
  state.visible = false;
  expect((await call("link", { purpose: "download" })).status).toBe(404);
  state.visible = true;
  state.bucket!.provider_name = "bucket-unrelated";
  expect((await call("link", { purpose: "download" })).status).toBe(404);
  process.env.B2_ENABLE_READ = "false";
  const off = await call("link", { purpose: "download" });
  expect(off.status).toBe(503);
  expect((await off.json()).error.code).toBe("STORAGE_DISABLED");
  state.profile = null;
  expect((await call("link", { purpose: "download" })).status).toBe(401);
});
