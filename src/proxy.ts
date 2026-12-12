import createMiddleware from "next-intl/middleware";
import { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { routing } from "./i18n/routing";
import { settings } from "./server/config";
const localize = createMiddleware(routing);
export default async function proxy(request: NextRequest) {
  const options = settings();
  if (!options || !request.nextUrl.pathname.endsWith("/overview"))
    return localize(request);
  let response = localize(request);
  const client = createServerClient(options.url, options.key, {
    cookieOptions: options.cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes) {
        for (const { name, value } of changes) request.cookies.set(name, value);
        response = localize(request);
        for (const { name, value, options } of changes)
          response.cookies.set(name, value, options);
      },
    },
  });
  await client.auth.getUser();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: ["/", "/(en|id)/:path*", "/login", "/overview"],
};
