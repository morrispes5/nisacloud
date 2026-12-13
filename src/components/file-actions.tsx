"use client";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, Eye, Link2, Copy, Trash2 } from "lucide-react";

type Link = { url: string; expiresAt: string };
const previewable = /\.(pdf|jpe?g)$/i;
// Signed URLs are bearer credentials: kept in memory only, never logged or stored.
export function FileActions({
  id,
  name,
  admin,
  onDeleted,
}: {
  id: string;
  name: string;
  admin: boolean;
  onDeleted?: () => void;
}) {
  const t = useTranslations(),
    locale = useLocale();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sharing, setSharing] = useState(false),
    [agreed, setAgreed] = useState(false),
    [shared, setShared] = useState<Link | null>(null),
    [copied, setCopied] = useState(false),
    [removing, setRemoving] = useState(false),
    [typed, setTyped] = useState("");
  // Keep one idempotency key so a retry after a pending result resumes the same delete.
  const deletion = useRef<string | null>(null);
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
  async function remove() {
    setBusy(true);
    setError("");
    deletion.current ??= crypto.randomUUID();
    try {
      const response = await fetch("/api/v1/files/" + encodeURIComponent(id), {
        method: "DELETE",
        body: JSON.stringify({ confirmation: typed }),
        headers: {
          "content-type": "application/json",
          "idempotency-key": deletion.current,
        },
        cache: "no-store",
      });
      if (response.status === 204) {
        onDeleted?.();
        return;
      }
      if (response.status === 202) {
        setError("deletePending");
        return;
      }
      const code = (await response.json()).error?.code;
      if (code !== "PROVIDER_UNAVAILABLE") deletion.current = null;
      setError(
        code === "STORAGE_DISABLED"
          ? "deleteDisabled"
          : code === "STATE_CONFLICT"
            ? "deleteMismatch"
            : "deleteFailed",
      );
    } catch {
      setError("deleteFailed");
    } finally {
      setBusy(false);
    }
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
            onClick={() => {
              setSharing(true);
              setRemoving(false);
            }}
          >
            <Link2 /> {t("share")}
          </button>
        )}
        {admin && !removing && (
          <button
            type="button"
            className="action destructive"
            disabled={busy}
            onClick={() => {
              setRemoving(true);
              setSharing(false);
            }}
          >
            <Trash2 /> {t("removeFile")}
          </button>
        )}
      </div>
      {!previewable.test(name) && <p>{t("downloadOnly")}</p>}
      {admin && removing && (
        <form
          className="share"
          onSubmit={(e) => {
            e.preventDefault();
            void remove();
          }}
        >
          <label htmlFor={"remove-" + id}>
            {t("removeFileHint", { name })}
          </label>
          <div className="field">
            <input
              id={"remove-" + id}
              autoComplete="off"
              value={typed}
              maxLength={128}
              onChange={(e) => setTyped(e.target.value)}
            />
          </div>
          <button
            type="submit"
            className="action destructive"
            disabled={busy || typed !== name}
          >
            {t("removeFileConfirm")}
          </button>
        </form>
      )}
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
