import { manage } from "@/server/storage/handler";
export const runtime = "nodejs";
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return manage(request, "delete_bucket", (await params).id);
}
