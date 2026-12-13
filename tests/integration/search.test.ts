import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, afterAll, afterEach, it, expect } from "vitest";
const db = new PGlite();
const admin = crypto.randomUUID(),
  demo = crypto.randomUUID(),
  idle = crypto.randomUUID(),
  akademik = crypto.randomUUID(),
  arsip = crypto.randomUUID(),
  hidden = crypto.randomUUID();
const folders = {
  nilai: crypto.randomUUID(),
  semester: crypto.randomUUID(),
  laporan: crypto.randomUUID(),
};
type Hit = {
  id: string;
  name: string;
  bucketId: string;
  folderId: string | null;
  location: { bucketName: string; path: { id: string; name: string }[] };
};
type Page = { entries: { item: Hit; position: [string, string] }[] };
async function scalar(sql: string, params: unknown[] = []) {
  const { rows } = await db.query<Record<string, unknown>>(sql, params);
  return Object.values(rows[0])[0];
}
async function assume(id: string) {
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claims',$1,false)", [
    JSON.stringify({ sub: id, role: "authenticated" }),
  ]);
}
const search = async (
  term: string,
  scope: { bucketId?: string } = {},
  size = 25,
  after: unknown[] = [],
) =>
  (await scalar("select search_files($1,$2,$3,$4)", [
    term,
    JSON.stringify(scope),
    size,
    JSON.stringify(after),
  ])) as Page | false;
const names = (page: Page | false) =>
  page ? page.entries.map((e) => e.item.name) : page;

beforeAll(async () => {
  await db.exec(`create role authenticated;create role anon;create role service_role bypassrls;
create schema auth;grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select (current_setting('request.jwt.claims')::jsonb->>'sub')::uuid $$;`);
  for (const path of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + path, "utf8"));
  await db.query("insert into auth.users values ($1),($2),($3)", [
    admin,
    demo,
    idle,
  ]);
  await db.query(
    "insert into profiles(id,role,display_name,active) values ($1,'admin','Nisa',true),($2,'demo','Demo',true),($3,'demo','Idle',false)",
    [admin, demo, idle],
  );
  await db.query(
    `insert into buckets(id,name,provider_name,state,required,created_by) values
     ($1,'bucket-akademik','bucket-akademik-nc-0','ready',true,$4),
     ($2,'bucket-arsip','bucket-arsip-nc-0','ready',true,$4),
     ($3,'bucket-pending','bucket-pending-nc-0','pending',false,$4)`,
    [akademik, arsip, hidden, admin],
  );
  await db.query(
    `insert into folders(id,bucket_id,parent_id,name,created_by) values
     ($1,$4,null,'Data_Nilai',$5),($2,$4,$1,'Semester_5',$5),($3,$6,null,'Laporan',$5)`,
    [folders.nilai, folders.semester, folders.laporan, akademik, admin, arsip],
  );
  const files: [string, string | null, string, string][] = [
    [akademik, folders.nilai, "Nilai_Mahasiswa.pdf", "ready"],
    [akademik, folders.semester, "nilai_ujian.xlsx", "ready"],
    [akademik, null, "KRS.docx", "ready"],
    [akademik, null, "Diskon 50%.pdf", "ready"],
    [akademik, null, "a_b.pdf", "ready"],
    [akademik, null, "axb.pdf", "ready"],
    [arsip, folders.laporan, "Rekap_NILAI_2026.xlsx", "ready"],
    [arsip, null, "nilai_terhapus.pdf", "deleting"],
    [hidden, null, "nilai_rahasia.pdf", "ready"],
  ];
  for (const [bucket, folder, name, state] of files)
    await db.query(
      `insert into files(bucket_id,folder_id,name,object_key,size_bytes,mime_type,state,created_by)
       values ($1,$2,$3,'objects/'||gen_random_uuid(),1024,'application/pdf',$4,$5)`,
      [bucket, folder, name, state, admin],
    );
}, 30000);
afterEach(async () => {
  await db.exec("reset role");
});
afterAll(async () => {
  await db.close();
});

it("matches literal case-insensitive substrings across visible buckets only", async () => {
  for (const user of [demo, admin]) {
    await assume(user);
    expect(names(await search("nilai"))).toEqual([
      "Nilai_Mahasiswa.pdf",
      "nilai_ujian.xlsx",
      "Rekap_NILAI_2026.xlsx",
    ]);
    expect(names(await search("NILAI_MAHASISWA.PDF"))).toEqual([
      "Nilai_Mahasiswa.pdf",
    ]);
    expect(names(await search("  krs  "))).toEqual(["KRS.docx"]);
    expect(names(await search("tidak-ada"))).toEqual([]);
  }
});

it("treats LIKE wildcards and backslashes as plain characters", async () => {
  await assume(demo);
  expect(names(await search("%"))).toEqual(["Diskon 50%.pdf"]);
  expect(names(await search("a_b"))).toEqual(["a_b.pdf"]);
  expect(names(await search("_"))).toEqual([
    "a_b.pdf",
    "Nilai_Mahasiswa.pdf",
    "nilai_ujian.xlsx",
    "Rekap_NILAI_2026.xlsx",
  ]);
  expect(names(await search("\\"))).toEqual([]);
});

it("scopes to one bucket, reports locations and paginates without overlap", async () => {
  await assume(demo);
  const scoped = await search("nilai", { bucketId: arsip });
  expect(names(scoped)).toEqual(["Rekap_NILAI_2026.xlsx"]);
  const nested = (await search("ujian")) as Page;
  expect(nested.entries[0].item.location).toEqual({
    bucketName: "bucket-akademik",
    path: [
      { id: folders.nilai, name: "Data_Nilai" },
      { id: folders.semester, name: "Semester_5" },
    ],
  });
  const root = (await search("krs")) as Page;
  expect(root.entries[0].item.location.path).toEqual([]);
  expect(root.entries[0].item.folderId).toBeNull();
  expect(Object.keys(root.entries[0].item)).not.toContain("objectKey");
  const first = (await search("nilai", {}, 2)) as Page;
  expect(first.entries.length).toBe(3);
  const next = (await search(
    "nilai",
    {},
    2,
    first.entries[1].position,
  )) as Page;
  expect(names(next)).toEqual(["Rekap_NILAI_2026.xlsx"]);
  expect(await search("nilai", { bucketId: hidden })).toBe(false);
  expect(await search("nilai", { bucketId: crypto.randomUUID() })).toBe(false);
});

it("rejects invalid pages, anonymous callers and inactive profiles", async () => {
  await assume(demo);
  await expect(search("")).rejects.toThrow(/INVALID_PAGE/);
  await expect(search("x".repeat(129))).rejects.toThrow(/INVALID_PAGE/);
  await expect(search("nilai", {}, 101)).rejects.toThrow(/INVALID_PAGE/);
  await assume(idle);
  await expect(search("nilai")).rejects.toThrow(/FORBIDDEN/);
  await db.exec("reset role;set role anon");
  await expect(search("nilai")).rejects.toThrow(/permission denied/);
});
