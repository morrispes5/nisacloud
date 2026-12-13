import "server-only";
import {
  S3Client,
  PutObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  ListPartsCommand,
  AbortMultipartUploadCommand,
  CopyObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  ListObjectVersionsCommand,
  DeleteObjectCommand,
  ListMultipartUploadsCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
import { partSize, multipartAt } from "../../lib/upload.ts";
import type { Database } from "../database.types";
export type Session = Database["public"]["Tables"]["upload_sessions"]["Row"];
export const signInput = z.strictObject({
  method: z.enum(["PUT", "POST", "GET", "DELETE"]),
  key: z.string().max(256),
  uploadId: z.string().min(1).max(1024).optional(),
  partNumber: z.number().int().positive().optional(),
  contentType: z.string().max(128).optional(),
});
type RequestData = z.infer<typeof signInput>;
export function storage() {
  const {
    B2_APPLICATION_KEY_ID: accessKeyId,
    B2_APPLICATION_KEY: secretAccessKey,
    B2_REGION: region,
  } = process.env;
  if (
    process.env.B2_ENABLE_UPLOAD !== "true" ||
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
export function partBytes(bytes: number, n: number) {
  if (n < 1 || !Number.isInteger(n) || n > Math.ceil(bytes / partSize))
    throw Error("INVALID_PART");
  return Math.min(partSize, bytes - (n - 1) * partSize);
}
export function operation(s: Session, r: RequestData) {
  if (
    !["reserved", "uploading"].includes(s.state) ||
    Date.parse(s.expires_at) <= Date.now()
  )
    throw Error("STATE_CONFLICT");
  if (
    s.candidate_key !== r.key ||
    (r.contentType !== undefined && r.contentType !== s.mime_type)
  )
    throw Error("FORBIDDEN");
  if (!r.uploadId && r.partNumber === undefined && !s.provider_upload_id) {
    if (s.expected_bytes < multipartAt && r.method === "PUT") return "single";
    if (
      s.expected_bytes >= multipartAt &&
      r.method === "POST" &&
      s.state === "reserved"
    )
      return "init";
  }
  if (
    s.expected_bytes < multipartAt ||
    !r.uploadId ||
    r.uploadId !== s.provider_upload_id ||
    r.contentType !== undefined
  )
    throw Error("STATE_CONFLICT");
  if (r.method === "PUT" && r.partNumber) {
    partBytes(s.expected_bytes, r.partNumber);
    return "part";
  }
  if (r.partNumber !== undefined) throw Error("INVALID_PART");
  if (r.method === "GET") return "list";
  if (r.method === "POST") return "complete";
  if (r.method === "DELETE") return "abort";
  throw Error("INVALID_PART");
}
export async function checkParts(
  client: S3Client,
  Bucket: string,
  s: Session,
  UploadId: string,
  complete: boolean,
) {
  const {
    Parts = [],
    IsTruncated,
    Key,
    UploadId: actual,
  } = await client.send(
    new ListPartsCommand({ Bucket, Key: s.candidate_key, UploadId }),
  );
  if (
    Key !== s.candidate_key ||
    actual !== UploadId ||
    IsTruncated ||
    (complete && Parts.length !== Math.ceil(s.expected_bytes / partSize))
  )
    throw Error("INVALID_PART");
  const seen = new Set<number>();
  for (const { PartNumber: n, Size, ETag } of Parts) {
    if (!n || seen.has(n) || Size !== partBytes(s.expected_bytes, n) || !ETag)
      throw Error("INVALID_PART");
    seen.add(n);
  }
  return Parts.map(({ PartNumber, ETag }) => ({ PartNumber, ETag }));
}
export async function sign(
  client: S3Client,
  Bucket: string,
  s: Session,
  r: RequestData,
) {
  const kind = operation(s, r),
    Key = s.candidate_key,
    base = { Bucket, Key },
    bound = { ...base, UploadId: r.uploadId };
  const headers: Record<string, string> = {};
  if (kind === "single" || kind === "init")
    headers["Content-Type"] = s.mime_type;
  const expiresIn = Math.min(
    300,
    Math.floor((Date.parse(s.expires_at) - Date.now()) / 1000),
  );
  if (expiresIn < 1) throw Error("STATE_CONFLICT");
  const options = {
    expiresIn,
    signableHeaders: new Set(
      kind === "init" || kind === "single"
        ? ["content-type", "content-length"]
        : kind === "part"
          ? ["content-length"]
          : [],
    ),
    unsignableHeaders: new Set(
      kind === "complete"
        ? ["content-length", "content-type"]
        : kind === "part"
          ? ["content-type"]
          : [],
    ),
  };
  const url = await (kind === "single"
    ? getSignedUrl(
        client,
        new PutObjectCommand({
          ...base,
          ContentLength: s.expected_bytes,
          ContentType: s.mime_type,
        }),
        options,
      )
    : kind === "init"
      ? getSignedUrl(
          client,
          new CreateMultipartUploadCommand({
            ...base,
            ContentType: s.mime_type,
          }),
          options,
        )
      : kind === "part"
        ? getSignedUrl(
            client,
            new UploadPartCommand({
              ...bound,
              PartNumber: r.partNumber,
              ContentLength: partBytes(s.expected_bytes, r.partNumber!),
            }),
            options,
          )
        : kind === "complete"
          ? getSignedUrl(
              client,
              new CompleteMultipartUploadCommand({
                ...bound,
                MultipartUpload: {
                  Parts: await checkParts(client, Bucket, s, r.uploadId!, true),
                },
              }),
              options,
            )
          : kind === "list"
            ? getSignedUrl(client, new ListPartsCommand(bound), options)
            : getSignedUrl(
                client,
                new AbortMultipartUploadCommand(bound),
                options,
              ));
  return { url, key: Key, headers };
}
export function inspectZip(tail: Uint8Array, bytes: number, ext: string) {
  const buf = Buffer.from(tail);
  const end = buf.lastIndexOf(Buffer.from([80, 75, 5, 6]));
  const bad = () => {
    throw Error("INVALID_FILE");
  };
  if (
    end < 0 ||
    end + 22 > buf.length ||
    end + 22 + buf.readUInt16LE(end + 20) !== buf.length ||
    buf.readUInt32LE(end + 4) !== 0
  )
    bad();
  const count = buf.readUInt16LE(end + 10),
    size = buf.readUInt32LE(end + 12);
  let pos = end - size;
  if (
    pos < 0 ||
    count > 2048 ||
    count !== buf.readUInt16LE(end + 8) ||
    buf.readUInt32LE(end + 16) !== bytes - buf.length + pos
  )
    bad();
  const paths = new Set<string>();
  let expanded = 0;
  for (let i = 0; i < count; i++) {
    if (
      pos + 46 > end ||
      buf.readUInt32LE(pos) !== 0x02014b50 ||
      buf.readUInt16LE(pos + 8) & 1 ||
      ![0, 8].includes(buf.readUInt16LE(pos + 10))
    )
      bad();
    expanded += buf.readUInt32LE(pos + 24);
    const length = buf.readUInt16LE(pos + 28);
    const name = buf.toString("utf8", pos + 46, pos + 46 + length);
    if (
      expanded > 200_000_000 ||
      name.startsWith("/") ||
      name.includes("\\") ||
      name.split("/").includes("..") ||
      paths.has(name) ||
      /vbaProject\.bin$/i.test(name)
    )
      bad();
    paths.add(name);
    pos +=
      46 + length + buf.readUInt16LE(pos + 30) + buf.readUInt16LE(pos + 32);
  }
  if (
    pos !== end ||
    !paths.has("[Content_Types].xml") ||
    !paths.has(ext === "docx" ? "word/document.xml" : "xl/workbook.xml")
  )
    bad();
}
export async function verifyObject(
  client: S3Client,
  Bucket: string,
  Key: string,
  s: Session,
) {
  const meta = await client.send(new HeadObjectCommand({ Bucket, Key }));
  if (
    meta.ContentLength !== s.expected_bytes ||
    meta.ContentType !== s.mime_type ||
    !meta.ETag ||
    !meta.VersionId ||
    meta.VersionId === "null"
  )
    throw Error("INVALID_FILE");
  const read = async (start: number, end: number) => {
    const result = await client.send(
      new GetObjectCommand({
        Bucket,
        Key,
        VersionId: meta.VersionId,
        Range: "bytes=" + start + "-" + end,
      }),
    );
    if (result.ContentLength !== end - start + 1 || !result.Body)
      throw Error("INVALID_FILE");
    return Buffer.from(await result.Body.transformToByteArray());
  };
  const head = await read(0, Math.min(7, s.expected_bytes - 1));
  const ext = s.name.split(".").pop()!.toLowerCase();
  if (
    ext === "pdf"
      ? head.toString("ascii", 0, 5) !== "%PDF-"
      : ext === "jpg" || ext === "jpeg"
        ? head.toString("hex", 0, 3) !== "ffd8ff"
        : head.toString("hex", 0, 4) !== "504b0304"
  )
    throw Error("INVALID_FILE");
  if (ext === "docx" || ext === "xlsx")
    inspectZip(
      await read(Math.max(0, s.expected_bytes - 524288), s.expected_bytes - 1),
      s.expected_bytes,
      ext,
    );
  return meta;
}
export async function promote(client: S3Client, Bucket: string, s: Session) {
  const src = await verifyObject(client, Bucket, s.candidate_key, s);
  const copied = await client.send(
    new CopyObjectCommand({
      Bucket,
      Key: s.final_key,
      CopySource:
        Bucket +
        "/" +
        s.candidate_key +
        "?versionId=" +
        encodeURIComponent(src.VersionId!),
    }),
  );
  if (copied.CopySourceVersionId !== src.VersionId) throw Error("UNVERIFIED");
  const end = await verifyObject(client, Bucket, s.final_key, s);
  if (end.VersionId !== copied.VersionId) throw Error("UNVERIFIED");
  return end.ETag!;
}
export async function cleanKey(client: S3Client, Bucket: string, Key: string) {
  if (
    !/^(staging|objects)\/(root|[a-f0-9-]{36})\/[a-f0-9-]{36}\.(pdf|xlsx|docx|jpg|jpeg)$/.test(
      Key,
    )
  )
    throw Error("INVALID_FILE");
  for (let pass = 0; pass < 2; pass++) {
    const open = await client.send(
      new ListMultipartUploadsCommand({ Bucket, Prefix: Key }),
    );
    if (open.IsTruncated) throw Error("CLEANUP_PENDING");
    const pending = (open.Uploads ?? []).filter((u) => u.Key === Key);
    for (const u of pending) {
      if (pass || !u.UploadId) throw Error("CLEANUP_PENDING");
      await client.send(
        new AbortMultipartUploadCommand({ Bucket, Key, UploadId: u.UploadId }),
      );
    }
    const page = await client.send(
      new ListObjectVersionsCommand({ Bucket, Prefix: Key }),
    );
    if (page.IsTruncated) throw Error("CLEANUP_PENDING");
    for (const obj of [
      ...(page.Versions ?? []),
      ...(page.DeleteMarkers ?? []),
    ].filter((x) => x.Key === Key)) {
      if (pass || !obj.VersionId) throw Error("CLEANUP_PENDING");
      await client.send(
        new DeleteObjectCommand({ Bucket, Key, VersionId: obj.VersionId }),
      );
    }
  }
}
