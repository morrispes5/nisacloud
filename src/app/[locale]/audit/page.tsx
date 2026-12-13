import { notFound } from "next/navigation";
import { Workspace } from "@/components/workspace";
import { AuditView } from "@/components/audit-view";
import { loadWorkspace } from "@/server/workspace";
import { listAudit, parseAudit } from "@/server/audit";

export default async function Audit({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const data = await loadWorkspace();
  if (data.user.role !== "admin") notFound();
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams))
    if (typeof value === "string" && (key === "cursor" || key === "outcome"))
      params.set(key, value);
  const input = parseAudit(params);
  if (!input) notFound();
  const page = await listAudit(input);
  return (
    <Workspace
      {...data}
      panel={
        <AuditView
          entries={page.data}
          nextCursor={page.nextCursor}
          self={data.user.id}
          outcome={input.outcome}
        />
      }
    />
  );
}
