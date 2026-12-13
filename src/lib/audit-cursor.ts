// Keyset on (created_at desc, id asc), matching the audit_page index. Values are pre-validated.
export function auditAfter(at: string, id: string) {
  return `created_at.lt."${at}",and(created_at.eq."${at}",id.gt.${id})`;
}
