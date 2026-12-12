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
