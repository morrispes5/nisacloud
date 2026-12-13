import { Workspace } from "@/components/workspace";
import { loadWorkspace } from "@/server/workspace";
import { loadStats } from "@/server/stats";
export default async function Overview() {
  const data = await loadWorkspace();
  // The overview still renders from the bounded workspace read if stats are unavailable.
  const stats = await loadStats(data.user)
    .then((r) => r.value)
    .catch(() => null);
  return <Workspace {...data} stats={stats} overview />;
}
