import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Archive, ArrowLeft, AudioLines, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CloudDownload, FilePlus2, FileText, Film, Folder, FolderPlus, GraduationCap, HardDrive,
  ImageIcon, Layers, Library, Link2, ListTree, PanelLeft, PanelLeftClose, PanelRight, PanelRightClose, Pencil, Plus, Search, Shapes, SlidersHorizontal, SquarePen, Star, StickyNote, Tag, Trash2, Unplug, X,
} from "lucide-react";
import { toast } from "sonner";
import CanvasBoard, { type BoardData } from "@/components/detail/canvas-board";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { draftFrom } from "@/lib/study/deck";
import { fold } from "@/lib/study/types";
import { attempt, call, drop, reportAdded, titleOf, useLibrary, type Added, type Anchor, type Item, type Open, type State } from "./bridge";
import { useDark } from "./dark";
import { DeckPage, Decks } from "./decks";
import Info, { Notes } from "./info";
import Move from "./move";
import type { Snippet } from "./reader";
import Viewer from "./viewer";

type Place = { type: "all" | "decks" | "move" | "favorite" | "missing" | "archived" | "trashed" | "folder" | "tag" | "collection"; key?: string };
type FolderNode = { path: string; name: string; children: FolderNode[] };
const MOVE = "application/x-study-item";
const NAV_WIDTH_KEY = "study-lib-nav-width";
const NAV_MIN = 200;
const NAV_DEFAULT = 248;
const NAV_MAX = 480;
const clampNav = (w: number) => Math.max(NAV_MIN, Math.min(NAV_MAX, Math.round(w)));
const readNavWidth = (): number | undefined => {
  try {
    const raw = Number(localStorage.getItem(NAV_WIDTH_KEY));
    return Number.isFinite(raw) && raw >= NAV_MIN ? clampNav(raw) : undefined;
  } catch {
    return undefined;
  }
};
const icons = { link: Link2, note: StickyNote, canvas: Shapes, pdf: FileText, markdown: FileText, text: FileText, image: ImageIcon, video: Film, audio: AudioLines, other: FileText };
const iconOf = (i: Item) => icons[i.kind === "file" ? (i.view ?? "other") : i.kind];

function useMedia(query: string, fallback = true) {
  return useSyncExternalStore(
    (onStoreChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onStoreChange);
      return () => media.removeEventListener("change", onStoreChange);
    },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}

function buildFolderTree(folders: string[]): FolderNode[] {
  const byPath = new Map<string, FolderNode>();
  const roots: FolderNode[] = [];
  for (const full of folders) {
    const name = full.split("/").at(-1) ?? full;
    const node: FolderNode = { path: full, name, children: [] };
    byPath.set(full, node);
    const parentPath = full.includes("/") ? full.slice(0, full.lastIndexOf("/")) : "";
    const parent = parentPath ? byPath.get(parentPath) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

function ancestorsOf(folder: string): string[] {
  if (!folder) return [];
  const parts = folder.split("/");
  const list: string[] = [];
  for (let i = 1; i < parts.length; i++) list.push(parts.slice(0, i).join("/"));
  return list;
}

type Question = { title: string; label: string; value?: string; type?: string; action: string; run: (value: string) => Promise<unknown> };
function Ask({ question, close }: { question: Question; close: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{question.title}</DialogTitle>
        <form className="grid gap-3" onSubmit={async (e) => {
          e.preventDefault();
          const value = String(new FormData(e.currentTarget).get("value"));
          setBusy(true);
          const done = await attempt(async () => (await question.run(value), true));
          setBusy(false);
          if (done) close();
        }}>
          <label>{question.label}<Input name="value" type={question.type} required maxLength={2000} autoFocus defaultValue={question.value} /></label>
          <Button disabled={busy}>{question.action}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Welcome({ state }: { state: Exclude<State, Open> }) {
  const go = (name: string) => attempt(() => call(name));
  const { status } = state;
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg content-center gap-4 p-6">
      <HardDrive className="size-10 text-primary" />
      <h1 className="text-page">{status === "none" ? "Kho tài liệu máy" : "Chưa mở được thư viện"}</h1>
      {status === "none" ? (
        <p>Chọn thư mục đang chứa tài liệu học, hoặc tạo một thư mục mới. Tệp ở nguyên chỗ cũ. Ghi chú, nhãn và bộ sưu tập nằm trong thư mục con <code>.study-hub</code> nên đi cùng thư viện khi bạn sao chép.</p>
      ) : (
        <>
          <p role="alert">{state.message}</p>
          <p className="break-all text-muted-foreground">{state.folder}</p>
          {status === "damaged" && <p>Tạo lại chỉ mục giữ mọi tệp, nhưng ghi chú, nhãn và bộ sưu tập sẽ bắt đầu lại. Hai bản hỏng được giữ trong <code>.study-hub</code> để sửa tay.</p>}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {status !== "none" && <Button size="lg" onClick={() => go("retry")}>Thử lại</Button>}
        <Button size="lg" variant={status === "none" ? "default" : "outline"} onClick={() => go("choose")}>Chọn thư mục</Button>
        {status === "damaged" && <Button size="lg" variant="destructive" onClick={() => go("rebuild")}>Tạo lại chỉ mục</Button>}
      </div>
    </main>
  );
}

export default function App() {
  const { state } = useLibrary();
  if (!state) return <p className="p-10 text-center text-muted-foreground">Đang mở thư viện…</p>;
  if (state.status !== "open") return <Welcome state={state} />;
  return <Shelf key={state.root} state={state} />;
}

function Shelf({ state }: { state: Open }) {
  const [place, setPlace] = useState<Place>({ type: "all" });
  const [openId, setOpenId] = useState("");
  const [targetHash, setTargetHash] = useState<string>();
  const [hashNonce, setHashNonce] = useState(0);
  const [history, setHistory] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [question, ask] = useState<Question>();
  const [over, setOver] = useState<string>();
  const wideNav = useMedia("(min-width: 960px)", true);
  const [navDocked, setNavDocked] = useState(true);
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [navWidth, setNavWidth] = useState<number | undefined>(readNavWidth);
  const [resizingNav, setResizingNav] = useState(false);
  const navBoxRef = useRef<HTMLDivElement>(null);
  const navDrag = useRef<{ startX: number; startW: number }>(undefined);
  // Undefined uses content-first defaults: collapsed for Markdown/Text reading, docked for PDF/Canvas.
  const [infoOverride, setInfoOverride] = useState<boolean>();
  const [tocOpen, setTocOpen] = useState(true);

  const persistNavWidth = useCallback((w: number | undefined) => {
    if (w === undefined) {
      setNavWidth(undefined);
      try { localStorage.removeItem(NAV_WIDTH_KEY); } catch { /* noop */ }
      return;
    }
    const next = clampNav(w);
    setNavWidth(next);
    try {
      localStorage.setItem(NAV_WIDTH_KEY, String(next));
    } catch {
      // Storage unavailable.
    }
  }, []);

  const currentNavWidth = () => Math.round(navBoxRef.current?.getBoundingClientRect().width ?? navWidth ?? NAV_DEFAULT);

  const startResizeNav = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const initial = Math.round(navBoxRef.current?.getBoundingClientRect().width ?? navWidth ?? NAV_DEFAULT);
    navDrag.current = { startX: e.clientX, startW: initial };
    setResizingNav(true);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const maxDynamic = () => Math.min(NAV_MAX, Math.max(NAV_MIN, Math.floor(window.innerWidth * 0.42)));
    let latest = initial;
    const onMove = (ev: PointerEvent) => {
      if (!navDrag.current) return;
      latest = Math.max(NAV_MIN, Math.min(maxDynamic(), Math.round(navDrag.current.startW + (ev.clientX - navDrag.current.startX))));
      setNavWidth(latest);
    };
    const onUp = () => {
      navDrag.current = undefined;
      setResizingNav(false);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      persistNavWidth(latest);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }, [navWidth, persistNavWidth]);

  const item = state.items.find((i) => i.id === openId);
  const folder = place.type === "folder" ? place.key! : "";

  const go = useCallback((next: Place) => {
    setPlace(next);
    setOpenId("");
    setTargetHash(undefined);
    setHistory([]);
    setNavDrawerOpen(false);
  }, []);

  const openFromList = useCallback((id: string) => {
    setOpenId(id);
    setTargetHash(undefined);
    setHistory([]);
  }, []);

  const openFromLink = useCallback((id: string, hash?: string) => {
    setOpenId((prev) => {
      if (prev && prev !== id) setHistory((stack) => [...stack.slice(-29), prev]);
      return id;
    });
    setTargetHash(hash);
    setHashNonce((n) => n + 1);
  }, []);

  const goBackHistory = useCallback(() => {
    setHistory((stack) => {
      if (!stack.length) return stack;
      const prev = stack[stack.length - 1];
      setOpenId(prev);
      setTargetHash(undefined);
      return stack.slice(0, -1);
    });
  }, []);

  const closeItem = useCallback(() => {
    setOpenId("");
    setTargetHash(undefined);
    setHistory([]);
  }, []);

  const showNavDrawer = !wideNav && navDrawerOpen;
  useEffect(() => {
    if (!showNavDrawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavDrawerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showNavDrawer]);

  const navVisible = wideNav ? navDocked : showNavDrawer;
  const toggleNav = useCallback(() => {
    if (wideNav) setNavDocked((v) => !v);
    else setNavDrawerOpen((v) => !v);
  }, [wideNav]);

  // Ctrl+B toggles the library sidebar for distraction-free reading.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleNav();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleNav]);

  const folderTree = useMemo(() => buildFolderTree(state.folders), [state.folders]);
  const activeAncestors = useMemo(() => new Set(ancestorsOf(folder)), [folder]);
  const filteredFolders = useMemo(() => {
    const needle = fold(folderFilter).trim();
    if (!needle) return undefined;
    return state.folders.filter((f) => fold(f).includes(needle)).slice(0, 60);
  }, [state.folders, folderFilter]);

  const toggleExpand = useCallback((path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const list = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const set = place.type === "collection" ? state.collections.find((c) => c.id === place.key)?.items : undefined;
    const within = (i: Item) => {
      if (place.type === "trashed") return !!i.trashed;
      if (i.trashed) return false;
      if (place.type === "archived") return !!i.archived;
      if (place.type === "missing") return !!i.missing;
      if (set) return set.includes(i.id);
      if (i.archived) return false;
      if (place.type === "favorite") return !!i.favorite;
      if (place.type === "tag") return !!i.tags?.includes(place.key!);
      // Searching in a folder looks below it too.
      if (place.type === "folder") return words.length ? `${i.folder}/`.startsWith(place.key + "/") : i.folder === place.key;
      return true;
    };
    const found = state.items.filter((i) => {
      if (!within(i)) return false;
      const text = words.length ? fold([titleOf(i), i.path, i.url, i.description, ...(i.tags ?? []), ...(i.notes ?? []).map((n) => n.text)].join(" ")) : "";
      return words.every((w) => text.includes(w));
    });
    return set
      ? found.sort((a, b) => set.indexOf(a.id) - set.indexOf(b.id))
      : found.sort((a, b) => titleOf(a).localeCompare(titleOf(b), "vi", { numeric: true }));
  }, [state, place, query]);
  const [limit, setLimit] = useState(200);

  // Files from Explorer are copied in. An item of the library is moved.
  const target = (to: string) => ({
    onDragOver: (e: React.DragEvent) => {
      const { types } = e.dataTransfer;
      if (!types.includes("Files") && !types.includes(MOVE)) return;
      e.preventDefault();
      e.stopPropagation();
      setOver(to);
    },
    onDragLeave: () => setOver(undefined),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setOver(undefined);
      const id = e.dataTransfer.getData(MOVE);
      if (id) void attempt(() => call("move", id, to));
      else if (e.dataTransfer.files.length) void attempt(async () => reportAdded(await drop(e.dataTransfer.files, to)));
    },
  });
  const count = (key: "missing" | "archived" | "trashed" | "favorite") => state.items.filter((i) => i[key]).length;
  const link = (to: Place, Icon: typeof Folder, name: string, extra: object = {}, depth = 0) => (
    <button key={to.type + (to.key ?? "")} type="button" aria-current={place.type === to.type && place.key === to.key ? "page" : undefined}
      onClick={() => go(to)} style={{ paddingLeft: 10 + depth * 12 }} {...extra}
      className={"flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left text-[13.5px] text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent/70 hover:text-sidebar-foreground aria-[current]:bg-sidebar-accent aria-[current]:font-medium aria-[current]:text-sidebar-foreground "
        + (over !== undefined && over === to.key ? "outline-2 outline-primary" : "")}>
      <Icon className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{name}</span>
    </button>
  );

  const renderFolderNodes = (nodes: FolderNode[], depth = 0): React.ReactNode =>
    nodes.map((node) => {
      const hasKids = node.children.length > 0;
      const open = expanded.has(node.path) || activeAncestors.has(node.path);
      const active = place.type === "folder" && place.key === node.path;
      return (
        <div key={node.path}>
          <div
            style={{ paddingLeft: 2 + depth * 14 }}
            {...target(node.path)}
            className={"group flex items-center rounded-md pr-1.5 transition-colors hover:bg-sidebar-accent/70 "
              + (active ? "bg-sidebar-accent font-medium text-sidebar-foreground " : "text-sidebar-foreground/85 ")
              + (over === node.path ? "outline-2 outline-primary" : "")}
          >
            {hasKids ? (
              <button
                type="button"
                aria-label={open ? `Thu gọn ${node.name}` : `Mở rộng ${node.name}`}
                aria-expanded={open}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpand(node.path);
                }}
                className="grid size-5 shrink-0 place-items-center rounded text-muted-foreground/80 hover:text-foreground"
              >
                {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
              </button>
            ) : (
              <span className="w-5 shrink-0" aria-hidden />
            )}
            <button
              type="button"
              aria-current={active ? "page" : undefined}
              title={node.path}
              onClick={() => {
                if (hasKids && !open) toggleExpand(node.path);
                go({ type: "folder", key: node.path });
              }}
              className="flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left text-[13px] leading-snug"
            >
              <Folder className={"size-3.5 shrink-0 " + (active ? "text-primary" : "text-muted-foreground/80")} />
              <span className="truncate">{node.name}</span>
            </button>
          </div>
          {hasKids && open && (
            <div className="ml-[11px] border-l border-sidebar-border/60 pl-0.5">
              {renderFolderNodes(node.children, 0)}
            </div>
          )}
        </div>
      );
    });

  const heading = {
    all: "Tất cả", decks: "Bộ bài", move: "Chuyển từ máy chủ", favorite: "Yêu thích", missing: "Thiếu tệp", archived: "Đã cất", trashed: "Thùng rác cũ",
    folder: folder.split("/").at(-1), tag: "#" + place.key, collection: state.collections.find((c) => c.id === place.key)?.name,
  }[place.type];
  const { items } = state;
  const compose = useCallback((picked: Snippet) => attempt(async () => {
    const from = items.find((i) => i.id === picked.sourceDocId);
    const title = picked.headingContext ?? (from ? titleOf(from).replace(/\.[^.]+$/, "") : "");
    const key = await call<string>("deck.create", draftFrom(picked.snippet, title), picked);
    setPlace({ type: "decks", key });
    setOpenId("");
    setHistory([]);
  }), [items]);

  const activeTags = useMemo(
    () => Object.keys(state.tags).filter((t) => state.items.some((i) => i.tags?.includes(t))).sort((a, b) => a.localeCompare(b, "vi")),
    [state.tags, state.items],
  );

  const sidebarContent = (
    <>
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-sidebar-border/60 px-3">
        <Library className="size-4 shrink-0 text-primary" />
        <strong className="mr-auto truncate font-display text-[14px] tracking-tight" title={state.root}>{state.name}</strong>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={wideNav ? "Ẩn thanh thư viện" : "Đóng thanh thư viện"}
          title={wideNav ? "Ẩn thanh thư viện (Ctrl+B)" : "Đóng thanh thư viện"}
          onClick={() => (wideNav ? setNavDocked(false) : setNavDrawerOpen(false))}
        >
          {wideNav ? <PanelLeftClose /> : <X />}
        </Button>
      </div>
      <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 py-2">
        {link({ type: "all" }, Library, "Tất cả", target(""))}
        {link({ type: "decks" }, Layers, `Bộ bài${state.decks?.decks.length ? ` (${state.decks.decks.length})` : ""}`)}
        {count("favorite") > 0 && link({ type: "favorite" }, Star, "Yêu thích")}
        {count("missing") > 0 && link({ type: "missing" }, CircleAlert, `Thiếu tệp (${count("missing")})`)}
        {count("archived") > 0 && link({ type: "archived" }, Archive, "Đã cất")}
        {count("trashed") > 0 && link({ type: "trashed" }, Trash2, "Thùng rác cũ")}
        <Section title={`Thư mục${state.folders.length ? ` · ${state.folders.length}` : ""}`} label="Tạo thư mục" add={() => ask({
          title: folder ? "Thư mục mới trong " + folder : "Thư mục mới", label: "Tên thư mục", action: "Tạo thư mục",
          run: async (name) => go({ type: "folder", key: await call<string>("createFolder", folder, name) }),
        })} />
        {state.folders.length > 10 && (
          <div className="relative mb-1.5 px-0.5">
            <Search className="pointer-events-none absolute left-2.5 top-1.5 size-3.5 text-muted-foreground/75" aria-hidden />
            <Input
              type="search"
              aria-label="Lọc thư mục"
              placeholder="Lọc thư mục…"
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              className="h-7 rounded-md border-sidebar-border/80 bg-background/50 pl-7 text-meta shadow-none placeholder:text-muted-foreground/70 focus-visible:bg-card"
            />
          </div>
        )}
        {filteredFolders ? (
          filteredFolders.length > 0 ? (
            filteredFolders.map((f) => (
              <button
                key={f}
                type="button"
                aria-current={place.type === "folder" && place.key === f ? "page" : undefined}
                title={f}
                onClick={() => go({ type: "folder", key: f })}
                {...target(f)}
                className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[13px] text-sidebar-foreground/85 hover:bg-sidebar-accent/70 aria-[current]:bg-sidebar-accent aria-[current]:font-medium aria-[current]:text-sidebar-foreground"
              >
                <Folder className="size-3.5 shrink-0 text-muted-foreground/80" />
                <span className="truncate">{f}</span>
              </button>
            ))
          ) : (
            <p className="px-2 py-1 text-meta text-muted-foreground">Không thấy thư mục.</p>
          )
        ) : (
          renderFolderNodes(folderTree)
        )}
        <Section title="Bộ sưu tập" label="Tạo bộ sưu tập" add={() => ask({
          title: "Bộ sưu tập mới", label: "Tên bộ sưu tập", action: "Tạo bộ sưu tập",
          run: async (name) => go({ type: "collection", key: await call<string>("addCollection", name) }),
        })} />
        {state.collections.map((c) => link({ type: "collection", key: c.id }, Layers, c.name))}
        {activeTags.length > 0 && <Section title="Nhãn" />}
        {activeTags.map((t) => link({ type: "tag", key: t }, Tag, t))}
      </div>
      <div role="group" aria-label="Chuyển cửa sổ" className="grid shrink-0 gap-0.5 border-t border-sidebar-border/60 px-2 py-2">
        <Button variant="ghost" size="sm" className="h-7 justify-start text-[12.5px]" title="Mở cửa sổ học tập (Ctrl+1)" onClick={() => attempt(async () => {
          const problem = await call<string>("openStudy");
          if (problem) toast.error(problem);
        })}><GraduationCap className="size-3.5 text-primary" /> Học tập</Button>
        <Button variant="ghost" size="sm" className="h-7 justify-start text-[12.5px]" title="Mở tiện ích Windows (Ctrl+3)" onClick={() => attempt(() => call("openHelper"))}><SlidersHorizontal className="size-3.5 text-primary" /> Tiện ích Windows</Button>
      </div>
      <div className="grid shrink-0 gap-0.5 border-t border-sidebar-border/60 px-2 py-2">
        <Button variant="ghost" size="sm" className="h-7 justify-start text-[12.5px] text-muted-foreground hover:text-foreground" aria-current={place.type === "move" ? "page" : undefined} onClick={() => go({ type: "move" })}><CloudDownload className="size-3.5" /> Chuyển từ máy chủ</Button>
        <Button variant="ghost" size="sm" className="h-7 justify-start text-[12.5px] text-muted-foreground hover:text-foreground" onClick={() => attempt(() => call("choose"))}><HardDrive className="size-3.5" /> Đổi thư mục</Button>
        <Button variant="ghost" size="sm" className="h-7 justify-start text-[12.5px] text-muted-foreground hover:text-foreground" onClick={() => attempt(() => call("disconnect"))}><Unplug className="size-3.5" /> Ngắt thư mục</Button>
      </div>
    </>
  );

  const breadcrumbs = folder ? folder.split("/") : [];
  const childFolders = place.type === "folder" && !query ? state.folders.filter((f) => f.split("/").slice(0, -1).join("/") === folder) : [];

  return (
    <div className="relative flex h-dvh overflow-hidden">
      {wideNav && navDocked && (
        <div
          ref={navBoxRef}
          style={{ width: navWidth !== undefined ? `min(${navWidth}px, 42vw)` : "clamp(212px, 20vw, 280px)" }}
          className="relative flex shrink-0 flex-col border-r border-sidebar-border/75 bg-sidebar"
        >
          <nav aria-label="Kho tài liệu máy" className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {sidebarContent}
          </nav>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Kéo để chỉnh độ rộng thanh thư viện"
            aria-valuemin={NAV_MIN}
            aria-valuemax={NAV_MAX}
            aria-valuenow={navWidth ?? NAV_DEFAULT}
            tabIndex={0}
            title="Kéo để chỉnh độ rộng · Nhấp đúp để tự động co giãn"
            data-dragging={resizingNav ? "true" : undefined}
            onPointerDown={startResizeNav}
            onDoubleClick={() => persistNavWidth(undefined)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") { e.preventDefault(); persistNavWidth(currentNavWidth() + 16); }
              else if (e.key === "ArrowLeft") { e.preventDefault(); persistNavWidth(currentNavWidth() - 16); }
              else if (e.key === "Home") { e.preventDefault(); persistNavWidth(NAV_MIN); }
              else if (e.key === "End") { e.preventDefault(); persistNavWidth(NAV_MAX); }
              else if (e.key === "Enter") { e.preventDefault(); persistNavWidth(undefined); }
            }}
            className="lib-resizer"
          />
        </div>
      )}
      {showNavDrawer && (
        <>
          <div className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px]" aria-hidden onClick={() => setNavDrawerOpen(false)} />
          <nav aria-label="Kho tài liệu máy" className="fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] flex-col overflow-hidden border-r border-sidebar-border bg-sidebar shadow-xl">
            {sidebarContent}
          </nav>
        </>
      )}
      <div className="flex min-w-0 flex-1 flex-col" {...(item || place.type === "decks" || place.type === "move" ? {} : target(folder))}>
        {!state.connected && <p role="alert" className="border-b bg-destructive/10 px-4 py-2 text-destructive">Thư mục đang mất kết nối. Cắm lại ổ đĩa, thư viện tự mở tiếp và không mất thông tin nào.</p>}
        {state.recovered && <p role="status" className="border-b bg-accent px-4 py-2 text-accent-foreground">Chỉ mục bị hỏng và đã được phục hồi từ bản lưu gần nhất. Kiểm tra lại thay đổi cuối cùng của bạn.</p>}
        {item ? (
          <Page
            key={item.id}
            item={item}
            state={state}
            targetHash={targetHash}
            hashNonce={hashNonce}
            canGoBack={history.length > 0}
            goBack={goBackHistory}
            openItem={openFromLink}
            back={closeItem}
            compose={compose}
            navVisible={navVisible}
            toggleNav={toggleNav}
            infoOverride={infoOverride}
            setInfoOverride={setInfoOverride}
            tocOpen={tocOpen}
            setTocOpen={setTocOpen}
          />
        ) : place.type === "move" ? (
          <div className="flex min-h-0 flex-1 flex-col">
            {!navVisible && (
              <div className="flex h-11 items-center gap-2 border-b bg-card px-3">
                <Button size="sm" variant="ghost" aria-label="Mở thanh thư viện" onClick={toggleNav}><PanelLeft /> Thư viện</Button>
              </div>
            )}
            <Move state={state} />
          </div>
        ) : place.type === "decks" ? (
          <div className="flex min-h-0 flex-1 flex-col">
            {!navVisible && (
              <div className="flex h-11 items-center gap-2 border-b bg-card px-3">
                <Button size="sm" variant="ghost" aria-label="Mở thanh thư viện" onClick={toggleNav}><PanelLeft /> Thư viện</Button>
              </div>
            )}
            {place.key
              ? <DeckPage key={place.key} id={place.key} state={state} back={() => go({ type: "decks" })} />
              : <Decks state={state} open={(key) => go({ type: "decks", key })} />}
          </div>
        ) : (
          <main className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
            {breadcrumbs.length > 0 && (
              <div className="mb-1 flex flex-wrap items-center gap-1 text-meta text-muted-foreground">
                <button type="button" className="hover:text-foreground hover:underline" onClick={() => go({ type: "all" })}>{state.name}</button>
                {breadcrumbs.map((part, idx) => {
                  const full = breadcrumbs.slice(0, idx + 1).join("/");
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <Fragment key={full}>
                      <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />
                      {isLast ? (
                        <span className="font-medium text-foreground">{part}</span>
                      ) : (
                        <button type="button" className="hover:text-foreground hover:underline" onClick={() => go({ type: "folder", key: full })}>{part}</button>
                      )}
                    </Fragment>
                  );
                })}
              </div>
            )}
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {!navVisible && (
                <Button size="icon-sm" variant="ghost" aria-label="Mở thanh thư viện" title="Mở thanh thư viện (Ctrl+B)" onClick={toggleNav}><PanelLeft /></Button>
              )}
              <h1 className="mr-auto text-section">{heading}</h1>
              <label className="relative">
                <Search className="absolute left-2.5 top-2 size-4 text-muted-foreground" aria-hidden />
                <Input type="search" aria-label="Tìm trong thư viện" placeholder="Tìm tên, nhãn, ghi chú…" className="w-56 pl-8 sm:w-64" value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              {place.type === "folder" && (
                <Button variant="ghost" size="icon-sm" aria-label="Đổi tên thư mục" title="Đổi tên thư mục" onClick={() => ask({
                  title: "Đổi tên thư mục", label: "Tên mới", value: heading, action: "Đổi tên",
                  run: async (name) => go({ type: "folder", key: await call<string>("moveFolder", folder, folder.split("/").slice(0, -1).join("/"), name) }),
                })}><Pencil /></Button>
              )}
              {place.type === "collection" && (
                <>
                  <Button variant="ghost" size="icon-sm" aria-label="Đổi tên bộ sưu tập" title="Đổi tên bộ sưu tập" onClick={() => ask({
                    title: "Đổi tên bộ sưu tập", label: "Tên mới", value: heading, action: "Đổi tên", run: (name) => call("renameCollection", place.key, name),
                  })}><Pencil /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label="Xóa bộ sưu tập" title="Xóa bộ sưu tập, giữ các mục" onClick={() => {
                    if (confirm("Xóa bộ sưu tập này? Các mục bên trong vẫn giữ nguyên.")) void attempt(async () => { await call("removeCollection", place.key); go({ type: "all" }); });
                  }}><Trash2 /></Button>
                </>
              )}
              <Button size="sm" variant="outline" onClick={() => attempt(async () => reportAdded(await call<Added | undefined>("pickFiles", folder)))}><FilePlus2 /> Thêm tệp</Button>
              {([
                ["addLink", "Thêm liên kết", "Địa chỉ", Link2, "url"],
                ["addNote", "Ghi chú mới", "Tên ghi chú", StickyNote, "text"],
                ["addCanvas", "Canvas mới", "Tên canvas", Shapes, "text"],
              ] as const).map(([name, title, label, Icon, type]) => (
                <Button key={name} variant="outline" size="icon-sm" aria-label={title} title={title} onClick={() => ask({
                  title, label, type, action: "Tạo", run: async (value) => openFromList(await call<string>(name, value)),
                })}><Icon /></Button>
              ))}
            </div>
            {childFolders.length > 0 && (
              <div className="mb-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {childFolders.map((f) => (
                  <button key={f} type="button" onClick={() => go({ type: "folder", key: f })} {...target(f)}
                    className="flex items-center gap-2.5 rounded-lg border bg-card px-3 py-2 text-left text-ui hover:bg-accent">
                    <Folder className="size-4 shrink-0 text-primary" />
                    <span className="truncate font-medium">{f.split("/").at(-1)}</span>
                    <ChevronRight className="ml-auto size-4 shrink-0 text-muted-foreground" />
                  </button>
                ))}
              </div>
            )}
            {list.length > 0 ? (
              <ul className="overflow-hidden rounded-xl border bg-card">
                {list.slice(0, limit).map((i) => {
                  const Icon = iconOf(i);
                  const at = i.position;
                  const percent = at?.total ? Math.min(100, Math.round((100 * (at.page ?? at.seconds ?? 0)) / at.total)) : undefined;
                  const unfinished = percent !== undefined && percent > 0 && percent < 100;
                  return (
                    <li key={i.id} className={"border-b last:border-0" + (unfinished ? " resume-rail" : "")}
                      style={unfinished ? { "--rail-fill": percent + "%" } as React.CSSProperties : undefined}>
                      <button type="button" draggable={i.kind === "file" && !i.missing} onClick={() => openFromList(i.id)}
                        onDragStart={(e) => { e.dataTransfer.setData(MOVE, i.id); e.dataTransfer.effectAllowed = "move"; }}
                        className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-accent">
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{titleOf(i)}</span>
                          {(i.folder || i.missing) && <small className="block truncate text-muted-foreground">{i.missing ? "Không thấy tệp · " : ""}{i.folder}</small>}
                        </span>
                        {i.tags?.slice(0, 3).map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-utility">{t}</span>)}
                        {percent !== undefined && <span className={"tabular text-utility " + (unfinished ? "text-progress-text" : "text-muted-foreground")}>{percent}%</span>}
                        {i.favorite && <Star className="size-3.5 fill-progress text-progress" aria-label="Yêu thích" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : childFolders.length === 0 ? (
              query ? (
                <EmptyState icon={Search} title="Không có mục phù hợp" hint="Thử từ khóa khác."
                  action={<Button variant="outline" onClick={() => setQuery("")}>Xóa từ khóa</Button>} />
              ) : place.type !== "all" && place.type !== "folder" ? (
                <EmptyState icon={Library} title="Mục này đang trống" hint="Mở một tài liệu rồi đánh dấu, gắn nhãn hoặc thêm vào bộ sưu tập."
                  action={<Button variant="outline" onClick={() => go({ type: "all" })}>Xem mọi tài liệu</Button>} />
              ) : (
                <EmptyState icon={FolderPlus} title="Chưa có gì ở đây" hint="Kéo tệp từ Explorer vào, hoặc chọn tệp trên máy."
                  action={<Button variant="outline" onClick={() => attempt(async () => reportAdded(await call<Added | undefined>("pickFiles", folder)))}><FilePlus2 /> Chọn tệp</Button>} />
              )
            ) : null}
            {list.length > limit && <Button variant="ghost" className="mt-3" onClick={() => setLimit(limit + 200)}>Xem thêm</Button>}
          </main>
        )}
      </div>
      {question && <Ask question={question} close={() => ask(undefined)} />}
    </div>
  );
}

const Section = ({ title, label, add }: { title: string; label?: string; add?: () => void }) => (
  <div className="mt-3.5 mb-1 flex items-center justify-between px-2">
    <h2 className="text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">{title}</h2>
    {add && <Button size="icon-xs" variant="ghost" aria-label={label} title={label} onClick={add}><Plus className="size-3.5" /></Button>}
  </div>
);

function Page({
  item,
  state,
  targetHash,
  hashNonce,
  canGoBack,
  goBack,
  openItem,
  back,
  compose,
  navVisible,
  toggleNav,
  infoOverride,
  setInfoOverride,
  tocOpen,
  setTocOpen,
}: {
  item: Item;
  state: Open;
  targetHash?: string;
  hashNonce: number;
  canGoBack: boolean;
  goBack: () => void;
  openItem: (id: string, hash?: string) => void;
  back: () => void;
  compose: (s: Snippet) => void;
  navVisible: boolean;
  toggleNav: () => void;
  infoOverride: boolean | undefined;
  setInfoOverride: (value: boolean) => void;
  tocOpen: boolean;
  setTocOpen: (open: boolean) => void;
}) {
  const dark = useDark();
  const { id } = item;
  const isTextDoc = item.view === "markdown" || item.view === "text";
  const wideInfo = useMedia("(min-width: 1120px)", true);
  const infoDocked = infoOverride ?? !isTextDoc;
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);
  const [tocMeta, setTocMeta] = useState({ count: 0, wide: true });
  const [tocDrawerOpen, setTocDrawerOpen] = useState(false);

  const [at, setAt] = useState<Anchor | undefined>(() =>
    item.view === "pdf" ? { page: item.position?.page ?? 1 } : item.view === "video" || item.view === "audio" ? { seconds: item.position?.seconds ?? 0 } : undefined);
  const [jump, setJump] = useState<{ to?: Anchor; count: number }>({ count: 0 });
  const place = useCallback((next: Anchor) => setAt((old) => (old?.page === next.page && old?.seconds === next.seconds ? old : next)), []);
  const onTocCount = useCallback((count: number, wide: boolean) => {
    setTocMeta((prev) => (prev.count === count && prev.wide === wide ? prev : { count, wide }));
  }, []);
  const store = useCallback(async (canvas: BoardData) => {
    try {
      await call("update", id, { canvas });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }, [id]);

  const showInfoDrawer = !wideInfo && infoDrawerOpen;
  useEffect(() => {
    if (!showInfoDrawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInfoDrawerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showInfoDrawer]);

  useEffect(() => {
    if (!canGoBack) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key === "ArrowLeft") {
        e.preventDefault();
        goBack();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canGoBack, goBack]);

  const tocExpanded = tocMeta.wide ? tocOpen : tocDrawerOpen;
  const setTocVisible = useCallback(
    (next: boolean) => {
      if (tocMeta.wide) setTocOpen(next);
      else setTocDrawerOpen(next);
    },
    [tocMeta.wide, setTocOpen],
  );
  const infoExpanded = wideInfo ? infoDocked : showInfoDrawer;
  const toggleInfo = () => (wideInfo ? setInfoOverride(!infoDocked) : setInfoDrawerOpen((v) => !v));
  const metaCount = (item.notes?.length ?? 0) + (item.tags?.length ?? 0);

  const heading = (
    <header className="flex h-11 shrink-0 items-center gap-1 border-b bg-card px-2 sm:px-3">
      {!navVisible && (
        <Button size="icon-sm" variant="ghost" aria-label="Mở thanh thư viện" title="Mở thanh thư viện (Ctrl+B)" onClick={toggleNav}>
          <PanelLeft />
        </Button>
      )}
      <Button size="icon-sm" variant="ghost" aria-label="Về danh sách" title="Về danh sách" onClick={back}>
        <ArrowLeft />
      </Button>
      {canGoBack && (
        <Button size="sm" variant="ghost" aria-label="Quay lại tệp trước" title="Quay lại tệp trước (Alt+←)" onClick={goBack}>
          <ChevronLeft /> Tệp trước
        </Button>
      )}
      <div className="flex min-w-0 flex-1 items-baseline gap-2 px-1">
        <h1 className="truncate font-display text-base font-semibold">{titleOf(item)}</h1>
        {item.folder && <span className="hidden truncate text-meta text-muted-foreground sm:inline">{item.folder}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {isTextDoc && (
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={item.missing}
            aria-label="Mở bằng trình soạn thảo"
            title="Mở bằng trình soạn thảo"
            onClick={() => attempt(() => call("openFile", id))}
          >
            <SquarePen />
          </Button>
        )}
        {item.view === "markdown" && tocMeta.count > 0 && (
          <Button
            size="sm"
            variant={tocExpanded ? "secondary" : "ghost"}
            aria-label="Mục lục"
            title="Bật/tắt mục lục"
            aria-expanded={tocExpanded}
            aria-controls="lib-toc-panel"
            onClick={() => setTocVisible(!tocExpanded)}
          >
            <ListTree />
            <span className="hidden sm:inline">Mục lục</span>
            <span className="tabular text-utility text-muted-foreground">{tocMeta.count}</span>
          </Button>
        )}
        <Button
          size="icon-sm"
          variant={infoExpanded ? "secondary" : "ghost"}
          aria-label={infoExpanded ? "Ẩn thông tin" : "Hiện thông tin"}
          title={infoExpanded ? "Ẩn thông tin" : "Hiện thông tin (ghi chú, nhãn, bộ sưu tập)"}
          aria-expanded={infoExpanded}
          onClick={toggleInfo}
          className="relative"
        >
          {infoExpanded ? <PanelRightClose /> : <PanelRight />}
          {!infoExpanded && (metaCount > 0 || item.favorite) && (
            <span className="absolute top-1 right-1 size-1.5 rounded-full bg-primary" aria-hidden />
          )}
        </Button>
      </div>
    </header>
  );

  const infoPanel = (
    <>
      {wideInfo && infoDocked && (
        <Info
          item={item}
          state={state}
          at={at}
          jump={(to) => setJump(({ count }) => ({ to, count: count + 1 }))}
          removed={back}
          onClose={() => setInfoOverride(false)}
        />
      )}
      {showInfoDrawer && (
        <>
          <div className="fixed inset-0 z-30 bg-black/25 backdrop-blur-[1px]" aria-hidden onClick={() => setInfoDrawerOpen(false)} />
          <Info
            item={item}
            state={state}
            at={at}
            jump={(to) => {
              setJump(({ count }) => ({ to, count: count + 1 }));
              setInfoDrawerOpen(false);
            }}
            removed={back}
            onClose={() => setInfoDrawerOpen(false)}
            className="fixed inset-y-0 right-0 z-40 grid w-80 max-w-[88vw] content-start gap-5 overflow-y-auto border-l bg-card p-5 shadow-xl"
          />
        </>
      )}
    </>
  );

  if (item.kind === "canvas")
    return (
      <div className="relative flex min-h-0 flex-1">
        <CanvasBoard board={item.canvas!} store={store} dark={dark} heading={heading} className="min-w-0 flex-1"
          pictures={state.items.filter((i) => i.view === "image" && !i.missing).map((i) => ({ url: "study-local://item/" + i.id, title: titleOf(i) }))} />
        {infoPanel}
      </div>
    );
  return (
    <div className="relative flex min-h-0 flex-1">
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {heading}
        {item.missing && <p role="status" className="border-b bg-destructive/10 px-4 py-2 text-meta text-destructive">Tệp đã bị xóa, đổi chỗ hoặc đang mất kết nối. Phần dưới là bản đọc lần cuối, nếu có.</p>}
        {item.kind === "note" ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-5"><div className="mx-auto max-w-3xl"><Notes item={item} /></div></div>
        ) : isTextDoc ? (
          <Viewer
            item={item}
            items={state.items}
            targetHash={targetHash}
            hashNonce={hashNonce}
            tocOpen={tocExpanded}
            setTocOpen={setTocVisible}
            onTocCount={onTocCount}
            openItem={openItem}
            seek={jump.to}
            jumps={jump.count}
            place={place}
            compose={compose}
          />
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <Viewer item={item} items={state.items} openItem={openItem} seek={jump.to} jumps={jump.count} place={place} compose={compose} />
          </div>
        )}
      </main>
      {infoPanel}
    </div>
  );
}
