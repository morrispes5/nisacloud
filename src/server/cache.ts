import "server-only";
import { Redis } from "@upstash/redis";

// Aggregate statistics only (CACHE_STRATEGY). Never signed URLs, content, permissions or tokens.
function redis() {
  const url = process.env.UPSTASH_REDIS_REST_URL,
    token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
}
export function statsKey(role: string, actor: string, revision: number) {
  return [
    "nisacloud",
    process.env.VERCEL_ENV ?? "local",
    "v1",
    "stats",
    role,
    actor,
    revision,
  ].join(":");
}
// Read-through cache. Any Redis failure falls back to the database load.
export async function cached<T>(
  key: string,
  ttlSeconds: number,
  load: () => Promise<T>,
  accept: (value: unknown) => T | null,
): Promise<{ value: T; source: "cache" | "db" }> {
  const client = redis();
  if (client) {
    try {
      const hit = accept(await client.get(key));
      if (hit !== null) return { value: hit, source: "cache" };
    } catch {}
  }
  const value = await load();
  if (client)
    try {
      await client.set(key, value, { ex: ttlSeconds });
    } catch {}
  return { value, source: "db" };
}
