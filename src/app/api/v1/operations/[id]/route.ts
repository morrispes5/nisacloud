import { manage } from "@/server/storage/handler";
export const runtime = "nodejs";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return manage(request, "operation", (await params).id);
}
