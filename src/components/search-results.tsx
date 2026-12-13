"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { Search } from "lucide-react";
import { FileMark } from "./brand";

export type Hit = {
  id: string;
  name: string;
  bucketId: string;
  folderId: string | null;
  sizeBytes: number;
  updatedAt: string;
  location: { bucketName: string; path: { id: string; name: string }[] };
};
type State = {
  key: string;
  hits: Hit[];
  next: string | null;
  status: "loading" | "ready" | "error";
};

// Server-side literal filename search; the term is debounced and never cached across reloads.
export function SearchResults({
  term,
  bucketId,
  bytes,
  date,
  open,
}: {
  term: string;
  bucketId?: string;
  bytes: (value: number) => string;
  date: (value: string) => string;
  open: (hit: Hit) => void;
}) {
  const t = useTranslations();
  const key = JSON.stringify([term, bucketId ?? null]);
  const [state, setState] = useState<State>({
    key: "",
    hits: [],
    next: null,
    status: "loading",
  });
  const [more, setMore] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    const cursor = more;
    const timer = setTimeout(
      async () => {
        const params = new URLSearchParams({ q: term });
        if (bucketId) params.set("bucketId", bucketId);
        if (cursor) params.set("cursor", cursor);
        try {
          const response = await fetch("/api/v1/search?" + params, {
            signal: abort.signal,
            cache: "no-store",
          });
          if (!response.ok) throw Error();
          const body = (await response.json()) as {
            data: Hit[];
            meta: { nextCursor: string | null };
          };
          setState((prev) => ({
            key,
            hits:
              cursor && prev.key === key
                ? [...prev.hits, ...body.data]
                : body.data,
            next: body.meta.nextCursor,
            status: "ready",
          }));
        } catch {
          if (!abort.signal.aborted)
            setState((prev) => ({ ...prev, key, status: "error" }));
        }
      },
      cursor ? 0 : 300,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [term, bucketId, key, more, attempt]);
  const current = state.key === key;
  const hits = current ? state.hits : [];
  const loading = !current || (state.status === "loading" && !hits.length);
  if (current && state.status === "error" && !hits.length)
    return (
      <div className="blank" role="alert">
        {t("searchFailed")}
        <button className="action" onClick={() => setAttempt((n) => n + 1)}>
          {t("retryUpload")}
        </button>
      </div>
    );
  if (loading)
    return (
      <div className="blank" role="status" aria-busy>
        <Search />
        {t("searching")}
      </div>
    );
  if (!hits.length)
    return (
      <div className="blank" role="status">
        <Search />
        {t("noFileMatch", { term })}
      </div>
    );
  return (
    <section className="browser results" aria-label={t("results")}>
      <ul>
        {hits.map((hit) => (
          <li className="fileline" key={hit.id}>
            <Link
              className="identity"
              title={hit.name}
              href={
                "/buckets/" +
                hit.bucketId +
                (hit.folderId ? "?folder=" + hit.folderId : "")
              }
              onClick={() => open(hit)}
            >
              <FileMark name={hit.name} />
              <span>
                <span>{hit.name}</span>
                <small>
                  {[
                    hit.location.bucketName,
                    ...hit.location.path.map((p) => p.name),
                  ].join(" / ")}
                </small>
              </span>
            </Link>
            <span>{bytes(hit.sizeBytes)}</span>
            <span>{date(hit.updatedAt)}</span>
          </li>
        ))}
      </ul>
      <div className="more">
        <p role="status">{t("found", { number: hits.length })}</p>
        {state.next && (
          <button
            className="action"
            disabled={state.status === "loading"}
            onClick={() => {
              setState((prev) => ({ ...prev, status: "loading" }));
              setMore(state.next);
            }}
          >
            {t("more")}
          </button>
        )}
        {state.status === "error" && (
          <span role="alert">{t("searchFailed")}</span>
        )}
      </div>
    </section>
  );
}
