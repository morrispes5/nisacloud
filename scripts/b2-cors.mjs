// Point the CORS rule of the five bound B2 buckets at the deployed origin.
// Live provider calls: run only with owner approval, on the workstation that holds
// the private .env.b2-bindings.json. Dry run by default; prints logical names only.
//
//   node --env-file=<private env> scripts/b2-cors.mjs            # show current and planned origin
//   B2_CORS_CONFIRM=<origin> node --env-file=<private env> scripts/b2-cors.mjs --apply
import { readFile } from "node:fs/promises";

const env = process.env;
const origin = env.NEXT_PUBLIC_APP_URL;
const apply = process.argv.includes("--apply");
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
let parsed;
try {
  parsed = new URL(origin);
} catch {
  fail("NEXT_PUBLIC_APP_URL must be the deployed https origin");
}
if (parsed.protocol !== "https:" || parsed.origin !== origin)
  fail("NEXT_PUBLIC_APP_URL must be a bare https origin");
if (apply && env.B2_CORS_CONFIRM !== origin)
  fail("Set B2_CORS_CONFIRM to the same origin to apply");
const { B2_ACCOUNT_ID: accountId, B2_APPLICATION_KEY_ID: key } = env;
const secret = env.B2_APPLICATION_KEY;
if (!accountId || !key || !secret)
  fail("B2 management credentials are missing");
const rows = JSON.parse(await readFile(".env.b2-bindings.json", "utf8"));
if (!Array.isArray(rows) || rows.length !== 5)
  fail("Expected the five verified bucket bindings");

async function call(url, token, body) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { Authorization: token, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  const value = await response.json();
  if (!response.ok)
    fail("B2 refused the request: " + (value.code ?? response.status));
  return value;
}
const auth = await call(
  "https://api.backblazeb2.com/b2api/v4/b2_authorize_account",
  "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
);
if (auth.accountId !== accountId) fail("The key belongs to another account");
const api = auth.apiInfo.storageApi.apiUrl + "/b2api/v4/b2_";
const rule = {
  corsRuleName: "nisacloud",
  allowedOrigins: [origin],
  allowedOperations: ["s3_get", "s3_head", "s3_put", "s3_post", "s3_delete"],
  allowedHeaders: ["content-type", "range", "x-amz-*"],
  exposeHeaders: ["ETag", "Location"],
  maxAgeSeconds: 300,
};
for (const row of rows) {
  const { buckets } = await call(
    api + "list_buckets",
    auth.authorizationToken,
    {
      accountId,
      bucketName: row.provider_name,
    },
  );
  const bucket = buckets?.[0];
  if (
    !bucket ||
    bucket.bucketId !== row.external_id ||
    bucket.bucketInfo?.nisacloud !== row.id ||
    bucket.bucketType !== "allPrivate"
  )
    fail(row.name + ": remote bucket does not match its binding. Stop.");
  const current = (bucket.corsRules ?? []).flatMap((r) => r.allowedOrigins);
  console.log(row.name + ": " + current.join(", ") + " -> " + origin);
  if (!apply) continue;
  await call(api + "update_bucket", auth.authorizationToken, {
    accountId,
    bucketId: bucket.bucketId,
    corsRules: [rule],
    ifRevisionIs: bucket.revision,
  });
  console.log(row.name + ": updated");
}
console.log(apply ? "Done." : "Dry run only. Nothing changed.");
