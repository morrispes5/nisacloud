import { handleAuth } from "@/server/handlers";
export const runtime = "nodejs";
export function GET(request: Request) {
  return handleAuth(request, "me");
}
