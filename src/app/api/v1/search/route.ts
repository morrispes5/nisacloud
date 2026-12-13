import { manage } from "@/server/storage/handler";
export const runtime = "nodejs";
export async function GET(request: Request) {
  return manage(request, "search");
}
