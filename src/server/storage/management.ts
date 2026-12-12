import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";
import type { BucketStore } from "./b2";
export type Operation = Database["public"]["Tables"]["operations"]["Row"];
export async function runBucket(
  db: SupabaseClient<Database>,
  store: BucketStore,
  op: Operation,
  rid: string,
) {
  if (op.state !== "pending") return op;
  const actor = op.actor_id,
    operation = op.id;
  const claim = await db.rpc("claim_bucket", { actor, operation });
  if (claim.error || !claim.data) return op;
  try {
    const { data: b } = await db
      .from("buckets")
      .select("id,name,provider_name,required,external_id,state")
      .eq("id", op.target_id)
      .single();
    if (!b || b.provider_name !== b.name) return op;
    const outcome =
      op.kind === "create_bucket" && b.state === "pending"
        ? await store.ensure(b)
        : op.kind === "delete_bucket" && b.state === "deleting"
          ? await store.removeEmpty(b)
          : null;
    if (!outcome) return op;
    const settled = await db.rpc("settle_bucket", {
      actor,
      operation,
      attempt: claim.data.attempts,
      remote_id: outcome.remoteId,
      issue: outcome.issue,
      rid,
    });
    return settled.data ?? op;
  } catch {
    // An ambiguous remote result must keep the durable intent for a verified retry.
    return op;
  }
}
