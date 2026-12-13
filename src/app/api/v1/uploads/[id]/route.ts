import { upload } from "@/server/storage/uploads";
export const runtime = "nodejs";
export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  return upload(req, "status", (await ctx.params).id);
}
export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  return upload(req, "cancel", (await ctx.params).id);
}
