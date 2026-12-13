import { it, expect } from "vitest";
// @ts-expect-error plain ESM script without types
import { checkDeployEnv } from "../../scripts/deploy-env.mjs";

const base = {
  NEXT_PUBLIC_APP_URL: "https://nisacloud.vercel.app",
  NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijkl.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
  SUPABASE_SECRET_KEY: "sb_secret_x",
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "token",
  B2_ENABLE_UPLOAD: "true",
  B2_ENABLE_READ: "true",
  B2_ENABLE_MANAGEMENT: "true",
  B2_ENABLE_DELETE: "true",
  B2_ACCOUNT_ID: "a",
  B2_APPLICATION_KEY_ID: "k",
  B2_APPLICATION_KEY: "s",
  B2_REGION: "eu-central-003",
};

it("accepts a complete production environment with every feature on", () => {
  const result = checkDeployEnv(base);
  expect(result.errors).toEqual([]);
  expect(result.warnings).toEqual([]);
  expect(result.features).toEqual({
    upload: true,
    previewDownloadShare: true,
    bucketCreate: true,
    bucketAndFileDelete: true,
  });
});

it("rejects local origins, swapped keys and missing Upstash", () => {
  const result = checkDeployEnv({
    ...base,
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    SUPABASE_SECRET_KEY: "sb_publishable_x",
    UPSTASH_REDIS_REST_URL: "",
  });
  expect(result.ok).toBe(false);
  expect(result.errors.join("\n")).toMatch(/NEXT_PUBLIC_APP_URL/);
  expect(result.errors.join("\n")).toMatch(/SUPABASE_SECRET_KEY/);
  expect(result.errors.join("\n")).toMatch(/UPSTASH_REDIS_REST_URL is missing/);
});

it("flags browser-exposed secrets, seed passwords and bad flags without echoing values", () => {
  const result = checkDeployEnv({
    ...base,
    NEXT_PUBLIC_B2_APPLICATION_KEY: "leak-value",
    SEED_ADMIN_PASSWORD: "another-leak",
    B2_ENABLE_READ: "yes",
  });
  expect(result.ok).toBe(false);
  expect(result.errors).toHaveLength(3);
  expect(JSON.stringify(result)).not.toMatch(/leak/);
});

it("needs B2 credentials only for enabled features and warns about off switches", () => {
  const result = checkDeployEnv({
    ...base,
    B2_ENABLE_UPLOAD: "false",
    B2_ENABLE_READ: "false",
    B2_ENABLE_MANAGEMENT: "false",
    B2_ENABLE_DELETE: "false",
    B2_ACCOUNT_ID: "",
    B2_APPLICATION_KEY_ID: "",
    B2_APPLICATION_KEY: "",
    B2_REGION: "",
  });
  expect(result.ok).toBe(true);
  expect(result.warnings).toHaveLength(3);
  expect(
    checkDeployEnv({ ...base, B2_ENABLE_UPLOAD: "false" }).errors,
  ).toContain("B2_ENABLE_DELETE needs B2_ENABLE_UPLOAD for file deletion");
});
