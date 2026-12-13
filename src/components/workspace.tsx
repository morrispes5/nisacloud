"use client";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, Link } from "@/i18n/routing";
import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import {
  LayoutDashboard,
  Database,
  Menu,
  X,
  FolderPlus,
  Search,
  Grid2X2,
  List,
  ArrowUpDown,
  ChevronRight,
  Ellipsis,
  HardDrive,
  Plus,
  RefreshCw,
  ScrollText,
} from "lucide-react";
import { UploadDialog } from "./upload-dialog";
import { SearchResults } from "./search-results";
import { FileActions } from "./file-actions";
import { Preferences } from "./preferences";
import { Brand, FileMark } from "./brand";
import { EntryDialog, type Edit } from "./entry-dialog";
import { useSearchParams } from "next/navigation";
import { AuthForm } from "./login";
import type { WorkspaceData } from "@/server/workspace";
import type { Stats } from "@/server/stats";
import { StatsPanel } from "./stats-panel";

type Entry = NonNullable<WorkspaceData["items"]>[number];
function bytes(value: number) {
  if (value >= 2 ** 30 && value % 2 ** 30 === 0)
    return value / 2 ** 30 + " GiB";
  if (value < 1024) return value + " B";
  if (value < 1048576) return Math.ceil(value / 1024) + " KiB";
  return (value / 1048576).toFixed(1) + " MiB";
}
const columns = [
  { accessorKey: "name" },
  { accessorKey: "size" },
  { accessorKey: "date" },
];
export function Workspace({
  user,
  buckets,
  items,
  id,
  overview = false,
  stats = null,
  panel,
}: WorkspaceData & {
  overview?: boolean;
  stats?: Stats | null;
  panel?: ReactNode;
}) {
  const t = useTranslations(),
    locale = useLocale(),
    router = useRouter();
  const menu = useRef<HTMLDialogElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const [query, search] = useState(""),
    [grid, setGrid] = useState(false),
    [sorting, sort] = useState<SortingState>([{ id: "name", desc: false }]);
  const [modal, setModal] = useState<{
    title: string;
    entry?: Entry;
    opened: number;
  }>({ title: "", opened: 0 });
  function show(title: string, entry?: Entry) {
    setModal((m) => ({ title, entry, opened: m.opened + 1 }));
    dialog.current?.showModal();
  }
  const [edit, setEdit] = useState<Edit | null>(null);
  const [saved, setSaved] = useState(false);
  const folderId = useSearchParams().get("folder");
  const path = useMemo(() => {
    const chain: Entry[] = [];
    let node = items?.find((f) => f.id === folderId && f.size === null);
    while (node && chain.length < 10) {
      chain.unshift(node);
      const parent = node.parent;
      node = items?.find((f) => f.id === parent && f.size === null);
    }
    return chain;
  }, [items, folderId]);
  function setPath(next: Entry[]) {
    const folder = next.at(-1);
    window.history.pushState(
      null,
      "",
      window.location.pathname +
        (folder ? "?folder=" + encodeURIComponent(folder.id) : ""),
    );
    setSaved(false);
  }
  const active = buckets?.find((b) => b.id === id);
  const admin = user.role === "admin",
    current = path.at(-1);
  const term = query.trim();
  // Typing searches stored filenames on the server; folder views stay unfiltered.
  const searching = !overview && !!term;
  const match = (name: string) =>
    name.toLowerCase().includes(term.toLowerCase());
  const rows = useMemo(
    () => items?.filter((item) => item.parent === (current?.id ?? null)) ?? [],
    [items, current],
  );
  // The v8 table instance is consumed directly and never shared with memoized children.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    columns,
    data: rows,
    autoResetPageIndex: false,
    state: { sorting },
    onSortingChange: sort,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableSortingRemoval: false,
  });
  const visible = [...table.getRowModel().rows].sort(
    (a, b) =>
      Number(a.original.size !== null) - Number(b.original.size !== null),
  );
  const list = buckets?.filter((b) => match(b.name)) ?? [];
  const total = (bucket?: string) =>
    items?.reduce(
      (sum, f) => sum + (!bucket || bucket === f.bucket ? (f.size ?? 0) : 0),
      0,
    );
  const used = total(),
    limit = 2 ** 30;
  // Overview figures come from the stats API when it answered, else from the bounded read.
  const shown = stats
    ? {
        buckets: stats.totals.buckets,
        files: stats.totals.files,
        used: stats.quota.usedBytes,
        limit: stats.quota.limitBytes,
        free: Math.max(
          0,
          stats.quota.limitBytes -
            stats.quota.usedBytes -
            stats.quota.reservedBytes -
            stats.quota.cleanupBytes,
        ),
      }
    : {
        buckets: buckets?.length,
        files: items?.filter((f) => f.size !== null).length,
        used,
        limit,
        free: used === undefined ? undefined : Math.max(0, limit - used),
      };
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value));
  const rail = (
    <>
      <Brand />
      <p>{t("workspace")}</p>
      <nav onClick={() => menu.current?.close()}>
        <Link aria-current={overview ? "page" : undefined} href="/overview">
          <LayoutDashboard />
          {t("overview")}
        </Link>
        <Link
          aria-current={!overview && !id && !panel ? "page" : undefined}
          href="/buckets"
        >
          <Database />
          {t("buckets")}
        </Link>
        {user.role === "admin" && (
          <Link aria-current={panel ? "page" : undefined} href="/audit">
            <ScrollText />
            {t("audit")}
          </Link>
        )}
        {!!buckets?.length && <small>{t("buckets")}</small>}
        {buckets?.map((b) => (
          <Link
            key={b.id}
            aria-current={id === b.id ? "page" : undefined}
            href={"/buckets/" + b.id}
          >
            <Database />
            {b.name.replace(/^bucket-/, "")}
          </Link>
        ))}
      </nav>
      <div className="account">
        <strong>{user.displayName}</strong>
        <p>{t(user.role)}</p>
        <AuthForm logout />
      </div>
    </>
  );
  function jump(index: number) {
    setPath(path.slice(0, index));
    search("");
  }
  const title =
    current?.name ?? active?.name ?? t(overview ? "overview" : "buckets");
  return (
    <div className="workspace">
      <aside className="rail">{rail}</aside>
      <dialog aria-label={t("menu")} ref={menu} className="drawer">
        <button aria-label={t("close")} onClick={() => menu.current?.close()}>
          <X />
        </button>
        <div className="rail">{rail}</div>
      </dialog>
      <div className="desk">
        <div className="top">
          <button
            className="hamburger"
            aria-label={t("menu")}
            onClick={() => menu.current?.showModal()}
          >
            <Menu />
          </button>
          <div className="crumbs">
            <Link href="/overview">{t("workspace")}</Link>
            {!overview && !panel && (
              <>
                <ChevronRight />
                <Link href="/buckets">{t("buckets")}</Link>
              </>
            )}
          </div>
          <Preferences />
        </div>
        <main className="content">
          {panel ?? (
            <>
              {saved && <p role="status">{t("done")}</p>}
              {edit && (
                <EntryDialog
                  edit={edit}
                  finish={(success) => {
                    setEdit(null);
                    setSaved(success);
                    if (success) {
                      search("");
                      if (edit.kind === "removeBucket")
                        router.replace("/buckets");
                      else router.refresh();
                    }
                  }}
                />
              )}
              {!admin && <div className="readonly">{t("readOnly")}</div>}
              {active && (
                <div className="trail">
                  <Link href="/buckets">{t("buckets")}</Link>
                  <ChevronRight />
                  <button onClick={() => jump(0)}>{active.name}</button>
                  {path.map((p, i) => (
                    <span key={p.id}>
                      <ChevronRight />
                      <button onClick={() => jump(i + 1)}>{p.name}</button>
                    </span>
                  ))}
                </div>
              )}
              <div className="lineup">
                <div>
                  <h1>{title}</h1>
                  <p>
                    {overview
                      ? t("welcome", { name: user.displayName })
                      : active
                        ? (current ? active.name : t("used")) +
                          " · " +
                          (used === undefined ? t("unknown") : bytes(used))
                        : t("browse")}
                  </p>
                </div>
                <div className="tools">
                  {overview ? (
                    <button className="action" onClick={() => router.refresh()}>
                      <RefreshCw />
                      {t("refresh")}
                    </button>
                  ) : (
                    admin &&
                    (active ? (
                      <>
                        {!active.required && !current && (
                          <button
                            className="action destructive"
                            onClick={() =>
                              setEdit({
                                kind: "removeBucket",
                                id: active.id,
                                name: active.name,
                              })
                            }
                          >
                            {t("removeBucket")}
                          </button>
                        )}
                        <button
                          className="action"
                          onClick={() =>
                            setEdit({
                              kind: "folder",
                              id: active.id,
                              parentId: current?.id,
                            })
                          }
                        >
                          <FolderPlus />
                          {t("folder")}
                        </button>
                        <UploadDialog
                          bucketId={active.id}
                          folderId={current?.id}
                          destination={current?.name ?? active.name}
                        />
                      </>
                    ) : (
                      <button
                        className="action solid"
                        onClick={() => setEdit({ kind: "create" })}
                      >
                        <Plus />
                        {t("create")}
                      </button>
                    ))
                  )}
                </div>
              </div>
              {overview ? (
                <>
                  <div className="metrics">
                    {[
                      shown.buckets,
                      shown.files,
                      shown.used === undefined ? undefined : bytes(shown.used),
                      shown.free === undefined ? undefined : bytes(shown.free),
                    ].map((v, i) => (
                      <div key={i}>
                        <p>{t(["buckets", "files", "used", "remaining"][i])}</p>
                        <strong>{v ?? "—"}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="quota">
                    <HardDrive />
                    {t("used")} ·{" "}
                    {shown.used === undefined
                      ? t("unknown")
                      : bytes(shown.used) + " / " + bytes(shown.limit)}
                    {shown.used !== undefined && (
                      <progress
                        aria-label={t("used")}
                        value={shown.used}
                        max={shown.limit}
                      />
                    )}
                  </div>
                  {stats && <StatsPanel stats={stats} />}
                  <h2>{t("buckets")}</h2>
                </>
              ) : (
                <div className="toolbar">
                  <div className="field">
                    <Search />
                    <input
                      type="search"
                      aria-label={t(active ? "find" : "filter")}
                      placeholder={t(active ? "find" : "filter")}
                      value={query}
                      maxLength={128}
                      onChange={(e) => search(e.target.value)}
                    />
                  </div>
                  {active && (
                    <div className="tools">
                      {[List, Grid2X2].map((Icon, i) => (
                        <button
                          key={i}
                          aria-label={t(i ? "grid" : "list")}
                          aria-pressed={grid === !!i}
                          onClick={() => setGrid(!!i)}
                        >
                          <Icon />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {!buckets || (!!buckets.length && !items) ? (
                <div className="blank" role="alert">
                  {t("failed")}
                  <button className="action" onClick={() => router.refresh()}>
                    {t("refresh")}
                  </button>
                </div>
              ) : searching ? (
                <>
                  {!active && !!list.length && (
                    <div className="collections">
                      {list.map((b) => (
                        <Link key={b.id} href={"/buckets/" + b.id}>
                          <Database />
                          <strong>{b.name}</strong>
                          <p>
                            {b.required ? t("mandatory") : t("temporary")} ·{" "}
                            {bytes(total(b.id)!)}
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}
                  {!active && <h2>{t("files")}</h2>}
                  <SearchResults
                    key={term + "|" + (active?.id ?? "")}
                    term={term}
                    bucketId={active?.id}
                    bytes={bytes}
                    date={date}
                    open={() => search("")}
                  />
                  <button className="action clear" onClick={() => search("")}>
                    {t("clear")}
                  </button>
                </>
              ) : !(active ? visible.length : list.length) ? (
                <div role="status" className="blank">
                  <Database />
                  {t(active ? "empty" : "noBuckets")}
                </div>
              ) : !active ? (
                <div className="collections">
                  {list.map((b) => (
                    <Link key={b.id} href={"/buckets/" + b.id}>
                      <Database />
                      <strong>{b.name}</strong>
                      <p>
                        {b.required ? t("mandatory") : t("temporary")} ·{" "}
                        {bytes(total(b.id)!)}
                      </p>
                      {overview && (
                        <progress
                          aria-label={b.name}
                          value={total(b.id)}
                          max={used || 1}
                        />
                      )}
                    </Link>
                  ))}
                </div>
              ) : (
                <section className="browser" aria-label={title}>
                  <div className="fileline sorters">
                    {table.getAllColumns().map((c) => (
                      <button
                        key={c.id}
                        aria-label={t(c.id)}
                        aria-pressed={!!c.getIsSorted()}
                        onClick={c.getToggleSortingHandler()}
                      >
                        {t(c.id)}
                        {c.getIsSorted() ? (
                          c.getIsSorted() === "asc" ? (
                            " ↑"
                          ) : (
                            " ↓"
                          )
                        ) : (
                          <ArrowUpDown />
                        )}
                      </button>
                    ))}
                  </div>
                  <ul className={grid ? "tiles" : ""}>
                    {visible.map(({ original: f }) => (
                      <li className="fileline" key={f.id}>
                        <button
                          className="identity"
                          title={f.name}
                          onClick={() => {
                            if (f.size === null) {
                              setPath([...path, f]);
                              search("");
                            } else show(f.name, f);
                          }}
                        >
                          <FileMark name={f.name} folder={f.size === null} />
                          <span>{f.name}</span>
                        </button>
                        <span>{f.size === null ? "—" : bytes(f.size)}</span>
                        <span>{date(f.date)}</span>
                        <button
                          aria-label={t("details") + " " + f.name}
                          onClick={() => show(f.name, f)}
                        >
                          <Ellipsis />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p role="status">{t("count", { number: visible.length })}</p>
                </section>
              )}
            </>
          )}
        </main>
      </div>
      <dialog
        ref={dialog}
        className="info"
        aria-labelledby="modalTitle"
        // Drop any temporary link from the page once the dialog closes.
        onClose={() => setModal((m) => ({ ...m, entry: undefined }))}
      >
        <h2 id="modalTitle">{modal.title}</h2>
        <p>
          {modal.entry
            ? date(modal.entry.date) +
              (modal.entry.size === null ? "" : " · " + bytes(modal.entry.size))
            : t("future")}
        </p>
        {modal.entry && modal.entry.size !== null && (
          <FileActions
            key={modal.opened}
            id={modal.entry.id}
            name={modal.entry.name}
            admin={admin}
            onDeleted={() => {
              dialog.current?.close();
              router.refresh();
            }}
          />
        )}
        {admin && modal.entry?.size === null && (
          <button
            className="action destructive"
            onClick={() => {
              dialog.current?.close();
              setEdit({
                kind: "removeFolder",
                id: modal.entry!.id,
                name: modal.entry!.name,
              });
            }}
          >
            {t("removeFolder")}
          </button>
        )}
        <button className="action" onClick={() => dialog.current?.close()}>
          {t("close")}
        </button>
      </dialog>
    </div>
  );
}
