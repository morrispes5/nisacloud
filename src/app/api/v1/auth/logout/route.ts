import { handleAuth } from "@/server/handlers";
export const runtime = "nodejs";
export function POST(request: Request) {
  return handleAuth(request, "logout");
}
