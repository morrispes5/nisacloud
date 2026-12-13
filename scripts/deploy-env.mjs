// Offline check of a production environment. Reports variable names only, never values.
const flags = [
  "B2_ENABLE_UPLOAD",
  "B2_ENABLE_READ",
  "B2_ENABLE_MANAGEMENT",
  "B2_ENABLE_DELETE",
];
const httpsOrigin = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.origin === value;
  } catch {
    return false;
  }
};
export function checkDeployEnv(env) {
  const errors = [],
    warnings = [];
  const need = (name, test, why) => {
    if (!env[name]) errors.push(name + " is missing");
    else if (test && !test(env[name])) errors.push(name + " " + why);
  };
  need(
    "NEXT_PUBLIC_APP_URL",
    httpsOrigin,
    "must be the bare https origin of the deployment, with no path or trailing slash",
  );
  need(
    "NEXT_PUBLIC_SUPABASE_URL",
    (v) => httpsOrigin(v) && new URL(v).hostname.endsWith(".supabase.co"),
    "must be the https://<project>.supabase.co origin",
  );
  need("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  need(
    "SUPABASE_SECRET_KEY",
    (v) =>
      v !== env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
      !v.startsWith("sb_publishable_"),
    "must be the server secret key, not the publishable key",
  );
  // The limiter fails closed on Vercel, so login and writes need Upstash.
  need("UPSTASH_REDIS_REST_URL", httpsOrigin, "must be an https origin");
  need("UPSTASH_REDIS_REST_TOKEN");
  const on = {};
  for (const flag of flags) {
    const value = env[flag] ?? "false";
    if (value !== "true" && value !== "false")
      errors.push(flag + ' must be "true" or "false"');
    on[flag] = value === "true";
  }
  if (on.B2_ENABLE_UPLOAD || on.B2_ENABLE_READ || on.B2_ENABLE_DELETE) {
    need("B2_APPLICATION_KEY_ID");
    need("B2_APPLICATION_KEY");
    need(
      "B2_REGION",
      (v) => /^[a-z]{2}-[a-z]+-\d{3}$/.test(v),
      "must look like eu-central-003",
    );
  }
  if (on.B2_ENABLE_MANAGEMENT) {
    need("B2_ACCOUNT_ID");
    need("B2_APPLICATION_KEY_ID");
    need("B2_APPLICATION_KEY");
  }
  if (on.B2_ENABLE_DELETE && !on.B2_ENABLE_UPLOAD)
    errors.push("B2_ENABLE_DELETE needs B2_ENABLE_UPLOAD for file deletion");
  for (const name of Object.keys(env)) {
    if (
      name.startsWith("NEXT_PUBLIC_") &&
      /SECRET|TOKEN|PASSWORD|APPLICATION_KEY/.test(name)
    )
      errors.push(name + " looks like a secret exposed to the browser");
    if (/^SEED_.*_PASSWORD$/.test(name) && env[name])
      errors.push(name + " belongs to local seeding, not the deployed runtime");
  }
  const features = {
    upload: on.B2_ENABLE_UPLOAD,
    previewDownloadShare: on.B2_ENABLE_READ,
    bucketCreate: on.B2_ENABLE_MANAGEMENT,
    bucketAndFileDelete: on.B2_ENABLE_MANAGEMENT && on.B2_ENABLE_DELETE,
  };
  if (!features.upload)
    warnings.push("Uploads are off (UAS task 3 needs B2_ENABLE_UPLOAD=true)");
  if (!features.previewDownloadShare)
    warnings.push("Preview, download and share are off (B2_ENABLE_READ)");
  if (!features.bucketCreate)
    warnings.push("Bucket creation is off (B2_ENABLE_MANAGEMENT)");
  return { ok: errors.length === 0, errors, warnings, features };
}
