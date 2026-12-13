"use client";
import { useRef, useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { Upload, CloudUpload } from "lucide-react";
import { mimeFor, maxBytes, multipartAt } from "@/lib/upload";
import type { transfer, Reservation } from "@/lib/transfer";
const base = "/api/v1/uploads";
type Job = {
  id: string;
  file: File;
  name: string;
  state: string;
  percent: number;
  session?: Reservation;
  task?: ReturnType<typeof transfer>;
  existing?: string;
  overwrite?: string;
  sent?: boolean;
  busy?: boolean;
};
async function post(path: string, value: unknown, idem?: string) {
  const r = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(idem ? { "Idempotency-Key": idem } : {}),
    },
    body: JSON.stringify(value),
  });
  const json = await r.json();
  if (!r.ok) throw json.error;
  if (r.status === 202) throw Error();
  return json.data ?? json;
}
export function UploadDialog({
  bucketId,
  folderId,
  destination,
}: {
  bucketId: string;
  folderId?: string;
  destination: string;
}) {
  const t = useTranslations(),
    router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null),
    picker = useRef<HTMLInputElement>(null);
  const queue = useRef<Job[]>([]);
  const [rows, setRows] = useState<Job[]>([]);
  const [hover, setHover] = useState(false);
  function draw() {
    setRows(queue.current.map((j) => ({ ...j })));
  }
  function pump() {
    let slots = 2 - queue.current.filter((j) => j.busy).length;
    for (const j of queue.current)
      if (!j.busy && j.state === "queued" && slots-- > 0) void start(j);
    draw();
  }
  function stop(j: Job) {
    j.state = "stopped";
    j.task?.cancel();
    j.task?.dispose();
    j.task = undefined;
    if (j.session)
      void fetch(base + "/" + j.session.sessionId, {
        method: "DELETE",
        keepalive: true,
      }).catch(() => {});
    draw();
  }
  useEffect(() => {
    const list = queue.current;
    return () => {
      for (const j of list) j.task?.dispose();
    };
  }, []);
  async function start(j: Job) {
    j.busy = true;
    j.state = "busy";
    const canceled = () => j.state === "stopped";
    try {
      const mimeType = mimeFor(j.name);
      if (
        !mimeType ||
        !j.file.size ||
        j.file.size > maxBytes ||
        (j.file.type && j.file.type !== mimeType)
      ) {
        j.state = "invalidUpload";
        return;
      }
      if (!j.session)
        j.session = await post(
          base,
          {
            bucketId,
            folderId,
            name: j.name,
            sizeBytes: j.file.size,
            mimeType,
            ...(j.overwrite
              ? { conflictAction: "overwrite", overwriteFileId: j.overwrite }
              : {}),
          },
          j.id,
        );
      if (canceled()) {
        stop(j);
        return;
      }
      const session = j.session!;
      if (!j.sent) {
        const { transfer } = await import("@/lib/transfer");
        if (canceled()) return;
        const retry = !!j.task;
        j.task ??= transfer({
          file: new File([j.file], j.name, { type: mimeType }),
          session,
          progress: (n) => {
            j.percent = n;
            draw();
          },
          post,
        });
        j.state = "sending";
        draw();
        await j.task.send(retry);
        if (canceled()) return;
        j.sent = true;
        j.task.dispose();
        j.task = undefined;
      }
      j.state = "checking";
      draw();
      await post(base + "/" + session.sessionId + "/finalize", {});
      j.state = "uploaded";
      j.percent = 100;
      router.refresh();
    } catch (error) {
      if (canceled()) return;
      const e = error as { code?: string; existingFileId?: string };
      j.existing = e?.existingFileId;
      j.state =
        e?.code === "NAME_CONFLICT"
          ? "duplicate"
          : e?.code === "INVALID_FILE"
            ? "invalidUpload"
            : e?.code === "QUOTA_EXCEEDED"
              ? "quotaFull"
              : e?.code === "ACTIVE_UPLOAD"
                ? "activeUpload"
                : "uploadError";
    } finally {
      j.busy = false;
      pump();
    }
  }
  function add(files: FileList | null) {
    for (const file of Array.from(files ?? []))
      queue.current.push({
        file,
        id: crypto.randomUUID(),
        name: file.name,
        state: "queued",
        percent: 0,
      });
    pump();
  }
  const active = rows.some((j) => j.busy || j.state === "queued");
  return (
    <>
      <button
        className="action solid"
        onClick={() => {
          dialog.current?.showModal();
          void post(base + "/cleanup", {}).catch(() => {});
        }}
      >
        <Upload />
        {t("upload")}
      </button>
      <dialog
        ref={dialog}
        className="info transfers"
        aria-labelledby="upload-title"
        onCancel={(e) => {
          if (active) e.preventDefault();
        }}
        onClose={() => {
          for (const j of queue.current)
            if (j.session && j.state === "uploadError" && !j.sent) stop(j);
          queue.current.length = 0;
          draw();
        }}
      >
        <h2 id="upload-title">{t("upload")}</h2>
        <p>{destination}</p>
        <input
          hidden
          multiple
          ref={picker}
          type="file"
          accept=".pdf,.jpg,.jpeg,.docx,.xlsx"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
        <button
          className="drop"
          data-hover={hover}
          onClick={() => picker.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setHover(true);
          }}
          onDragLeave={() => setHover(false)}
          onDrop={(e) => {
            e.preventDefault();
            setHover(false);
            add(e.dataTransfer.files);
          }}
        >
          <CloudUpload size={32} />
          <strong>{t("chooseFiles")}</strong>
          <small>PDF · DOCX · XLSX · JPG ≤ 50 MB</small>
        </button>
        <ul>
          {rows.map((row, i) => {
            const get = () => queue.current[i];
            return (
              <li key={row.id}>
                <strong>{row.name}</strong>
                <div role="status">
                  {t(row.state)} {row.busy && row.percent + "%"}
                </div>
                <progress max="100" value={row.percent} aria-label={row.name} />
                {row.state === "duplicate" && (
                  <>
                    <button
                      className="action"
                      onClick={() => {
                        const j = get();
                        j.name = j.name.replace(
                          /(?: \((\d+)\))?(\.[^.]+)$/,
                          (_, n, x) => " (" + (Number(n || 0) + 1) + ")" + x,
                        );
                        j.id = crypto.randomUUID();
                        j.overwrite = undefined;
                        j.state = "queued";
                        pump();
                      }}
                    >
                      {t("keepBoth")}
                    </button>
                    {row.existing && (
                      <button
                        className="action destructive"
                        onClick={() => {
                          const j = get();
                          j.overwrite = row.existing;
                          j.id = crypto.randomUUID();
                          j.state = "queued";
                          pump();
                        }}
                      >
                        {t("overwrite")}
                      </button>
                    )}
                  </>
                )}
                {["sending", "paused"].includes(row.state) &&
                  row.file.size >= multipartAt && (
                    <button
                      className="action"
                      onClick={() => {
                        const j = get();
                        j.task?.pause();
                        j.state = j.state === "sending" ? "paused" : "sending";
                        draw();
                      }}
                    >
                      {t(
                        row.state === "paused" ? "resumeUpload" : "pauseUpload",
                      )}
                    </button>
                  )}
                {["uploadError", "activeUpload", "quotaFull"].includes(
                  row.state,
                ) && (
                  <button
                    className="action"
                    onClick={() => {
                      get().state = "queued";
                      pump();
                    }}
                  >
                    {t("retryUpload")}
                  </button>
                )}
                {[
                  "sending",
                  "paused",
                  "queued",
                  "duplicate",
                  "uploadError",
                  "busy",
                ].includes(row.state) &&
                  !row.sent && (
                    <button className="action" onClick={() => stop(get())}>
                      {t("cancelUpload")}
                    </button>
                  )}
              </li>
            );
          })}
        </ul>
        <button
          className="action"
          disabled={active}
          onClick={() => dialog.current?.close()}
        >
          {t("close")}
        </button>
      </dialog>
    </>
  );
}
