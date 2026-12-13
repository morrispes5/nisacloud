import { deleteFile } from "@/server/storage/delete-file";
export const runtime = "nodejs";
export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  return deleteFile(req, (await ctx.params).id);
}
