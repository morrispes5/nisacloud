import { manage } from "@/server/storage/handler";
export const runtime = "nodejs";
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return manage(request, "create_folder", (await params).id);
}
