import { auditResponse } from "@/server/audit";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return auditResponse(request);
}
