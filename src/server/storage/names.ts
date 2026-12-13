import type { ManagedBucket } from "./b2";
export function resolveBucket(
  b: ManagedBucket & { provider_name: string },
): ManagedBucket | null {
  if (
    b.name !== b.provider_name &&
    !(
      b.required &&
      /^bucket-(akademik|dosen|materi|administrasi|arsip)$/.test(b.name) &&
      b.provider_name.startsWith(b.name + "-nc-") &&
      /^[0-9a-f]{8}$/.test(b.provider_name.slice(b.name.length + 4))
    )
  )
    return null;
  return {
    id: b.id,
    required: b.required,
    external_id: b.external_id,
    name: b.provider_name,
  };
}
