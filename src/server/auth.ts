import "server-only";
import type { Database } from "./database.types";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { settings } from "./config";
import { z } from "zod";
export async function authClient(readonly = false) {
  const config = settings();
  if (!config) throw Error("Missing authentication configuration");
  const store = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookieOptions: config.cookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(items) {
        if (readonly) return;
        for (const { name, value, options } of items)
          store.set(name, value, options);
      },
    },
  });
}
const profileSchema = z.object({
  id: z.uuid(),
  displayName: z.string(),
  role: z.enum(["admin", "demo"]),
});
export async function profileFor(
  client: Awaited<ReturnType<typeof authClient>>,
  id: string,
) {
  const { data, error } = await client
    .from("profiles")
    .select("id,displayName:display_name,role")
    .eq("id", id)
    .eq("active", true)
    .maybeSingle();
  if (error) throw Error("Profile lookup failed");
  return data ? profileSchema.parse(data) : null;
}
export async function currentProfile() {
  if (!settings()) return null;
  const client = await authClient(true);
  const {
    data: { user },
  } = await client.auth.getUser();
  return user ? profileFor(client, user.id) : null;
}
