import { fileLink } from "@/server/storage/links";
export const runtime = "nodejs";
export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  return fileLink(req, "link", (await ctx.params).id);
}
