import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, afterAll, it, expect } from "vitest";
import { SignJWT, jwtVerify } from "jose";
const db = new PGlite();
const admin = crypto.randomUUID(),
  demo = crypto.randomUUID(),
  bucket = crypto.randomUUID();
const secret = crypto.getRandomValues(new Uint8Array(32));
async function scalar(sql: string, params: unknown[] = []) {
  const { rows } = await db.query<Record<string, unknown>>(sql, params);
  return Object.values(rows[0])[0];
}
beforeAll(async () => {
  await db.exec(`create role authenticated;create role anon;create role service_role bypassrls;
create schema auth;grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select (current_setting('request.jwt.claims')::jsonb->>'sub')::uuid $$;`);
  for (const path of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + path, "utf8"));
  await db.query("insert into auth.users values ($1),($2)", [admin, demo]);
  await db.query(
    "insert into profiles(id,role,display_name) values ($1,'admin','Nisa'),($2,'demo','Demo')",
    [admin, demo],
  );
  await db.query(
    "insert into buckets(id,name,provider_name,state,created_by) values ($1,'bucket-test','bucket-test','ready',$2),(gen_random_uuid(),'bucket-other','bucket-other','pending',$2)",
    [bucket, admin],
  );
  await db.exec(
    "insert into audit_events(action,target_type,outcome,request_id) values('login','session','success',gen_random_uuid())",
  );
}, 30000);
afterAll(async () => {
  await db.close();
});
async function assume(id: string) {
  const token = await new SignJWT({ role: "authenticated" })
    .setSubject(id)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("5m")
    .sign(secret);
  const { payload } = await jwtVerify(token, secret);
  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claims',$1,false)", [
    JSON.stringify(payload),
  ]);
}
it("limits reads to active profiles and denies direct writes and service RPCs", async () => {
  try {
    await db.exec("set role anon");
    await expect(db.query("select id from buckets")).rejects.toThrow(
      /permission denied/,
    );
    for (const user of [demo, admin]) {
      await assume(user);
      expect(await scalar("select id from profiles")).toBe(user);
      expect(await scalar("select count(*)::int from buckets")).toBe(1);
      expect(await scalar("select count(*)::int from audit_events")).toBe(
        user === admin ? 1 : 0,
      );
      await expect(db.exec("update profiles set role='admin'")).rejects.toThrow(
        /permission denied/,
      );
      await expect(db.exec("select object_key from files")).rejects.toThrow(
        /permission denied/,
      );
      await expect(db.exec("select * from upload_sessions")).rejects.toThrow(
        /permission denied/,
      );
      await expect(
        db.exec("select abort_upload(null,null,true)"),
      ).rejects.toThrow(/permission denied/);
    }
    await db.exec("reset role");
    await db.query("update profiles set active=false where id=$1", [demo]);
    await assume(demo);
    expect(await scalar("select count(*)::int from buckets")).toBe(0);
  } finally {
    await db.exec("reset role");
    await db.query("update profiles set active=true where id=$1", [demo]);
  }
});
it("keeps pending folders private, blocks cross-bucket targets and protects audit history", async () => {
  const hidden = await scalar(
    "insert into folders(bucket_id,name,created_by) select id,'Hidden',$1 from buckets where state='pending' returning id",
    [admin],
  );
  try {
    await assume(demo);
    expect(
      await scalar("select count(*)::int from folders where id=$1", [hidden]),
    ).toBe(0);
    await db.exec("set role service_role");
    await expect(
      db.query(
        "select id from reserve_upload($1,$2,$3,'test.pdf',50,'application/pdf',$4)",
        [admin, bucket, hidden, crypto.randomUUID()],
      ),
    ).rejects.toThrow(/NOT_FOUND/);
    await expect(db.exec("delete from audit_events")).rejects.toThrow(
      /permission denied/,
    );
    expect(await scalar("select reserved_bytes from workspace_quota")).toBe(0);
  } finally {
    await db.exec("reset role");
  }
});
it("enforces folder depth and unique normalized root names", async () => {
  let parent: unknown = null;
  for (let depth = 1; depth <= 10; depth++)
    parent = await scalar(
      "insert into folders(bucket_id,parent_id,name,created_by) values($1,$2,'Data',$3) returning id",
      [bucket, parent, admin],
    );
  await expect(
    db.query(
      "insert into folders(bucket_id,parent_id,name,created_by) values($1,$2,'Data',$3)",
      [bucket, parent, admin],
    ),
  ).rejects.toThrow(/DEPTH_LIMIT/);
  await expect(
    db.query(
      "insert into folders(bucket_id,name,created_by) values($1,'data',$2)",
      [bucket, admin],
    ),
  ).rejects.toThrow(/unique/);
});
const reserve = (
  actor: string,
  idem: string,
  size = 100,
  overwrite: unknown = null,
  name = "Data.pdf",
) =>
  scalar(
    "select id from reserve_upload($1,$2,null,$3,$4,'application/pdf',$5,$6)",
    [actor, bucket, name, size, idem, overwrite],
  );
async function quota() {
  return (
    await db.query(
      "select used_bytes,reserved_bytes,cleanup_bytes from workspace_quota",
    )
  ).rows[0];
}
it("serializes double reservations and retries abort only after expiry and cleanup", async () => {
  await db.exec(
    "update workspace_quota set limit_bytes=200;set role service_role",
  );
  try {
    await expect(reserve(demo, crypto.randomUUID())).rejects.toThrow(
      /FORBIDDEN/,
    );
    const results = await Promise.allSettled(
      ["One.pdf", "Two.pdf"].map((name) =>
        reserve(admin, crypto.randomUUID(), 100, null, name),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const sid = await scalar("select id from upload_sessions");
    await expect(
      db.query("select abort_upload($1,$2,false)", [admin, sid]),
    ).rejects.toThrow(/CLEANUP_PENDING/);
    expect(await quota()).toMatchObject({ reserved_bytes: 200 });
    await db.exec(
      "update upload_sessions set max_write_signature_expires_at=now()+interval '5 minutes'",
    );
    await expect(
      db.query("select abort_upload($1,$2,true)", [admin, sid]),
    ).rejects.toThrow(/CLEANUP_PENDING/);
    await db.exec(
      "update upload_sessions set max_write_signature_expires_at=now()-interval '1 minute'",
    );
    for (let i = 0; i < 2; i++)
      await db.query("select abort_upload($1,$2,true)", [admin, sid]);
    expect(await quota()).toMatchObject({ reserved_bytes: 0 });
  } finally {
    await db.exec(
      "reset role;update workspace_quota set limit_bytes=1073741824",
    );
  }
});
it("publishes, overwrites, cleans up and deletes exactly once", async () => {
  await db.exec("set role service_role");
  try {
    let file: unknown = null;
    for (const bytes of [100, 150]) {
      const idem = crypto.randomUUID(),
        sid = await reserve(admin, idem, bytes, file);
      expect(await reserve(admin, idem, bytes, file)).toBe(sid);
      await expect(reserve(admin, idem, bytes + 1, file)).rejects.toThrow(
        /STATE_CONFLICT/,
      );
      if (file)
        await expect(
          db.query("select begin_delete($1,$2,$3)", [
            admin,
            file,
            crypto.randomUUID(),
          ]),
        ).rejects.toThrow(/ACTIVE_UPLOAD/);
      await db.query(
        "update upload_sessions set state='verifying' where id=$1",
        [sid],
      );
      const publish = () =>
        scalar(
          "select finalize_upload($1,$2,$3,(select final_key from upload_sessions where id=$2),'etag')",
          [admin, sid, bytes],
        );
      const id = await publish();
      if (file) expect(id).toBe(file);
      expect(await publish()).toBe(id);
      expect(await quota()).toMatchObject({
        used_bytes: bytes,
        reserved_bytes: 0,
        cleanup_bytes: bytes + (file ? 100 : 0),
      });
      file = id;
      const operations = await db.query<{ id: string }>(
        "select id from operations where state='pending'",
      );
      for (const op of operations.rows)
        for (let i = 0; i < 2; i++)
          await db.query("select finish_cleanup($1,$2,true)", [admin, op.id]);
      expect(await quota()).toMatchObject({ cleanup_bytes: 0 });
    }
    const op = await scalar("select begin_delete($1,$2,$3)", [
      admin,
      file,
      crypto.randomUUID(),
    ]);
    await expect(
      db.query("select finish_delete($1,$2,false)", [admin, op]),
    ).rejects.toThrow(/DELETE_PENDING/);
    for (let i = 0; i < 2; i++)
      await db.query("select finish_delete($1,$2,true)", [admin, op]);
    expect(await quota()).toEqual({
      used_bytes: 0,
      reserved_bytes: 0,
      cleanup_bytes: 0,
    });
  } finally {
    await db.exec("reset role");
  }
});

type Op = {
  id: string;
  target_id: string;
  state: string;
  reply: { id: string };
  attempts: number;
};
async function manageEntry(
  kind: string,
  payload: object,
  key: string = crypto.randomUUID(),
  actor: string = admin,
) {
  return (await scalar(
    "select to_jsonb(public.manage_entry($1,$2,$3,$4,gen_random_uuid()))",
    [actor, kind, JSON.stringify(payload), key],
  )) as Op;
}
async function claim(op: Op) {
  return (await scalar("select to_jsonb(public.claim_bucket($1,$2))", [
    admin,
    op.id,
  ])) as Op;
}
async function settle(op: Op, remote: string, issue = "") {
  return (await scalar(
    "select to_jsonb(public.settle_bucket($1,$2,$3,$4,$5,gen_random_uuid()))",
    [admin, op.id, op.attempts, remote, issue],
  )) as Op;
}
it("protects pending resources, retries, immutable claims and required bucket names", async () => {
  await db.exec("set role service_role");
  try {
    const key = crypto.randomUUID();
    const payload = { name: "bucket-akademik" };
    await expect(
      manageEntry("create_bucket", payload, key, demo),
    ).rejects.toThrow(/FORBIDDEN/);
    const op = await manageEntry("create_bucket", payload, key);
    expect(op.state).toBe("pending");
    expect((await manageEntry("create_bucket", payload, key)).id).toBe(op.id);
    await expect(
      manageEntry("create_bucket", { name: "bucket-wrong" }, key),
    ).rejects.toThrow(/STATE_CONFLICT/);
    const lease = await claim(op);
    await expect(claim(op)).rejects.toThrow(/BUSY/);
    await expect(settle(op, "remote1")).rejects.toThrow(/STATE_CONFLICT/);
    const done = await settle(lease, "remote1");
    expect(done.reply.id).toBe(op.target_id);
    await expect(
      manageEntry("delete_bucket", {
        id: op.target_id,
        confirmation: payload.name,
      }),
    ).rejects.toThrow(/PROTECTED_BUCKET/);
    const taken = await manageEntry("create_bucket", {
      name: "bucket-unavailable",
    });
    expect((await settle(await claim(taken), "", "NAME_CONFLICT")).state).toBe(
      "error",
    );
    expect(
      await scalar("select count(*)::int from buckets where id=$1", [
        taken.target_id,
      ]),
    ).toBe(0);
  } finally {
    await db.exec("reset role");
  }
});
it("keeps nested folder operations atomic, scoped, audited and replayable", async () => {
  await db.exec("set role service_role");
  try {
    const key = crypto.randomUUID();
    const root = { name: "Kelas", id: bucket };
    const op = await manageEntry("create_folder", root, key);
    expect((await manageEntry("create_folder", root, key)).reply.id).toBe(
      op.target_id,
    );
    await expect(
      manageEntry("create_folder", { ...root, name: "kelas" }),
    ).rejects.toThrow(/unique/);
    const child = await manageEntry("create_folder", {
      ...root,
      name: "Materi",
      parentId: op.target_id,
    });
    const other = await scalar(
      "select id from buckets where name='bucket-akademik'",
    );
    await expect(
      manageEntry("create_folder", {
        ...root,
        id: other,
        parentId: op.target_id,
      }),
    ).rejects.toThrow(/NOT_FOUND/);
    const del = { id: op.target_id, confirmation: "Kelas" };
    await expect(manageEntry("delete_folder", del)).rejects.toThrow(
      /FOLDER_NOT_EMPTY/,
    );
    await expect(
      manageEntry("delete_folder", {
        id: child.target_id,
        confirmation: "wrong",
      }),
    ).rejects.toThrow(/STATE_CONFLICT/);
    await db.exec("reset role");
    await assume(demo);
    const browse = async (scope: object, after: unknown = []) =>
      (await scalar("select browse_workspace($1,1,'name',$2)", [
        JSON.stringify(scope),
        JSON.stringify(after),
      ])) as {
        entries: { position: unknown; item: { id: string } }[];
        breadcrumb: { name: string }[];
      };
    const nested = await browse({
      bucketId: bucket,
      folderId: child.target_id,
    });
    expect(nested.breadcrumb.map((b) => b.name)).toEqual(["Kelas", "Materi"]);
    expect(nested.entries).toEqual([]);
    expect(await browse({ bucketId: other, folderId: op.target_id })).toBe(
      false,
    );
    const page = await browse({});
    expect(page.entries.length).toBe(2);
    expect(
      (await browse({}, page.entries[0].position)).entries[0].item.id,
    ).toBe(page.entries[1].item.id);
    await expect(manageEntry("create_folder", root)).rejects.toThrow(
      /permission denied/,
    );
    await db.exec("reset role;set role service_role");
    await manageEntry("delete_folder", {
      id: child.target_id,
      confirmation: "Materi",
    });
    const deletion = crypto.randomUUID();
    await manageEntry("delete_folder", del, deletion);
    expect((await manageEntry("delete_folder", del, deletion)).state).toBe(
      "done",
    );
    expect(
      await scalar(
        "select count(*)::int from audit_events where target_id=$1",
        [op.target_id],
      ),
    ).toBe(2);
  } finally {
    await db.exec("reset role");
  }
});
it("blocks deletion during reservations and restores a bucket when remote versions remain", async () => {
  await db.exec("set role service_role");
  try {
    const name = "bucket-demo-uas";
    const op = await manageEntry("create_bucket", { name });
    const id = op.target_id;
    await settle(await claim(op), "demo-id");
    const payload = { id, confirmation: name };
    const folder = await manageEntry("create_folder", { id, name: "Test" });
    await expect(manageEntry("delete_bucket", payload)).rejects.toThrow(
      /BUCKET_NOT_EMPTY/,
    );
    const sid = await scalar(
      "select (reserve_upload($1,$2,$3,'KRS.pdf',1024,'application/pdf',gen_random_uuid())).id",
      [admin, id, folder.target_id],
    );
    await expect(
      manageEntry("delete_folder", {
        id: folder.target_id,
        confirmation: "Test",
      }),
    ).rejects.toThrow(/FOLDER_NOT_EMPTY/);
    await db.query("select abort_upload($1,$2,true)", [admin, sid]);
    await manageEntry("delete_folder", {
      id: folder.target_id,
      confirmation: "Test",
    });
    const first = await claim(await manageEntry("delete_bucket", payload));
    await expect(settle(first, "wrong")).rejects.toThrow(/STATE_CONFLICT/);
    expect((await settle(first, "demo-id", "BUCKET_NOT_EMPTY")).state).toBe(
      "error",
    );
    const key = crypto.randomUUID();
    const retry = await claim(await manageEntry("delete_bucket", payload, key));
    await expect(
      manageEntry("create_folder", { id, name: "blocked" }),
    ).rejects.toThrow(/NOT_FOUND/);
    await settle(retry, "demo-id");
    expect((await manageEntry("delete_bucket", payload, key)).state).toBe(
      "done",
    );
  } finally {
    await db.exec("reset role");
  }
});

it("persists all five required metadata trees and rejects removal of any required bucket", async () => {
  const matrix: Record<string, string[]> = {
    "bucket-akademik": [
      "Data_Mahasiswa",
      "Data_Nilai",
      "Kartu_Rencana_Studi",
      "Transkrip_Nilai",
    ],
    "bucket-dosen": ["Data_Dosen", "RPS", "Materi_Pengajaran"],
    "bucket-materi": ["Cloud_Computing", "Pemrograman_Web", "Basis_Data"],
    "bucket-administrasi": ["Surat_Masuk", "Surat_Keluar", "Laporan"],
    "bucket-arsip": ["2025", "2026", "Dokumentasi"],
  };
  const ids = new Map<string, string>();
  try {
    await db.exec("set role service_role");
    for (const [name, folders] of Object.entries(matrix)) {
      const found = await db.query<{ id: string }>(
        "select id from buckets where name=$1 and state='ready'",
        [name],
      );
      let id = found.rows[0]?.id;
      if (!id) {
        const create = await manageEntry("create_bucket", { name });
        id = (await settle(await claim(create), "test-only-" + name)).target_id;
      }
      ids.set(name, id);
      await expect(
        manageEntry("delete_bucket", { id, confirmation: name }),
      ).rejects.toThrow(/PROTECTED_BUCKET/);
      for (const folder of folders)
        await manageEntry("create_folder", { id, name: folder });
    }
    await db.exec("reset role");
    await assume(demo);
    for (const [name, bucketId] of ids) {
      const result = (await scalar(
        "select browse_workspace($1,25,'name','[]')",
        [JSON.stringify({ bucketId })],
      )) as { entries: Array<{ item: { name: string } }> };
      expect(result.entries.map((e) => e.item.name).sort()).toEqual(
        [...matrix[name]].sort(),
      );
    }
  } finally {
    await db.exec("reset role");
  }
});

it("keeps provider suffixes private and logical bucket names stable under RLS", async () => {
  await db.exec("begin");
  try {
    await db.exec(
      "insert into private.b2_namespace values (1,'7c91aed1');set local role service_role",
    );
    const name = "bucket-dosen";
    const id = await scalar("select id from buckets where name=$1", [name]);

    // Run this test with a fresh unprovisioned name by temporarily renaming the isolated fixture.
    if (id)
      await db.query(
        "update buckets set name='bucket-ci-old',provider_name='bucket-ci-old' where id=$1",
        [id],
      );
    const create = await manageEntry("create_bucket", { name });
    expect(
      await scalar("select provider_name from buckets where id=$1", [
        create.target_id,
      ]),
    ).toBe(name + "-nc-7c91aed1");
    await settle(await claim(create), "ci-physical-dosen");
    const temp = await manageEntry("create_bucket", { name: "bucket-temp" });
    expect(
      await scalar("select provider_name from buckets where id=$1", [
        temp.target_id,
      ]),
    ).toBe("bucket-temp");
    await db.exec("reset role");
    await assume(demo);
    expect(
      await scalar("select name from buckets where id=$1", [create.target_id]),
    ).toBe(name);
    await expect(db.query("select provider_name from buckets")).rejects.toThrow(
      /permission denied/,
    );
  } finally {
    await db.exec("rollback;reset role");
  }
});

it("locks multipart identity and holds quota after a failed promotion until expiry", async () => {
  await db.exec("set role service_role");
  try {
    const sid = await reserve(
      admin,
      crypto.randomUUID(),
      12000000,
      null,
      "multipart.pdf",
    );
    const step = (action: string, value = "", actor = admin) =>
      scalar(
        "select state from upload_transition($1,$2,$3,$4,gen_random_uuid())",
        [actor, sid, action, value],
      );
    await expect(step("init", "", demo)).rejects.toThrow(/FORBIDDEN/);
    await expect(step("single")).rejects.toThrow(/STATE_CONFLICT/);
    expect(await step("init")).toBe("uploading");
    await expect(step("part", "remote")).rejects.toThrow(/STATE_CONFLICT/);
    await step("bind", "remote");
    await expect(step("bind", "other")).rejects.toThrow(/STATE_CONFLICT/);
    await step("part", "remote");
    expect(await step("verify")).toBe("verifying");
    await expect(step("cancel")).rejects.toThrow(/STATE_CONFLICT/);
    await db.query("select fail_upload($1,$2,gen_random_uuid())", [admin, sid]);
    await expect(step("part", "remote")).rejects.toThrow(/STATE_CONFLICT/);
    await expect(
      db.query("select abort_upload($1,$2,true)", [admin, sid]),
    ).rejects.toThrow(/CLEANUP_PENDING/);
    expect(await quota()).toMatchObject({ reserved_bytes: 24000000 });
    await db.query(
      "update upload_sessions set max_write_signature_expires_at=now() where id=$1",
      [sid],
    );
    await db.query("select abort_upload($1,$2,true)", [admin, sid]);
    expect(await quota()).toMatchObject({ reserved_bytes: 0 });
  } finally {
    await db.exec("reset role");
  }
});
