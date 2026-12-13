import "server-only";
import { allowHealth } from "./limiter";

// Availability only: no dependency checks, secrets or configuration details.
export async function health(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  let allowed = true;
  try {
    allowed = await allowHealth(request);
  } catch {
    // A limiter outage must not make the app look down.
  }
  if (!allowed)
    return Response.json(
      { error: { code: "RATE_LIMITED", message: "Request failed" } },
      { status: 429, headers: { ...headers, "Retry-After": "60" } },
    );
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  return Response.json(
    {
      status: "ok",
      environment: process.env.VERCEL_ENV ?? "local",
      commit: sha && /^[0-9a-f]{40}$/.test(sha) ? sha.slice(0, 7) : null,
    },
    { headers },
  );
}
