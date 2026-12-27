import { useCallback, useMemo, useState } from "react";
import {
  Archive, ArrowLeft, AudioLines, ChevronRight, CircleAlert, CloudDownload, FilePlus2, FileText, Film, Folder, FolderPlus, HardDrive,
  ImageIcon, Layers, Library, Link2, Pencil, Plus, Search, Shapes, Star, StickyNote, Tag, Trash2, Unplug,
} from "lucide-react";
import CanvasBoard, { type BoardData } from "@/components/detail/canvas-board";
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
const MOVE = "application/x-study-item";
const icons = { link: Link2, note: StickyNote, canvas: Shapes, pdf: FileText, markdown: FileText, text: FileText, image: ImageIcon, video: Film, audio: AudioLines, other: FileText };
const iconOf = (i: Item) => icons[i.kind === "file" ? (i.view ?? "other") : i.kind];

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
      <h1 className="text-page">{status === "none" ? "Thư viện trên máy này" : "Chưa mở được thư viện"}</h1>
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
  const [query, setQuery] = useState("");
  const [question, ask] = useState<Question>();
  const [over, setOver] = useState<string>();
  const item = state.items.find((i) => i.id === openId);
  const folder = place.type === "folder" ? place.key! : "";
  const go = (next: Place) => { setPlace(next); setOpenId(""); };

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
      onClick={() => go(to)} style={{ paddingLeft: 10 + depth * 14 }} {...extra}
      className={"flex w-full items-center gap-2 rounded-lg py-1.5 pr-2 text-left text-ui hover:bg-sidebar-accent/60 aria-[current]:bg-sidebar-accent aria-[current]:font-medium "
        + (over !== undefined && over === to.key ? "outline-2 outline-primary" : "")}>
      <Icon className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{name}</span>
    </button>
  );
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
  }), [items]);
  return (
    <div className="flex h-dvh overflow-hidden">
      <nav aria-label="Thư viện" className="flex w-60 shrink-0 flex-col gap-1 overflow-y-auto border-r border-sidebar-border bg-sidebar p-3">
        <div className="mb-2 flex items-center gap-2 px-2">
          <Library className="size-5 text-primary" /><strong className="truncate font-display" title={state.root}>{state.name}</strong>
        </div>
        {link({ type: "all" }, Library, "Tất cả", target(""))}
        {link({ type: "decks" }, Layers, `Bộ bài${state.decks?.decks.length ? ` (${state.decks.decks.length})` : ""}`)}
        {count("favorite") > 0 && link({ type: "favorite" }, Star, "Yêu thích")}
        {count("missing") > 0 && link({ type: "missing" }, CircleAlert, `Thiếu tệp (${count("missing")})`)}
        {count("archived") > 0 && link({ type: "archived" }, Archive, "Đã cất")}
        {count("trashed") > 0 && link({ type: "trashed" }, Trash2, "Thùng rác cũ")}
        <Section title="Thư mục" label="Tạo thư mục" add={() => ask({
          title: folder ? "Thư mục mới trong " + folder : "Thư mục mới", label: "Tên thư mục", action: "Tạo thư mục",
          run: async (name) => go({ type: "folder", key: await call<string>("createFolder", folder, name) }),
        })} />
        {state.folders.map((f) => link({ type: "folder", key: f }, Folder, f.split("/").at(-1)!, target(f), f.split("/").length - 1))}
        <Section title="Bộ sưu tập" label="Tạo bộ sưu tập" add={() => ask({
          title: "Bộ sưu tập mới", label: "Tên bộ sưu tập", action: "Tạo bộ sưu tập",
          run: async (name) => go({ type: "collection", key: await call<string>("addCollection", name) }),
        })} />
        {state.collections.map((c) => link({ type: "collection", key: c.id }, Layers, c.name))}
        {Object.keys(state.tags).some((t) => state.items.some((i) => i.tags?.includes(t))) && <Section title="Nhãn" />}
        {Object.keys(state.tags).filter((t) => state.items.some((i) => i.tags?.includes(t))).sort((a, b) => a.localeCompare(b, "vi"))
          .map((t) => link({ type: "tag", key: t }, Tag, t))}
        <div className="mt-auto grid gap-1 pt-4">
          <Button variant="ghost" size="sm" className="justify-start" aria-current={place.type === "move" ? "page" : undefined} onClick={() => go({ type: "move" })}><CloudDownload /> Chuyển từ máy chủ</Button>
          <Button variant="ghost" size="sm" className="justify-start" onClick={() => attempt(() => call("choose"))}><HardDrive /> Đổi thư mục</Button>
          <Button variant="ghost" size="sm" className="justify-start" onClick={() => attempt(() => call("disconnect"))}><Unplug /> Ngắt thư mục</Button>
        </div>
      </nav>
      <div className="flex min-w-0 flex-1 flex-col" {...(item || place.type === "decks" || place.type === "move" ? {} : target(folder))}>
        {!state.connected && <p role="alert" className="border-b bg-destructive/10 px-5 py-2 text-destructive">Thư mục đang mất kết nối. Cắm lại ổ đĩa, thư viện tự mở tiếp và không mất thông tin nào.</p>}
        {state.recovered && <p role="status" className="border-b bg-accent px-5 py-2 text-accent-foreground">Chỉ mục bị hỏng và đã được phục hồi từ bản lưu gần nhất. Kiểm tra lại thay đổi cuối cùng của bạn.</p>}
        {item ? <Page key={item.id} item={item} state={state} back={() => setOpenId("")} compose={compose} />
          : place.type === "move" ? <Move state={state} />
          : place.type === "decks" ? (place.key
            ? <DeckPage key={place.key} id={place.key} state={state} back={() => go({ type: "decks" })} />
            : <Decks state={state} open={(key) => go({ type: "decks", key })} />)
          : (
          <main className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h1 className="mr-auto text-section">{heading}</h1>
              <label className="relative">
                <Search className="absolute left-2.5 top-2 size-4 text-muted-foreground" aria-hidden />
                <Input type="search" aria-label="Tìm trong thư viện" placeholder="Tìm tên, nhãn, ghi chú…" className="w-64 pl-8" value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              {place.type === "folder" && (
                <Button variant="ghost" size="icon" aria-label="Đổi tên thư mục" title="Đổi tên thư mục" onClick={() => ask({
                  title: "Đổi tên thư mục", label: "Tên mới", value: heading, action: "Đổi tên",
                  run: async (name) => go({ type: "folder", key: await call<string>("moveFolder", folder, folder.split("/").slice(0, -1).join("/"), name) }),
                })}><Pencil /></Button>
              )}
              {place.type === "collection" && (
                <>
                  <Button variant="ghost" size="icon" aria-label="Đổi tên bộ sưu tập" title="Đổi tên bộ sưu tập" onClick={() => ask({
                    title: "Đổi tên bộ sưu tập", label: "Tên mới", value: heading, action: "Đổi tên", run: (name) => call("renameCollection", place.key, name),
                  })}><Pencil /></Button>
                  <Button variant="ghost" size="icon" aria-label="Xóa bộ sưu tập" title="Xóa bộ sưu tập, giữ các mục" onClick={() => {
                    if (confirm("Xóa bộ sưu tập này? Các mục bên trong vẫn giữ nguyên.")) void attempt(async () => { await call("removeCollection", place.key); go({ type: "all" }); });
                  }}><Trash2 /></Button>
                </>
              )}
              <Button variant="outline" onClick={() => attempt(async () => reportAdded(await call<Added | undefined>("pickFiles", folder)))}><FilePlus2 /> Thêm tệp</Button>
              {([
                ["addLink", "Thêm liên kết", "Địa chỉ", Link2, "url"],
                ["addNote", "Ghi chú mới", "Tên ghi chú", StickyNote, "text"],
                ["addCanvas", "Canvas mới", "Tên canvas", Shapes, "text"],
              ] as const).map(([name, title, label, Icon, type]) => (
                <Button key={name} variant="outline" size="icon" aria-label={title} title={title} onClick={() => ask({
                  title, label, type, action: "Tạo", run: async (value) => setOpenId(await call<string>(name, value)),
                })}><Icon /></Button>
              ))}
            </div>
            {place.type === "folder" && !query && state.folders.filter((f) => f.split("/").slice(0, -1).join("/") === folder).map((f) => (
              <button key={f} type="button" onClick={() => go({ type: "folder", key: f })} {...target(f)}
                className="mb-1 flex w-full items-center gap-3 rounded-lg border bg-card px-4 py-2.5 text-left hover:bg-accent">
                <Folder className="size-4 text-primary" /> {f.split("/").at(-1)} <ChevronRight className="ml-auto size-4 text-muted-foreground" />
              </button>
            ))}
            {list.length > 0 ? (
              <ul className="overflow-hidden rounded-xl border bg-card">
                {list.slice(0, limit).map((i) => {
                  const Icon = iconOf(i);
                  return (
                    <li key={i.id} className="border-b last:border-0">
                      <button type="button" draggable={i.kind === "file" && !i.missing} onClick={() => setOpenId(i.id)}
                        onDragStart={(e) => { e.dataTransfer.setData(MOVE, i.id); e.dataTransfer.effectAllowed = "move"; }}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-accent">
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{titleOf(i)}</span>
                          {(i.folder || i.missing) && <small className="block truncate text-muted-foreground">{i.missing ? "Không thấy tệp · " : ""}{i.folder}</small>}
                        </span>
                        {i.tags?.slice(0, 3).map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-utility">{t}</span>)}
                        {i.position?.total && <span className="tabular text-utility text-progress-text">{Math.round((100 * (i.position.page ?? i.position.seconds ?? 0)) / i.position.total)}%</span>}
                        {i.favorite && <Star className="size-3.5 fill-primary text-primary" aria-label="Yêu thích" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="grid justify-items-center gap-3 rounded-xl border border-dashed p-12 text-center">
                <FolderPlus className="size-8 text-muted-foreground" />
                <p className="text-muted-foreground">{query ? "Không có mục phù hợp." : "Chưa có gì ở đây. Kéo tệp từ Explorer vào, hoặc bấm Thêm tệp."}</p>
              </div>
            )}
            {list.length > limit && <Button variant="ghost" className="mt-3" onClick={() => setLimit(limit + 200)}>Xem thêm</Button>}
          </main>
        )}
      </div>
      {question && <Ask question={question} close={() => ask(undefined)} />}
    </div>
  );
}

const Section = ({ title, label, add }: { title: string; label?: string; add?: () => void }) => (
  <div className="mt-4 flex items-center justify-between px-2">
    <h2 className="text-utility font-semibold text-muted-foreground">{title}</h2>
    {add && <Button size="icon-xs" variant="ghost" aria-label={label} title={label} onClick={add}><Plus /></Button>}
  </div>
);

function Page({ item, state, back, compose }: { item: Item; state: Open; back: () => void; compose: (s: Snippet) => void }) {
  const dark = useDark();
  const { id } = item;
  const [at, setAt] = useState<Anchor | undefined>(() =>
    item.view === "pdf" ? { page: item.position?.page ?? 1 } : item.view === "video" || item.view === "audio" ? { seconds: item.position?.seconds ?? 0 } : undefined);
  const [jump, setJump] = useState<{ to?: Anchor; count: number }>({ count: 0 });
  const place = useCallback((next: Anchor) => setAt((old) => (old?.page === next.page && old?.seconds === next.seconds ? old : next)), []);
  const store = useCallback(async (canvas: BoardData) => {
    try {
      await call("update", id, { canvas });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }, [id]);
  const heading = (
    <div className="flex min-w-0 items-center gap-2">
      <Button size="icon" variant="ghost" aria-label="Về danh sách" onClick={back}><ArrowLeft /></Button>
      <h1 className="truncate text-xl">{titleOf(item)}</h1>
    </div>
  );
  const info = <Info item={item} state={state} at={at} jump={(to) => setJump(({ count }) => ({ to, count: count + 1 }))} removed={back} />;
  if (item.kind === "canvas")
    return (
      <div className="flex min-h-0 flex-1">
        <CanvasBoard board={item.canvas!} store={store} dark={dark} heading={heading} className="min-w-0 flex-1"
          pictures={state.items.filter((i) => i.view === "image" && !i.missing).map((i) => ({ url: "study-local://item/" + i.id, title: titleOf(i) }))} />
        {info}
      </div>
    );
  return (
    <div className="flex min-h-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        {heading}
        {item.missing && <p role="status" className="rounded-lg border border-destructive px-3 py-2 text-destructive">Tệp đã bị xóa, đổi chỗ hoặc đang mất kết nối. Phần dưới là bản đọc lần cuối, nếu có.</p>}
        {item.kind === "note"
          ? <div className="max-w-3xl"><Notes item={item} /></div>
          : <Viewer item={item} seek={jump.to} jumps={jump.count} place={place} compose={compose} />}
      </main>
      {info}
    </div>
  );
}
