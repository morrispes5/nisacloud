import { Workspace } from "@/components/workspace";
import { loadWorkspace } from "@/server/workspace";
export default async function Bucket({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <Workspace key={id} {...await loadWorkspace(id)} />;
}
