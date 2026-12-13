import { createClient } from "@supabase/supabase-js";
const env = process.env;
const url = new URL(env.NEXT_PUBLIC_SUPABASE_URL);
// A hosted project needs an explicit, matching opt-in so a stray env file cannot seed it.
const local = ["localhost", "127.0.0.1"].includes(url.hostname);
if (
  !local &&
  !(url.protocol === "https:" && env.SEED_REMOTE_HOST === url.hostname)
)
  throw Error(
    "Seeding requires a local Supabase instance, or SEED_REMOTE_HOST set to the hosted project's hostname",
  );
const db = createClient(url.origin, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const accounts = ["admin", "demo"].map((role) => {
  const prefix = "SEED_" + role.toUpperCase();
  const email = env[prefix + "_EMAIL"]?.trim().toLowerCase(),
    password = env[prefix + "_PASSWORD"];
  if (!email || !password || password.length < 12)
    throw Error(
      "Supply distinct local seed emails and passwords of at least 12 characters",
    );
  return { role, email, password };
});
if (accounts[0].email === accounts[1].email) throw Error("Use distinct emails");
for (const account of accounts) {
  const { role, email, password } = account;
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { nisacloud_seed: role },
  });
  let user = data.user;
  if (error) {
    if (error.code !== "email_exists" && error.code !== "user_already_exists")
      throw error;
    const result = await db.auth.admin.listUsers({ perPage: 1000 });
    if (result.error) throw result.error;
    user = result.data.users.find(
      (u) => u.email === email && u.app_metadata.nisacloud_seed === role,
    );
    if (!user)
      throw Error("Existing user is not a matching local seed account");
  }
  const result = await db
    .from("profiles")
    .upsert(
      { id: user.id, role, display_name: role === "admin" ? "Nisa" : "Demo" },
      { onConflict: "id", ignoreDuplicates: true },
    );
  if (result.error) throw result.error;
  console.log((local ? "Local" : "Hosted") + " profile ready", role);
}
