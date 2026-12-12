"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

export type Edit = {
  kind: "create" | "folder" | "removeFolder" | "removeBucket";
  id?: string;
  name?: string;
  parentId?: string;
};
const messages: Record<string, string> = {
  STORAGE_DISABLED: "future",
  VALIDATION_ERROR: "badName",
  FORBIDDEN: "blocked",
  PROTECTED_BUCKET: "blocked",
  FOLDER_NOT_EMPTY: "notEmpty",
  BUCKET_NOT_EMPTY: "notEmpty",
  NAME_CONFLICT: "conflict",
  DEPTH_LIMIT: "tooDeep",
  BUCKET_LIMIT: "tooMany",
  RATE_LIMITED: "limit",
  NOT_FOUND: "missing",
  STATE_CONFLICT: "blocked",
};
export function EntryDialog({
  edit,
  finish,
}: {
  edit: Edit;
  finish: (saved: boolean) => void;
}) {
  const t = useTranslations();
  const ref = useRef<HTMLDialogElement>(null);
  const retry = useRef<{ body: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);
  const remove = edit.kind === "removeBucket" || edit.kind === "removeFolder";
  const path =
    edit.kind === "create"
      ? "buckets"
      : edit.kind === "removeFolder"
        ? "folders/" + edit.id
        : "buckets/" + edit.id + (remove ? "" : "/folders");
  useEffect(() => {
    const element = ref.current!;
    element.showModal();
    return () => element.close();
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const name = String(new FormData(event.currentTarget).get("entry"))
      .trim()
      .normalize();
    if (
      remove
        ? name !== edit.name
        : edit.kind === "create"
          ? !/^bucket-[a-z0-9][a-z0-9-]*$/.test(name) || name.endsWith("-")
          : !name || name === "." || name === ".." || /[\/\\\p{Cc}]/u.test(name)
    ) {
      setError("badName");
      return;
    }
    const body = JSON.stringify(
      remove ? { confirmation: name } : { name, parentId: edit.parentId },
    );
    if (retry.current?.body !== body)
      retry.current = { body, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/" + path, {
        method: remove ? "DELETE" : "POST",
        body,
        headers: {
          "content-type": "application/json",
          "idempotency-key": retry.current.key,
        },
      });
      if (response.status === 202) {
        setError("waiting");
        setPending(true);
        return;
      }
      if (response.ok) {
        ref.current?.close();
        finish(true);
        return;
      }
      const code = (await response.json()).error?.code;
      if (response.status === 409) retry.current = null;
      setError(messages[code] ?? "failed");
    } catch {
      setError("failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className="info"
      aria-labelledby="editTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) finish(false);
      }}
    >
      <h2 id="editTitle">{t(edit.kind)}</h2>
      <p id="editHint">
        {remove
          ? t("confirmName", { name: edit.name! })
          : t(edit.kind === "create" ? "bucketHint" : "folderHint")}
      </p>
      <form onSubmit={submit}>
        <label htmlFor="entry">{t("name")}</label>
        <div className="field">
          <input
            id="entry"
            name="entry"
            autoComplete="off"
            required
            readOnly={pending || busy}
            maxLength={edit.kind === "create" ? 63 : 128}
            aria-describedby="editHint"
            defaultValue={edit.kind === "create" ? "bucket-" : ""}
          />
        </div>
        {error && <div role="alert">{t(error)}</div>}
        <div className="tools">
          <button
            type="button"
            disabled={busy}
            className="action"
            onClick={() => finish(false)}
          >
            {t("close")}
          </button>
          <button
            disabled={busy}
            className={remove ? "action destructive" : "action solid"}
            type="submit"
          >
            {t(
              busy
                ? "busy"
                : pending
                  ? "refresh"
                  : remove
                    ? "deleteNow"
                    : "save",
            )}
          </button>
        </div>
      </form>
    </dialog>
  );
}
