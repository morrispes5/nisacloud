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
const statements = rows.map((b) => {
  const values = folders
    .filter(([, n]) => n === b.name)
    .map(
      ([, , f]) =>
        "perform public.manage_entry(actor,'create_folder',jsonb_build_object('id','" +
        b.id +
        "','name','" +
        f +
        "'),gen_random_uuid(),gen_random_uuid());",
    );
  return [
    "insert into public.buckets(id,name,provider_name,external_id,required,state,created_by) values('" +
      b.id +
      "','" +
      b.name +
      "','" +
      b.provider_name +
      "','" +
      b.external_id +
      "',true,'ready',actor);",
    "insert into public.audit_events(actor_id,action,target_type,target_id,outcome,request_id) values(actor,'bind_existing_bucket','bucket','" +
      b.id +
      "','success',gen_random_uuid());",
    ...values,
  ].join("\n");
});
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
  if (counts.b !== 5 || counts.f !== 16 || counts.a !== 21) throw Error();
  let blocked = false;
  try {
    await db.exec(sql);
  } catch (err) {
    blocked = err.message.includes("EXPECTED_EMPTY_WORKSPACE");
    await db.exec("rollback");
  }
  if (!blocked) throw Error();
  await writeFile(".env.b2-import.sql", sql, { flag: "wx", mode: 0o600 });
  console.log(
    "Offline import verified: five bucket bindings, 16 folders, 21 audit entries. Replay denied. No remote DB changes.",
  );
} catch {
  throw Error(
    "Private import not written. Verify the manifest, migrations, and output file.",
  );
} finally {
  await db.close();
}
