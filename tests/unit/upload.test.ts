import { it, expect, vi } from "vitest";
import { S3Client } from "@aws-sdk/client-s3";
import {
  operation,
  cleanKey,
  promote,
  sign,
  partBytes,
  inspectZip,
  signInput,
  type Session,
} from "../../src/server/storage/upload-store";
import { partSize, multipartAt, mimeFor } from "../../src/lib/upload";
vi.mock("server-only", () => ({}));
const s = {
  state: "reserved",
  expires_at: new Date(Date.now() + 3600000).toISOString(),
  candidate_key: "staging/session/file.pdf",
  mime_type: "application/pdf",
  expected_bytes: 50000000,
  provider_upload_id: null,
} as Session;
const key = s.candidate_key,
  uploadId = "bound";
const bound = { ...s, state: "uploading", provider_upload_id: uploadId };
const client = new S3Client({
  region: "eu-central-003",
  endpoint: "https://s3.eu-central-003.backblazeb2.com",
  forcePathStyle: true,
  credentials: { accessKeyId: "test", secretAccessKey: "test" },
  requestChecksumCalculation: "WHEN_REQUIRED",
});
it("accepts only the six Uppy 6 operations in the reserved mode", () => {
  expect(
    operation(
      { ...s, expected_bytes: multipartAt - 1 },
      { key, method: "PUT" },
    ),
  ).toBe("single");
  expect(
    operation({ ...s, expected_bytes: multipartAt }, { key, method: "POST" }),
  ).toBe("init");
  expect(
    operation(bound, { key, method: "PUT", partNumber: 1, uploadId }),
  ).toBe("part");
  expect(operation(bound, { key, method: "GET", uploadId })).toBe("list");
  expect(operation(bound, { key, method: "POST", uploadId })).toBe("complete");
  expect(operation(bound, { key, method: "DELETE", uploadId })).toBe("abort");
  expect(partBytes(50000000, 10)).toBe(50000000 - 9 * partSize);
});
it("rejects changed keys, spoofed upload IDs, extra parameters, expired sessions and invalid parts", () => {
  for (const change of [
    { key: "objects/other" },
    { uploadId: "unbound" },
    { partNumber: 11 },
    { partNumber: 0 },
    { contentType: "text/html" },
  ])
    expect(() =>
      operation(bound, {
        key,
        method: "PUT",
        uploadId,
        partNumber: 1,
        ...change,
      }),
    ).toThrow();
  expect(() =>
    operation({ ...s, expires_at: "2020-01-01" }, { key, method: "POST" }),
  ).toThrow();
  expect(
    signInput.safeParse({ key, method: "GET", bucket: "other" }).success,
  ).toBe(false);
  expect(() => operation(bound, { key, method: "POST" })).toThrow();
});
it("presigns the exact length and MIME without forwarding forbidden browser headers", async () => {
  const signed = await sign(
    client,
    "bucket-test",
    { ...s, expected_bytes: 1234 },
    { key, method: "PUT" },
  );
  const u = new URL(signed.url);
  expect(u.pathname).toBe("/bucket-test/" + key);
  expect(u.searchParams.get("X-Amz-SignedHeaders")).toBe(
    "content-length;content-type;host",
  );
  expect(u.searchParams.get("X-Amz-Expires")).toBe("300");
  expect(signed.headers).toEqual({ "Content-Type": "application/pdf" });
  const part = await sign(client, "bucket-test", bound, {
    key,
    method: "PUT",
    uploadId,
    partNumber: 10,
  });
  expect(new URL(part.url).searchParams.get("partNumber")).toBe("10");
});
it("prevents short or unbound multipart completion", async () => {
  const send = vi.spyOn(client, "send").mockResolvedValue({
    Key: key,
    UploadId: uploadId,
    Parts: [{ PartNumber: 1, Size: 3, ETag: "tag" }],
  } as never);
  try {
    await expect(
      sign(client, "bucket-test", bound, { key, method: "POST", uploadId }),
    ).rejects.toThrow("INVALID_PART");
  } finally {
    send.mockRestore();
  }
});
it("rejects disguised archives and non-approved extensions", () => {
  expect(() => inspectZip(Buffer.from("PK"), 2, "docx")).toThrow(
    "INVALID_FILE",
  );
  expect(mimeFor("A.JPEG")).toBe("image/jpeg");
  expect(mimeFor("a.pdf.exe")).toBeUndefined();
});

it("rejects wrong PDF magic and refuses to promote an unverified version", async () => {
  const spy = vi.spyOn(client, "send");
  const session = { ...s, name: "test.pdf", expected_bytes: 8 };
  const head = {
    ContentLength: 8,
    ContentType: s.mime_type,
    VersionId: "verified",
    ETag: "tag",
  };
  const content = (data: string) => ({
    ContentLength: 8,
    Body: { transformToByteArray: async () => Buffer.from(data) },
  });
  try {
    spy
      .mockResolvedValueOnce(head as never)
      .mockResolvedValueOnce(content("notapdf!") as never);
    await expect(promote(client, "bucket-test", session)).rejects.toThrow(
      "INVALID_FILE",
    );
    spy
      .mockResolvedValueOnce(head as never)
      .mockResolvedValueOnce(content("%PDF-1.4") as never)
      .mockResolvedValueOnce({ CopySourceVersionId: "different" } as never);
    await expect(promote(client, "bucket-test", session)).rejects.toThrow(
      "UNVERIFIED",
    );
  } finally {
    spy.mockRestore();
  }
});
it("fails cleanup if a late version appears during confirmation", async () => {
  const k =
    "staging/" + crypto.randomUUID() + "/" + crypto.randomUUID() + ".pdf";
  const spy = vi
    .spyOn(client, "send")
    .mockResolvedValueOnce({} as never)
    .mockResolvedValueOnce({} as never)
    .mockResolvedValueOnce({} as never)
    .mockResolvedValueOnce({
      Versions: [{ Key: k, VersionId: "late" }],
    } as never);
  try {
    await expect(cleanKey(client, "bucket-test", k)).rejects.toThrow(
      "CLEANUP_PENDING",
    );
  } finally {
    spy.mockRestore();
  }
});
