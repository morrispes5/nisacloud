import { Workspace } from "@/components/workspace";
import { loadWorkspace } from "@/server/workspace";
export default async function Overview() {
  return <Workspace {...await loadWorkspace()} overview />;
}
