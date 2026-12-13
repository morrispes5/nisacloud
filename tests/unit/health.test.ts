import { it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({ result: true as boolean | Error }));
vi.mock("../../src/server/limiter", () => ({
  allowHealth: async () => {
    if (state.result instanceof Error) throw state.result;
    return state.result;
  },
}));
import { health } from "../../src/server/health";

const call = () => health(new Request("https://example.test/api/v1/health"));
beforeEach(() => {
  state.result = true;
  delete process.env.VERCEL_ENV;
  delete process.env.VERCEL_GIT_COMMIT_SHA;
});

it("reports availability with the deployed commit and nothing else", async () => {
  process.env.VERCEL_ENV = "production";
  process.env.VERCEL_GIT_COMMIT_SHA =
    "be5fe05cffb9c9186dfadf8d9041452993dcf6c9";
  const response = await call();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({
    status: "ok",
    environment: "production",
    commit: "be5fe05",
  });
});

it("stays up when the limiter is down and returns 429 when limited", async () => {
  state.result = Error("Rate limiter unavailable");
  expect((await call()).status).toBe(200);
  state.result = false;
  const limited = await call();
  expect(limited.status).toBe(429);
  expect(limited.headers.get("retry-after")).toBe("60");
});
