import { it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("../../src/server/config", () => ({
  appOrigin: () => state.origin,
}));
const state = vi.hoisted(() => ({
  origin: "https://nisacloud.example.test" as string | undefined,
  results: [] as { prefix: string; key: string }[],
  success: true,
}));
vi.mock("@upstash/redis", () => ({ Redis: class {} }));
vi.mock("@upstash/ratelimit", () => {
  class Ratelimit {
    static slidingWindow() {
      return {};
    }
    prefix: string;
    constructor(opts: { prefix: string }) {
      this.prefix = opts.prefix;
    }
    async limit(key: string) {
      state.results.push({ prefix: this.prefix, key });
      return { success: state.success, reason: undefined };
    }
  }
  return { Ratelimit };
});
import { allowWorkspace, allowLink, allowSign } from "../../src/server/limiter";

beforeEach(() => {
  state.results = [];
  state.success = true;
  state.origin = "https://nisacloud.example.test";
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.VERCEL = "1";
});

it("reads fall back when the limiter is unavailable; sensitive scopes fail closed", async () => {
  expect(await allowWorkspace("actor", false)).toBe(true);
  await expect(allowWorkspace("actor", true)).rejects.toThrow();
  await expect(allowLink("actor")).rejects.toThrow();
  await expect(allowSign("actor")).rejects.toThrow();
});

it("uses separate sliding windows for links and reads", async () => {
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "t";
  expect(await allowLink("actor")).toBe(true);
  expect(await allowWorkspace("actor", false)).toBe(true);
  expect(state.results).toEqual([
    { prefix: "nisacloud:local:v1:link:30", key: "link:actor" },
    { prefix: "nisacloud:local:v1:read:120", key: "actor" },
  ]);
  state.success = false;
  expect(await allowLink("actor")).toBe(false);
  expect(await allowWorkspace("actor", false)).toBe(false);
});
