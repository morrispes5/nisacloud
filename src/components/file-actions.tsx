"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, Eye, Link2, Copy } from "lucide-react";

type Link = { url: string; expiresAt: string };
const previewable = /\.(pdf|jpe?g)$/i;
// Signed URLs are bearer credentials: kept in memory only, never logged or stored.
export function FileActions({
  id,
  name,
  admin,
}: {
  id: string;
  name: string;
  admin: boolean;
}) {
  const t = useTranslations(),
    locale = useLocale();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sharing, setSharing] = useState(false),
    [agreed, setAgreed] = useState(false),
    [shared, setShared] = useState<Link | null>(null),
    [copied, setCopied] = useState(false);
  async function request(path: "link" | "share", body: object) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        "/api/v1/files/" + encodeURIComponent(id) + "/" + path,
        {
          method: "POST",
          body: JSON.stringify(body),
          headers: { "content-type": "application/json" },
          cache: "no-store",
          referrerPolicy: "no-referrer",
        },
      );
      const value = await response.json();
      if (response.ok) return value.data as Link;
      setError(
        value.error?.code === "STORAGE_DISABLED"
          ? "linkDisabled"
          : "linkFailed",
      );
    } catch {
      setError("linkFailed");
    } finally {
      setBusy(false);
    }
    return null;
  }
  async function preview() {
    // Open the tab inside the click so the browser does not block it.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    const link = await request("link", { purpose: "preview" });
    if (link && tab) tab.location.replace(link.url);
    else tab?.close();
  }
  async function download() {
    const link = await request("link", { purpose: "download" });
    if (link) window.location.assign(link.url);
  }
  async function share() {
    const link = await request("share", {});
    if (link) setShared(link);
  }
  const time = (value: string) =>
    new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(
      new Date(value),
    );
  return (
    <div className="file-actions">
      <div className="tools">
        {previewable.test(name) && (
          <button
            type="button"
            className="action"
            disabled={busy}
            onClick={preview}
          >
            <Eye /> {t("preview")}
          </button>
        )}
        <button
          type="button"
          className="action"
          disabled={busy}
          onClick={download}
        >
          <Download /> {t("download")}
        </button>
        {admin && !sharing && (
          <button
            type="button"
            className="action"
            disabled={busy}
            onClick={() => setSharing(true)}
          >
            <Link2 /> {t("share")}
          </button>
        )}
      </div>
      {!previewable.test(name) && <p>{t("downloadOnly")}</p>}
      {admin && sharing && !shared && (
        <div className="share">
          <p id={"warn-" + id}>{t("shareWarning")}</p>
          <label>
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              aria-describedby={"warn-" + id}
            />
            {t("shareAgree")}
          </label>
          <button
            type="button"
            className="action"
            disabled={busy || !agreed}
            onClick={share}
          >
            {t("shareCreate")}
          </button>
        </div>
      )}
      {shared && (
        <div className="share">
          <label htmlFor={"link-" + id}>{t("shareReady")}</label>
          <div className="field">
            <input
              id={"link-" + id}
              readOnly
              value={shared.url}
              onFocus={(e) => e.target.select()}
            />
          </div>
          <p>{t("expires", { time: time(shared.expiresAt) })}</p>
          <button
            type="button"
            className="action"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(shared.url);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            <Copy /> {copied ? t("copied") : t("copy")}
          </button>
        </div>
      )}
      {busy && <p role="status">{t("preparing")}</p>}
      {error && <div role="alert">{t(error)}</div>}
    </div>
  );
}
