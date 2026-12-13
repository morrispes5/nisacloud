import { upload } from "@/server/storage/uploads";
export const runtime = "nodejs";
export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  return upload(req, "finalize", (await ctx.params).id);
}
