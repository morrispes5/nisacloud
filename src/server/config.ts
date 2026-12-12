import "server-only";
// Resolve server settings at request time so isolated tests can supply local endpoints.
export function appOrigin() {
  const { NEXT_PUBLIC_APP_URL } = process.env;
  return NEXT_PUBLIC_APP_URL;
}
export function settings() {
  const {
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  } = process.env;
  if (!url || !key) return null;
  return {
    url,
    key,
    cookieOptions: {
      httpOnly: true,
      secure: appOrigin()?.startsWith("https://") ?? true,
      sameSite: "lax" as const,
      path: "/",
    },
  };
}
