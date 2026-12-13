import { upload } from "@/server/storage/uploads";
export const runtime = "nodejs";
export async function POST(req: Request) {
  return upload(req, "reserve");
}
