import { statsResponse } from "@/server/stats";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  return statsResponse();
}
