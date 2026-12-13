import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { appOrigin } from "./config";
import { Redis } from "@upstash/redis";
import { createHash } from "node:crypto";
const windows = new Map<string, number[]>();
function localLimit(key: string, limit: number) {
  const now = Date.now();
  for (const [id, hits] of windows)
    if (hits.at(-1)! < now - 60000) windows.delete(id);
  const hits = (windows.get(key) ?? []).filter((time) => time > now - 60000);
  if (hits.length >= limit) return false;
  windows.set(key, [...hits, now]);
  return true;
}
export async function allowLogin(request: Request, email: string) {
  const ip = process.env.VERCEL
    ? (request.headers.get("x-vercel-forwarded-for") ?? "unknown")
    : "local";
  const hash = (value: string) =>
    createHash("sha256").update(value).digest("hex");
  const keys = [
    [hash(ip), 20],
    [hash(ip + ":" + email.toLowerCase()), 5],
  ] as const;
  return limitKeys(keys, "login");
}
// Writes fail closed; authenticated reads fall back to the database when the limiter is down (T17).
export async function allowWorkspace(actor: string, write: boolean) {
  if (write) return limitKeys([[actor, 20]], "write");
  try {
    return await limitKeys([[actor, 120]], "read");
  } catch {
    return true;
  }
}
// Preview, download and share link generation: 30 per minute per actor, fail closed.
export function allowLink(actor: string) {
  return limitKeys([["link:" + actor, 30]], "link");
}
async function limitKeys(
  keys: ReadonlyArray<readonly [string, number]>,
  scope: string,
) {
  const url = process.env.UPSTASH_REDIS_REST_URL,
    token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    if (
      !process.env.VERCEL &&
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(appOrigin() ?? "")
    )
      return keys.every(([key, max]) => localLimit(key, max));
    throw Error("Rate limiter unavailable");
  }
  const redis = new Redis({ url, token });
  const results = await Promise.all(
    keys.map(([key, limit]) =>
      new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(limit, "1 m"),
        prefix:
          "nisacloud:" +
          (process.env.VERCEL_ENV ?? "local") +
          ":v1:" +
          scope +
          ":" +
          limit,
        timeout: 3000,
        analytics: false,
      }).limit(key),
    ),
  );
  return results.every(
    (result) => result.success && result.reason !== "timeout",
  );
}
export async function allowHealth(request: Request) {
  const ip = process.env.VERCEL
    ? (request.headers.get("x-vercel-forwarded-for") ?? "unknown")
    : "local";
  const key = createHash("sha256").update(ip).digest("hex");
  return limitKeys([[key, 30]], "health");
}
export function allowSign(actor: string) {
  return limitKeys([["sign:" + actor, 120]], "sign");
}
