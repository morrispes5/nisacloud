import "server-only";
import type { Database } from "./database.types";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { authClient, profileFor } from "./auth";
import { credentials, sameOrigin, jsonBody } from "./requests";
import { appOrigin, settings } from "./config";
import { allowLogin } from "./limiter";
export async function handleAuth(
  request: Request,
  action: "login" | "logout" | "me",
) {
  const requestId = crypto.randomUUID();
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Request-Id": requestId,
  };
  function failure(status: number, code: string) {
    return NextResponse.json(
      { error: { code, message: "Request failed", requestId } },
      {
        status,
        headers: status === 429 ? { ...headers, "Retry-After": "60" } : headers,
      },
    );
  }
  async function audit(actor: string | null, outcome: string) {
    const db = createClient<Database>(
      settings()!.url,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { error } = await db.from("audit_events").insert({
      actor_id: actor,
      action,
      target_type: "session",
      outcome,
      request_id: requestId,
    });
    if (error) throw Error("Audit failed");
  }
  try {
    if (action !== "me" && !sameOrigin(request, appOrigin()))
      return failure(403, "CSRF");
    const unauthorized = () => failure(401, "UNAUTHENTICATED");
    if (action === "login") {
      const parsed = credentials.safeParse(await jsonBody(request));
      if (!parsed.success) return failure(400, "VALIDATION_ERROR");
      if (!(await allowLogin(request, parsed.data.email)))
        return failure(429, "RATE_LIMITED");
      const client = await authClient();
      const { data, error } = await client.auth.signInWithPassword(parsed.data);
      if (error || !data.user) {
        if (error?.status === 429) return failure(429, "RATE_LIMITED");
        if (error && (!error.status || error.status >= 500))
          return failure(503, "PROVIDER_UNAVAILABLE");
        await audit(null, "denied");
        return unauthorized();
      }
      try {
        const profile = await profileFor(client, data.user.id);
        await audit(data.user.id, profile ? "success" : "denied");
        if (!profile) {
          await client.auth.signOut({ scope: "local" });
          return unauthorized();
        }
        return NextResponse.json(
          { data: profile, meta: { requestId } },
          { headers },
        );
      } catch (error) {
        await client.auth.signOut({ scope: "local" });
        throw error;
      }
    }
    if (
      action === "logout" &&
      request.body &&
      !z.strictObject({}).safeParse(await jsonBody(request)).success
    )
      return failure(400, "VALIDATION_ERROR");
    const client = await authClient();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (action === "logout") {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      if (!user) return unauthorized();
      await audit(user.id, "success");
      return new NextResponse(null, { status: 204, headers });
    }
    if (!user) return unauthorized();
    const profile = await profileFor(client, user.id);
    return profile
      ? NextResponse.json({ data: profile, meta: { requestId } }, { headers })
      : unauthorized();
  } catch {
    return failure(503, "PROVIDER_UNAVAILABLE");
  }
}
