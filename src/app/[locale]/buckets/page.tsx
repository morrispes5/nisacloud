import { Workspace } from "@/components/workspace";
import { loadWorkspace } from "@/server/workspace";
export default async function Buckets() {
  return <Workspace {...await loadWorkspace()} />;
}
