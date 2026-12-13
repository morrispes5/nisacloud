import { createClient } from "@supabase/supabase-js";
import { it, expect } from "vitest";
import { auditAfter } from "../../src/lib/audit-cursor";
const env = process.env;
const local = env.NISA_LOCAL_SUPABASE === "1";
const options = { auth: { autoRefreshToken: false, persistSession: false } };
it.skipIf(!local)(
  "checks grants against real local Supabase JWTs",
  async () => {
    const url = env.NEXT_PUBLIC_SUPABASE_URL!;
    if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url))
      throw Error("Local Supabase only");
    const db = createClient(
      url,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      options,
    );
    const registration = await db.auth.signUp({
      email: "uninvited@example.test",
      password: crypto.randomUUID(),
    });
    expect(registration.error?.code).toBe("signup_disabled");
    expect(registration.data.user).toBeNull();
    const anonymous = await db.from("profiles").select("id");
    expect(anonymous.error?.code).toBe("42501");
    for (const role of ["admin", "demo"]) {
      const { data, error } = await db.auth.signInWithPassword({
        email: env["SEED_" + role.toUpperCase() + "_EMAIL"]!,
        password: env["SEED_" + role.toUpperCase() + "_PASSWORD"]!,
      });
      expect(error).toBeNull();
      const profiles = await db.from("profiles").select("id,role");
      expect(profiles.data).toEqual([{ id: data.user!.id, role }]);
      const mutation = await db
        .from("profiles")
        .update({ role: "admin" })
        .eq("id", data.user!.id);
      expect(mutation.error?.code).toBe("42501");
      const sessions = await db.from("upload_sessions").select("id");
      expect(sessions.error?.code).toBe("42501");
      const privileged = await db.rpc("abort_upload", {
        actor: data.user!.id,
        sid: crypto.randomUUID(),
        confirmed: true,
      });
      expect(privileged.error?.code).toBe("42501");
      await db.auth.signOut({ scope: "local" });
    }
  },
);

// Disposable Actions database only. No B2 account or storage calls are involved.
it.skipIf(!local || env.GITHUB_ACTIONS !== "true")(
  "serializes competing reservations under a constrained quota",
  async () => {
    const url = env.NEXT_PUBLIC_SUPABASE_URL!;
    if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url))
      throw Error("Local Supabase only");
    const service = createClient(url, env.SUPABASE_SECRET_KEY!, options);
    const { data: admin } = await service
      .from("profiles")
      .select("id")
      .eq("role", "admin")
      .single();
    expect(admin).toBeTruthy();
    const bucket = await service
      .from("buckets")
      .insert({
        name: "bucket-ci",
        provider_name: "bucket-ci",
        created_by: admin!.id,
        state: "ready",
      })
      .select("id")
      .single();
    expect(bucket.error).toBeNull();
    const quota = await service
      .from("workspace_quota")
      .update({ limit_bytes: 100000000 })
      .eq("id", 1)
      .eq("used_bytes", 0)
      .eq("reserved_bytes", 0)
      .eq("cleanup_bytes", 0)
      .eq("limit_bytes", 1073741824)
      .select("id")
      .single();
    expect(quota.error).toBeNull();
    try {
      const responses = await Promise.all(
        ["A", "B"].map((n) =>
          service
            .rpc("reserve_upload", {
              actor: admin!.id,
              bucket: bucket.data!.id,
              folder: null,
              filename: n + ".pdf",
              bytes: 50000000,
              mime: "application/pdf",
              idem: crypto.randomUUID(),
            })
            .single(),
        ),
      );
      expect(
        responses.filter((r) => r.error?.message === "QUOTA_EXCEEDED"),
      ).toHaveLength(1);
      const success = responses.find((r) => !r.error)?.data as { id: string };
      expect(success.id).toBeDefined();
      const reserved = await service
        .from("workspace_quota")
        .select("reserved_bytes")
        .single();
      expect(reserved.data?.reserved_bytes).toBe(100000000);
      // Exercise the same single composite response that the REST handlers consume.
      const canceled = await service.rpc("upload_transition", {
        actor: admin!.id,
        sid: success.id,
        step: "cancel",
        remote: "",
        rid: crypto.randomUUID(),
      });
      expect(canceled.error).toBeNull();
      expect(canceled.data).toMatchObject({ id: success.id, state: "error" });
      const abort = await service.rpc("abort_upload", {
        actor: admin!.id,
        sid: success.id,
        confirmed: true,
      });
      expect(abort.error).toBeNull();
    } finally {
      const reset = await service
        .from("workspace_quota")
        .update({ limit_bytes: 1073741824 })
        .eq("id", 1)
        .select("reserved_bytes")
        .single();
      expect(reset.data?.reserved_bytes).toBe(0);
    }
  },
  15000,
);

// Audit keyset pagination through real PostgREST and RLS: admin pages, demo sees nothing.
it.skipIf(!local || env.GITHUB_ACTIONS !== "true")(
  "pages audit events by keyset for admin only",
  async () => {
    const url = env.NEXT_PUBLIC_SUPABASE_URL!;
    if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url))
      throw Error("Local Supabase only");
    const service = createClient(url, env.SUPABASE_SECRET_KEY!, options);
    const at = "2026-12-13T10:00:00.123456+00:00";
    const ids = [1, 2, 3].map((n) => n + "0000000-0000-4000-8000-0000000000c1");
    const inserted = await service.from("audit_events").insert(
      ids.map((id) => ({
        id,
        action: "ci_keyset",
        target_type: "file",
        outcome: "success",
        request_id: crypto.randomUUID(),
        created_at: at,
      })),
    );
    expect(inserted.error).toBeNull();
    for (const role of ["admin", "demo"]) {
      const db = createClient(
        url,
        env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        options,
      );
      const signIn = await db.auth.signInWithPassword({
        email: env["SEED_" + role.toUpperCase() + "_EMAIL"]!,
        password: env["SEED_" + role.toUpperCase() + "_PASSWORD"]!,
      });
      expect(signIn.error).toBeNull();
      const page = (after?: [string, string]) => {
        let q = db
          .from("audit_events")
          .select("id,created_at")
          .eq("action", "ci_keyset")
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .limit(2);
        if (after) q = q.or(auditAfter(...after));
        return q;
      };
      const first = await page();
      expect(first.error).toBeNull();
      if (role === "demo") {
        expect(first.data).toEqual([]);
      } else {
        expect(first.data!.map((r) => r.id)).toEqual(ids.slice(0, 2));
        const last = first.data![1];
        const second = await page([last.created_at, last.id]);
        expect(second.error).toBeNull();
        expect(second.data!.map((r) => r.id)).toEqual([ids[2]]);
      }
      await db.auth.signOut({ scope: "local" });
    }
  },
  15000,
);
