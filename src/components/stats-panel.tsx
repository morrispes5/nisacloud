"use client";
import { useTranslations } from "next-intl";
import type { Stats } from "@/server/stats";

export function bytes(value: number) {
  if (value < 1024) return value + " B";
  if (value < 1048576) return Math.ceil(value / 1024) + " KiB";
  return (value / 1048576).toFixed(1) + " MiB";
}
// Bar breakdown built from the stats API; plain CSS bars with text values for screen readers.
export function StatsPanel({ stats }: { stats: Stats }) {
  const t = useTranslations();
  const maxBucket = Math.max(1, ...stats.buckets.map((b) => b.bytes));
  const maxType = Math.max(1, ...stats.types.map((k) => k.files));
  return (
    <section className="insights" aria-label={t("breakdown")}>
      <div>
        <h2>{t("byBucket")}</h2>
        <ul className="bars">
          {stats.buckets.map((b) => (
            <li key={b.id}>
              <span>{b.name.replace(/^bucket-/, "")}</span>
              <meter
                aria-label={b.name}
                min={0}
                max={maxBucket}
                value={b.bytes}
              />
              <span>
                {t("fileCount", { number: b.files })} · {bytes(b.bytes)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h2>{t("byType")}</h2>
        <ul className="bars">
          {stats.types.map((k) => (
            <li key={k.kind}>
              <span>{k.kind.toUpperCase()}</span>
              <meter
                aria-label={k.kind.toUpperCase()}
                min={0}
                max={maxType}
                value={k.files}
              />
              <span>
                {t("fileCount", { number: k.files })} · {bytes(k.bytes)}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className="footnote">
        {t("folderCount", { number: stats.totals.folders })} · {t("reserved")}{" "}
        {bytes(stats.quota.reservedBytes)}
        {stats.truncated && " · " + t("statsTruncated")}
      </p>
    </section>
  );
}
