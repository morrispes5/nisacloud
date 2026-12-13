"use client";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import type { AuditEntry } from "@/server/audit";

const outcomes = ["success", "pending", "denied", "conflict"] as const;
export function AuditView({
  entries,
  nextCursor,
  self,
  outcome,
}: {
  entries: AuditEntry[];
  nextCursor: string | null;
  self: string;
  outcome?: string;
}) {
  const t = useTranslations(),
    locale = useLocale();
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "medium",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value));
  const filter = (value?: string) => (value ? "?outcome=" + value : "");
  return (
    <section className="audit" aria-label={t("audit")}>
      <div className="lineup">
        <div>
          <h1>{t("audit")}</h1>
          <p>{t("auditHint")}</p>
        </div>
      </div>
      <nav className="chips" aria-label={t("outcome")}>
        <Link href={"/audit"} aria-current={!outcome ? "page" : undefined}>
          {t("all")}
        </Link>
        {outcomes.map((o) => (
          <Link
            key={o}
            href={"/audit" + filter(o)}
            aria-current={outcome === o ? "page" : undefined}
          >
            {t("outcome_" + o)}
          </Link>
        ))}
      </nav>
      {entries.length ? (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th scope="col">{t("time")}</th>
                <th scope="col">{t("action")}</th>
                <th scope="col">{t("target")}</th>
                <th scope="col">{t("outcome")}</th>
                <th scope="col">{t("actor")}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td>{date(e.createdAt)}</td>
                  <td>
                    <code>{e.action}</code>
                    {e.details.purpose && " · " + e.details.purpose}
                  </td>
                  <td>
                    {e.targetType}
                    {e.targetId && (
                      <small title={e.targetId}>
                        {" "}
                        {e.targetId.slice(0, 8)}
                      </small>
                    )}
                  </td>
                  <td data-outcome={e.outcome}>
                    {outcomes.includes(e.outcome as (typeof outcomes)[number])
                      ? t("outcome_" + e.outcome)
                      : e.outcome}
                  </td>
                  <td>
                    {e.actorId === self
                      ? t("you")
                      : e.actorId
                        ? e.actorId.slice(0, 8)
                        : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="blank">{t("auditEmpty")}</p>
      )}
      {nextCursor && (
        <Link
          className="action"
          href={
            "/audit?cursor=" +
            encodeURIComponent(nextCursor) +
            (outcome ? "&outcome=" + outcome : "")
          }
        >
          {t("older")}
        </Link>
      )}
    </section>
  );
}
