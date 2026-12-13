import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:3147";
const live = process.env.NISA_LOCAL_SUPABASE === "1";
if (
  live &&
  !/^http:\/\/(localhost|127\.0\.0\.1):54321$/.test(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  )
)
  throw Error("Expected local Supabase");
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  use: { baseURL, trace: "off" },
  webServer: {
    command: "pnpm start --hostname 127.0.0.1 --port 3147",
    url: baseURL + "/id/login",
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_APP_URL: baseURL,
      B2_ENABLE_MANAGEMENT: "false",
      B2_ENABLE_UPLOAD: "false",
      B2_ENABLE_READ: "false",
      B2_ENABLE_DELETE: "false",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      ...(live
        ? {}
        : {
            NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55491",
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test",
            SUPABASE_SECRET_KEY: "test-only",
          }),
    },
  },
});
