import { manage } from "@/server/storage/handler";
export const runtime = "nodejs";
export async function POST(request: Request) {
  return manage(request, "reconcile");
}
