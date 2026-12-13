// Offline. Generate a private, reviewed SQL import for an empty project.
// The digest pins the owner's verified bucket IDs, including the DB UUID markers.
import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

const rows = JSON.parse(await readFile(".env.b2-bindings.json", "utf8"));
const fingerprint = createHash("sha256")
  .update(
    JSON.stringify(
      rows.map((x) => [x.name, x.provider_name, x.id, x.external_id]).sort(),
    ),
  )
  .digest("hex");
if (
  fingerprint !==
  "9fdf42f7da7f86f5256576a32588abefff13cbd32ba2e825acea4266fa835bf7"
)
  throw Error("Unrecognized bindings. Verify with the owner before restoring.");
const folders = (await readFile("spec/UAS_REQUIREMENTS.md", "utf8"))
  .split("\n")
  .filter((l) => l.startsWith("| bucket-"))
  .map((l) => l.split("|").map((i) => i.trim()));
if (
  folders.length !== 16 ||
  folders.some(
    ([, b, f]) => !rows.some((r) => r.name === b) || !/^\w+$/.test(f),
  )
)
  throw Error("Unexpected folder matrix");
const suffix = rows[0].provider_name.slice(-8);
// Preserve the folder UUIDs embedded in the immutable object keys.
const source = new PGlite("./.env.b2-pg");
const statements = [];
let files;
try {
  const parents = (
    await source.query(
      "select id,bucket_id,name from folders where parent_id is null",
    )
  ).rows;
  files = (
    await source.query(
      "select f.id,f.bucket_id,f.folder_id,f.name,f.size_bytes,f.mime_type,f.etag,f.object_key from files f join upload_sessions s on s.final_key=f.object_key and s.bucket_id=f.bucket_id where f.state='ready' and s.state='completed'",
    )
  ).rows;
  const journal = JSON.parse(await readFile(".env.uat-sessions.json", "utf8"));
  if (
    parents.length !== 16 ||
    files.length !== 15 ||
    journal.some((j) => !j.cleaned)
  )
    throw Error("Finish seed and cleanup first");
  function literal(value) {
    if (typeof value !== "string" || !value || /['$\\]|[\r\n]/.test(value))
      throw Error("Unsafe import value");
    return "'" + value + "'";
  }
  for (const b of rows) {
    statements.push(
      "insert into public.buckets(id,name,provider_name,external_id,required,state,created_by) values(" +
        [b.id, b.name, b.provider_name, b.external_id].map(literal).join(",") +
        ",true,'ready',actor);",
    );
    statements.push(
      "insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id) values(actor,'bind_existing_bucket','bucket'," +
        literal(b.id) +
        ",'success',gen_random_uuid());",
    );
    if (files.filter((x) => x.bucket_id === b.id).length !== 3)
      throw Error("Invalid count");
  }
  for (const f of parents) {
    const b = rows.find((x) => x.id === f.bucket_id);
    const expected = folders.find(
      ([, n, folder]) => n === b?.name && folder === f.name,
    );
    if (!expected) throw Error("Invalid folder");
    statements.push(
      "insert into public.folders(id,bucket_id,name,created_by) values(" +
        [f.id, f.bucket_id, f.name].map(literal).join(",") +
        ",actor);",
    );
    statements.push(
      "insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id) values(actor,'import_folder','folder'," +
        literal(f.id) +
        ",'success',gen_random_uuid());",
    );
    for (const file of files.filter((x) => x.folder_id === f.id)) {
      if (
        file.name !== expected[3] ||
        !file.object_key.startsWith("objects/" + f.id + "/")
      )
        throw Error("Invalid mapping");
      statements.push(
        "insert into public.files(id,bucket_id,folder_id,name,size_bytes,mime_type,etag,object_key,created_by) values(" +
          [
            file.id,
            file.bucket_id,
            f.id,
            file.name,
            String(file.size_bytes),
            file.mime_type,
            file.etag,
            file.object_key,
          ]
            .map(literal)
            .join(",") +
          ",actor);",
      );
      statements.push(
        "insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id) values(actor,'import_file','file'," +
          literal(file.id) +
          ",'success',gen_random_uuid());",
      );
    }
  }
  statements.push(
    "update public.workspace_quota set used_bytes=(select sum(size_bytes) from public.files),revision=revision+1 where id=1 and reserved_bytes=0 and cleanup_bytes=0 and used_bytes=0; if not found then raise exception 'EXPECTED_EMPTY_WORKSPACE'; end if;",
  );
} finally {
  await source.close();
}
const sql = [
  "begin;",
  "do $$ declare actor uuid; begin",
  "select id into strict actor from public.profiles where active and role='admin';",
  "perform private.lock_workspace(actor);",
  "if exists(select 1 from public.buckets) or exists(select 1 from private.b2_namespace) or exists(select 1 from public.operations) then raise exception 'EXPECTED_EMPTY_WORKSPACE'; end if;",
  "insert into private.b2_namespace values(1,'" + suffix + "');",
  ...statements,
  "end $$;",
  "commit;",
  "",
].join("\n");
const db = new PGlite();
try {
  await db.exec(
    "create role authenticated;create role anon;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$ select null::uuid $$;",
  );
  for (const f of (await readdir("supabase/migrations")).sort())
    await db.exec(await readFile("supabase/migrations/" + f, "utf8"));
  const actor = randomUUID();
  await db.query("insert into auth.users values($1)", [actor]);
  await db.query(
    "insert into profiles(id,role,display_name) values($1,'admin','Import check')",
    [actor],
  );
  await db.exec(sql);
  const counts = (
    await db.query(
      "select (select count(*)::int from buckets where required and state='ready') b,(select count(*)::int from folders) f,(select count(*)::int from audit_events) a",
    )
  ).rows[0];
  if (
    counts.b !== 5 ||
    counts.f !== 16 ||
    counts.a !== 36 ||
    (await db.query("select count(*)::int n from files")).rows[0].n !== 15
  )
    throw Error();
  let blocked = false;
  try {
    await db.exec(sql);
  } catch (err) {
    blocked = err.message.includes("EXPECTED_EMPTY_WORKSPACE");
    await db.exec("rollback");
  }
  if (!blocked) throw Error();
  await writeFile(".env.uat-import.sql", sql, { flag: "wx", mode: 0o600 });
  console.log(
    "Offline import verified: five bucket bindings, 16 folders, 15 files, 36 audit entries. Replay denied. No remote DB changes.",
  );
} catch {
  throw Error(
    "Private import not written. Verify the manifest, migrations, and output file.",
  );
} finally {
  await db.close();
}
