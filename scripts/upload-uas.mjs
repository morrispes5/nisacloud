// Explicit operator command only. This uses the isolated local journal and never a production DB.
import fs from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import {
  storage,
  operation,
  sign,
  signInput,
  checkParts,
  promote,
  cleanKey,
} from "../src/server/storage/upload-store.ts";
import { mimeFor } from "../src/lib/upload.ts";
const mode = process.argv[2];
if (
  !["boundary", "seed", "cleanup", "status"].includes(mode) ||
  process.env.NISA_UAS_LIVE !== "approved" ||
  process.env.CI ||
  !fs.existsSync(".env.b2-pg/PG_VERSION")
)
  throw Error("Use the approved isolated workspace only");
const client = storage();
const bindings = JSON.parse(fs.readFileSync(".env.b2-bindings.json", "utf8"));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
if (
  hash(
    JSON.stringify(
      bindings
        .map((x) => [x.name, x.provider_name, x.id, x.external_id])
        .sort(),
    ),
  ) !== "9fdf42f7da7f86f5256576a32588abefff13cbd32ba2e825acea4266fa835bf7"
)
  throw Error("Unknown bindings");
const db = new PGlite("./.env.b2-pg");
const query = async (sql, params = []) => (await db.query(sql, params)).rows;
const one = async (sql, params = []) =>
  Object.values((await query(sql, params))[0])[0];
let browser;
let stage = "setup";
const manifest = JSON.parse(
  fs.readFileSync(".env.uat-files/manifest.json", "utf8"),
);
const journal = ".env.uat-sessions.json";
const records = fs.existsSync(journal)
  ? JSON.parse(fs.readFileSync(journal, "utf8"))
  : [];
const save = () =>
  fs.writeFileSync(journal, JSON.stringify(records), { mode: 0o600 });
async function main() {
  if (!(await one("select to_regproc('public.upload_transition')")))
    await db.exec(
      fs.readFileSync(
        "supabase/migrations/20261213000600_upload_controls.sql",
        "utf8",
      ),
    );
  const actor = await one(
    "select id from profiles where role='admin' and active",
  );
  const transition = (sid, step, remote = "") =>
    one("select to_jsonb(upload_transition($1,$2,$3,$4,gen_random_uuid()))", [
      actor,
      sid,
      step,
      remote,
    ]);
  if (mode === "cleanup") {
    for (const record of records) {
      if (record.cleaned) continue;
      const s = await one(
        "select to_jsonb(s) from upload_sessions s where id=$1 and actor_id=$2",
        [record.id, actor],
      );
      const b = bindings.find((x) => x.id === s.bucket_id);
      if (!b || Date.parse(s.max_write_signature_expires_at) > Date.now()) {
        console.log("Waiting for signature expiry");
        continue;
      }
      if (s.state === "completed") {
        const op = (
          await query(
            "select * from operations where target_id=$1 and kind='cleanup_stage' and actor_id=$2",
            [s.id, actor],
          )
        )[0];
        if (!op || op.provider_ref !== s.candidate_key)
          throw Error("Missing cleanup");
        if (op.state !== "done") {
          await cleanKey(client, b.provider_name, s.candidate_key);
          await db.query("select finish_cleanup($1,$2,true)", [actor, op.id]);
        }
      } else {
        if (!record.test && s.state !== "error") continue;
        if (record.test && !/^boundary-[0-9a-f-]+\.pdf$/.test(s.name))
          throw Error("Wrong test identity");
        await transition(s.id, "cancel");
        await cleanKey(client, b.provider_name, s.candidate_key);
        if (record.test) await cleanKey(client, b.provider_name, s.final_key);
        await db.query("select abort_upload($1,$2,true)", [actor, s.id]);
      }
      record.cleaned = true;
      save();
    }
  }
  if (mode === "cleanup" || mode === "status") {
    console.log(
      await query(
        "select b.name,count(f.id)::int as files from buckets b left join files f on f.bucket_id=b.id group by b.name",
      ),
    );
    console.log(
      await query(
        "select used_bytes,reserved_bytes,cleanup_bytes from workspace_quota",
      ),
    );
    console.log(
      "Open fixture sessions",
      records.filter((r) => !r.cleaned).length,
    );
    return;
  }
  const bundle = await build({
    entryPoints: ["src/lib/transfer.ts"],
    bundle: true,
    platform: "browser",
    format: "iife",
    globalName: "Nisa",
    write: false,
  });
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.route("http://localhost:3000/phase4", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Local NisaCloud transport test</title><input type=file>",
    }),
  );
  await page.goto("http://localhost:3000/phase4");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  page.on("console", (m) => {
    if (m.text().includes("CORS"))
      console.log(
        "CORS",
        m
          .text()
          .match(
            /(?:header field [\w-]+|preflight|No .Access-Control-Allow-Origin)/gi,
          ),
      );
  });
  let interrupted = false;
  if (mode === "boundary")
    await page.route(
      (url) => url.searchParams.get("partNumber") === "3",
      (route) => {
        if (!interrupted && route.request().method() === "PUT") {
          interrupted = true;
          console.log("Simulated interruption on part 3");
          return route.abort("connectionreset");
        }
        return route.continue();
      },
    );
  const batch =
    mode === "boundary"
      ? [
          {
            bucket: "bucket-dosen",
            folder: "RPS",
            name: "boundary-" + randomUUID() + ".pdf",
          },
        ]
      : manifest;
  let handle;
  await page.exposeFunction("requestSignature", async (path, value) =>
    handle(path, value),
  );
  page.on("response", (r) => {
    if (r.status() >= 400)
      console.log("Transfer HTTP", r.request().method(), r.status());
  });
  page.on("requestfailed", (r) =>
    console.log(
      "Transfer network failure",
      r.method(),
      r.failure()?.errorText?.slice(0, 50),
    ),
  );
  for (const item of batch) {
    const { name, folder, bucket } = item;
    if (!/^[\w.-]+$/.test(name) || !/^\w+$/.test(folder) || !mimeFor(name))
      throw Error("Invalid fixture");
    const b = bindings.find((x) => x.name === bucket);
    if (!b) throw Error("Unknown bucket");
    const Bucket = b.provider_name;
    const parent = await one(
      "select id from folders where name=$1 and bucket_id=$2 and parent_id is null",
      [folder, b.id],
    );
    if (
      await one(
        "select exists(select 1 from files where folder_id=$1 and name=$2)",
        [parent, name],
      )
    )
      continue;
    const test = mode === "boundary";
    const source = test
      ? ".env.uat-files/boundary.pdf"
      : ".env.uat-files/" + bucket + "/" + folder + "/" + name;
    const data = fs.readFileSync(source);
    if (test && data.length !== 50000000)
      throw Error("Invalid boundary fixture");
    const mime = mimeFor(name);
    stage = "reserve";
    let s = await one("select to_jsonb(reserve_upload($1,$2,$3,$4,$5,$6,$7))", [
      actor,
      b.id,
      parent,
      name,
      data.length,
      mime,
      randomUUID(),
    ]);
    const record = { id: s.id, test, cleaned: false };
    records.push(record);
    save();
    const ops = [];
    handle = async (path, value) => {
      try {
        if (path === "/api/v1/uploads/" + s.id + "/bind") {
          stage = "bind";
          await checkParts(client, Bucket, s, value.uploadId, false);
          s = await transition(s.id, "bind", value.uploadId);
          return {};
        }
        if (path !== "/api/v1/uploads/" + s.id + "/sign") throw Error();
        const input = signInput.parse(value);
        const kind = operation(s, input);
        stage = kind;
        const result = await sign(client, Bucket, s, input);
        s = await transition(s.id, kind, input.uploadId);
        ops.push(kind);
        return result;
      } catch (e) {
        console.log(
          "Sign rejected",
          stage,
          e.name,
          e.$metadata?.httpStatusCode,
        );
        throw Error("Rejected");
      }
    };
    const session = { sessionId: s.id, key: s.candidate_key };
    stage = "browser";
    await page.setInputFiles("input", source);
    await page.evaluate(
      async ({ session, name, mime }) => {
        const file = new File(
          [document.querySelector("input").files[0]],
          name,
          { type: mime },
        );
        const transfer = window.Nisa.transfer({
          file,
          session,
          progress: () => {},
          post: window.requestSignature,
        });
        await transfer.send();
        transfer.dispose();
      },
      { session, name, mime },
    );
    stage = "promote";
    if (!test) s = await transition(s.id, "verify");
    const tag = await promote(client, Bucket, s);
    stage = "byte verification";
    const get = await client.send(
      new GetObjectCommand({ Bucket, Key: s.final_key }),
    );
    if (hash(await get.Body.transformToByteArray()) !== hash(data))
      throw Error("Byte mismatch");
    if (!test) {
      stage = "publish";
      await db.query("select finalize_upload($1,$2,$3,$4,$5)", [
        actor,
        s.id,
        data.length,
        s.final_key,
        tag,
      ]);
    } else {
      const verified = await client.send(
        new HeadObjectCommand({ Bucket, Key: s.final_key }),
      );
      if (
        verified.ContentLength !== 50000000 ||
        !interrupted ||
        ops.filter((v) => v === "part").length < 10
      )
        throw Error("Boundary failure");
      await transition(s.id, "cancel");
    }
    console.log(test ? "50 MB verified" : name, data.length, ops.join(","));
  }
}
try {
  await main();
} catch (e) {
  console.log(
    "Stopped at",
    stage,
    e.name,
    e.$metadata?.httpStatusCode ?? "",
    [
      "INVALID_FILE",
      "INVALID_PART",
      "UNVERIFIED",
      "STATE_CONFLICT",
      "ACTIVE_UPLOAD",
      "QUOTA_EXCEEDED",
    ].includes(e.message)
      ? e.message
      : "",
  );
  process.exitCode = 1;
} finally {
  await browser?.close();
  await db.close();
}
