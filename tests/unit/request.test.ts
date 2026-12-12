import { describe, it, expect } from "vitest";
import { sameOrigin, credentials, jsonBody } from "../../src/server/requests";
const origin = "http://localhost:3000";
function request(body: string, source = origin, host = "localhost:3000") {
  return new Request(origin, {
    method: "POST",
    headers: { origin: source, host, "content-type": "application/json" },
    body,
  });
}
describe("Login boundary", () => {
  it("requires matching origin and host", () => {
    expect(sameOrigin(request("{}"), origin)).toBe(true);
    expect(sameOrigin(request("{}", "https://example.org"), origin)).toBe(
      false,
    );
    expect(sameOrigin(request("{}", origin, "other.test"), origin)).toBe(false);
    expect(sameOrigin(new Request(origin), origin)).toBe(false);
  });
  it("rejects a role in the credentials", () => {
    const input = { email: "demo@example.org", password: "synthetic" };
    expect(credentials.safeParse(input).success).toBe(true);
    expect(credentials.safeParse({ ...input, role: "admin" }).success).toBe(
      false,
    );
  });
  it("rejects malformed and oversized bodies", async () => {
    expect(await jsonBody(request("invalid"))).toBeNull();
    expect(
      await jsonBody(request(JSON.stringify("é".repeat(32768)))),
    ).toBeNull();
    expect(await jsonBody(request("{}"))).toEqual({});
  });
});
