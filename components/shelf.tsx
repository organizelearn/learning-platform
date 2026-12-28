"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, ExternalLink, FolderOpen, SearchX, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { readItem, editLibrary } from "@/app/actions/library";
import { purgeItem, restoreItem, retryEnrich, softDeleteItem, updateItem } from "@/app/actions/items";
import { humanSize } from "@/lib/detect";
import { itemHref } from "@/lib/nav";
import { paged } from "@/lib/paging";
import { fold } from "@/lib/study/types";
import type { ShelfData, Section } from "./library";
import { ImagesMasonry } from "./items/images-masonry";
import { ItemGrid } from "./items/item-grid";
import { ListToolbar, sorted, type Sort } from "./items/list-toolbar";
import { icons } from "./items/thumb";
import { useView } from "./items/view-toggle";
import { PageHeader, PageShell } from "./page-header";
import { Pager, useListPage } from "./pager";
import { EmptyState } from "./empty-state";
import { QuickAdd } from "./quick-add";
import { StatsRow } from "./stats-row";
import { PurgeAllButton } from "./trash/purge-all-button";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { useMutation } from "./use-mutation";
import { usePage } from "./use-page";
import { cn } from "@/lib/utils";

const Diagram = dynamic(() => import("./diagram"), { ssr: false });
const titles = {
  home: "Hôm nay", collections: "Bộ sưu tập", trash: "Thùng rác",
  document: "Tài liệu", video: "Video", book: "Sách", board: "Canvas", image: "Hình ảnh", note: "Ghi chú",
};
type Item = ShelfData["items"][number];
type Detail = NonNullable<Awaited<ReturnType<typeof readItem>>>;

function DetailView({ item, collections, close }: {
  item: Item; collections: ShelfData["collections"]; close: () => void;
}) {
  const { id, type } = item;
  const [detail, setDetail] = useState<Detail | null>();
  const [tag, setTag] = useState("");
  const [note, setNote] = useState("");
  const [noteId, setNoteId] = useState("");
  const { run, busy } = useMutation();
  useEffect(() => {
    let alive = true;
    readItem(id).then((d) => { if (alive) setDetail(d); })
      .catch(() => { if (alive) setDetail(null); });
    return () => { alive = false; };
  }, [id]);
  // Reads the item again after a change. What is shown stays when that fails.
  const reload = useCallback(() => readItem(id).then((d) => { if (d) setDetail(d); }).catch(() => undefined), [id]);
  if (!detail) return <p>{detail === null ? "Không mở được mục này." : "Đang tải…"}</p>;
  const source = "/api/files/" + id;
  const progress = ["video", "book", "document"].includes(type);
  const finish = () => { toast.success("Đã lưu thay đổi"); close(); };
  // The dialog stays open: there is often a second note or a page number to write.
  const saved = () => { toast.success("Đã lưu"); void reload(); };
  return (
    <>
      <Button asChild variant="secondary" className="justify-self-start">
        <Link href={itemHref(type, id)}><ExternalLink /> Mở trang riêng</Link>
      </Button>
      {detail.storageKey && (
        <div className="grid gap-3">
          {type === "image" && (
            // Private files require this browser's session, not the Next image proxy.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={source} alt={item.title} className="max-h-80 w-full rounded-lg object-contain" />
          )}
          {type === "video" && <video controls className="max-h-96 w-full" src={source} />}
          {detail.mime?.startsWith("audio/") && <audio controls src={source} className="w-full" />}
          {detail.mime === "application/pdf" && (
            <iframe title={item.title} className="h-[50dvh] w-full" src={source + "#page=" + (item.progressCurrent || 1)} />
          )}
          <div className="flex gap-4 text-primary">
            <a href={source} target="_blank" rel="noreferrer">Mở tệp</a>
            <a href={source + "?download"} download>Tải xuống {humanSize(item.size)}</a>
          </div>
        </div>
      )}
      {item.url && /^https?:\/\//i.test(item.url) && (
        <a href={item.url} target="_blank" rel="noreferrer" className="break-all text-primary underline">{item.url}</a>
      )}
      {item.enrichStatus === "failed" && (
        <Button disabled={busy} variant="outline" onClick={() => run(() => retryEnrich(id))}>Thử lấy lại thông tin</Button>
      )}
      {detail.board && <Diagram board={detail.board} done={finish} />}
      <form className="grid gap-3" onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void run(() => updateItem(id, {
          title: String(fields.get("title")).trim(),
          description: fields.get("description") || null,
          ...(progress ? {
            progressCurrent: fields.get("current") ? Number(fields.get("current")) : null,
            progressTotal: fields.get("total") ? Number(fields.get("total")) : null,
          } : {}),
        }), saved);
      }}>
        <label>Tiêu đề<Input name="title" required maxLength={400} defaultValue={item.title} /></label>
        <label>Mô tả<Textarea name="description" maxLength={5000} defaultValue={detail.description ?? ""} /></label>
        {progress && (
          <div className="grid grid-cols-2 gap-3">
            <label>{type === "video" ? "Đã xem (giây)" : "Trang hiện tại"}
              <Input type="number" min={0} name="current" defaultValue={item.progressCurrent ?? ""} /></label>
            <label>{type === "video" ? "Tổng số giây" : "Tổng số trang"}
              <Input type="number" min={1} name="total" defaultValue={item.progressTotal ?? ""} /></label>
          </div>
        )}
        <Button disabled={busy}>Lưu thông tin</Button>
      </form>
      <div className="grid gap-3 border-t pt-4">
        <h3 className="font-semibold">Ghi chú</h3>
        {detail.notes.map((n) => (
          <div key={n.id} className="rounded-lg bg-muted p-3">
            <p className="whitespace-pre-wrap break-words">{n.contentText}</p>
            <Button variant="link" onClick={() => { setNote(n.contentText); setNoteId(n.id); }}>Sửa ghi chú</Button>
          </div>
        ))}
        <Textarea aria-label="Nội dung ghi chú" placeholder="Ghi lại điều bạn vừa học…" maxLength={20000}
          value={note} onChange={(e) => setNote(e.target.value)} />
        <Button disabled={busy || !note.trim()} variant="outline" onClick={() =>
          run(() => editLibrary({ op: "note", id, noteId: noteId || crypto.randomUUID(), text: note }), () => { setNote(""); setNoteId(""); saved(); })}>
          {noteId ? "Lưu ghi chú" : "Thêm ghi chú"}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {item.tags.map((name) => <Button key={name} disabled={busy} variant="secondary"
          onClick={() => run(() => editLibrary({ op: "tag", id, name, add: false }))}>{name} ×</Button>)}
      </div>
      <form className="flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        void run(() => editLibrary({ op: "tag", id, name: tag, add: true }), () => setTag(""));
      }}>
        <Input aria-label="Tên thẻ" value={tag} maxLength={50} onChange={(e) => setTag(e.target.value)} placeholder="Tên thẻ" />
        <Button variant="outline" disabled={!tag.trim() || busy}>Gắn thẻ</Button>
      </form>
      {collections.length > 0 && <h3 className="font-semibold">Bộ sưu tập</h3>}
      {collections.map((c) => (
        <label key={c.id} className="flex items-center gap-2">
          <input type="checkbox" disabled={busy} checked={item.groups.includes(c.id)}
            onChange={(e) => { const add = e.target.checked;
              void run(() => editLibrary({ op: "membership", id, collection: c.id, add })); }} />
          {c.name}
        </label>
      ))}
    </>
  );
}

export function Shelf({ items, collections, section, tag }: ShelfData & { section: Section; tag?: string }) {
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState(false);
  const [collection, setCollection] = useState("");
  const [selected, select] = useState("");
  const { page, turn, first } = usePage();
  const [sort, setSort] = useState<Sort>("recent");
  // Another filter or order starts at its first page.
  const search = (text: string) => { setQuery(text); first(); };
  const filter = (on: boolean) => { setFavorites(on); first(); };
  const choose = (id: string) => { setCollection(id); first(); };
  const order = (by: Sort) => { setSort(by); first(); };
  const [view, setView] = useView();
  const { run, busy } = useMutation();
  const [purging, purge] = useState<Item>();
  const router = useRouter();
  const trash = section === "trash";
  const initial = section === "board" ? "board" : section === "collections" ? "collection" : "text";
  const current = items.find((i) => i.id === selected);
  const filtered = sorted(items.filter((i) =>
    (!favorites || i.favorite) && (!collection || i.groups.includes(collection)) &&
    fold([i.title, i.url, ...i.tags].join(" ")).includes(fold(query))), sort);
  const [size, setSize] = useState(30);
  const groups = useListPage(collections, "", 10);
  const at = paged(filtered, page, size);
  const group = collections.find((c) => c.id === collection);
  const pending = items.some((i) => i.enrichStatus === "pending");
  useEffect(() => {
    if (!pending || trash) return;
    const timers = [2000, 6000, 12000].map((ms) => setTimeout(() => router.refresh(), ms));
    return () => timers.forEach(clearTimeout);
  }, [pending, router, trash]);
  return (
    <PageShell>
      <PageHeader title={tag ? "#" + tag : titles[section]} count={filtered.length}>
        {!trash && items.length > 0 && <QuickAdd initial={initial} />}
        {trash && items.length > 0 && <PurgeAllButton ids={items.map((i) => i.id)} />}
      </PageHeader>
      {section === "home" && !tag && (
        <Link href="/hoc" className="relative isolate mb-6 block overflow-hidden rounded-2xl bg-[#0b534b] p-6 text-white">
          <span aria-hidden className="absolute inset-0 -z-10 bg-[url(/study-hills.svg)] bg-contain bg-right-bottom bg-no-repeat [mask-image:linear-gradient(to_left,black_20%,transparent_50%)]" />
          <span className="block max-w-[65%] font-display text-2xl font-bold">Học tập</span>
          <span className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-[#0b534b]">Vào học <ChevronRight size={16} /></span>
        </Link>
      )}
      {section === "collections" && (
        <div className="mb-5 flex flex-wrap gap-2">
          <Button variant={!collection ? "default" : "outline"} onClick={() => choose("")}>Tất cả</Button>
          {groups.at.rows.map((c) => <Button key={c.id} variant={collection === c.id ? "default" : "outline"}
            onClick={() => choose(c.id)}>{c.name} · {items.filter((i) => i.groups.includes(c.id)).length}</Button>)}
          <Pager {...groups} label="Trang bộ sưu tập" />
          <p className="w-full text-sm text-muted-foreground">
            {group ? <Link className="text-primary underline" href={"/bo-suu-tap/" + group.id}>Mở bộ {group.name}</Link>
              : "Mở một mục để thêm vào bộ sưu tập."}
          </p>
        </div>
      )}
      {section === "home" && !tag && items.length > 0 && <StatsRow items={items} />}
      <ListToolbar query={query} onQuery={search} sort={sort} onSort={order}
        {...(trash ? {} : { view, onView: setView })}>
        {!trash && <Button aria-pressed={favorites} className="h-10" variant={favorites ? "default" : "outline"}
          onClick={() => filter(!favorites)}><Star /> Yêu thích</Button>}
      </ListToolbar>
      {view === "grid" && !trash && filtered.length > 0 ? (
        section === "image" ? <ImagesMasonry items={at.rows} /> : <ItemGrid items={at.rows} />
      ) : !filtered.length ? (
        query || favorites ? (
          <EmptyState icon={SearchX} title="Không có mục phù hợp" hint="Thử từ khóa khác hoặc bỏ bớt điều kiện lọc."
            action={<Button variant="outline" onClick={() => { search(""); filter(false); }}>Xóa bộ lọc</Button>} />
        ) : trash ? (
          <EmptyState icon={Trash2} title="Thùng rác trống" hint="Mục bạn xóa nằm ở đây để còn khôi phục được."
            action={<Button asChild variant="outline"><Link href="/tai-lieu">Về Tài liệu</Link></Button>} />
        ) : collection ? (
          <EmptyState icon={FolderOpen} title="Bộ sưu tập này chưa có mục nào" hint="Mở một mục rồi đánh dấu bộ sưu tập này."
            action={<Button variant="outline" onClick={() => choose("")}>Xem mọi mục</Button>} />
        ) : (
          <EmptyState icon={FolderOpen} title="Chưa có mục nào" hint="Dán liên kết, viết ghi chú hoặc tải tệp lên để bắt đầu."
            action={items.length ? <Button variant="outline" onClick={() => choose("")}>Xem mọi mục</Button> : <QuickAdd initial={initial} />} />
        )
      ) : (
      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {at.rows.map((i) => {
          const Icon = icons[i.type];
          const { percent } = i;
          const unfinished = percent !== null && percent > 0 && percent < 100;
          return (
            <li key={i.id} className={cn("flex flex-wrap items-center gap-2 p-3 sm:gap-4 sm:p-4", unfinished && "resume-rail")}
              style={unfinished ? { "--rail-fill": percent + "%" } as React.CSSProperties : undefined}>
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"><Icon size={20} /></div>
              <button className="min-w-0 flex-1 cursor-pointer text-left disabled:cursor-default" disabled={trash} onClick={() => select(i.id)}>
                <strong className="block truncate font-semibold">{i.title}</strong>
                <span className="block truncate text-xs leading-6 text-muted-foreground">
                  {[titles[i.type], humanSize(i.size), ...i.tags.map((t) => "#" + t),
                    i._count.notes ? i._count.notes + " ghi chú" : ""].filter(Boolean).join(" · ")}
                  {percent !== null && <> · <span className={cn("tabular", unfinished && "text-progress-text")}>{percent}%</span></>}
                </span>
              </button>
              {trash ? (
                <div className="flex gap-2">
                  <Button disabled={busy} variant="outline" onClick={() => run(() => restoreItem(i.id))}>Khôi phục</Button>
                  <Button disabled={busy} variant="destructive" onClick={() => purge(i)}>Xóa hẳn</Button>
                </div>
              ) : (
                <>
                  <Button asChild size="icon" variant="ghost" className="max-sm:hidden">
                    <Link href={itemHref(i.type, i.id)} aria-label={"Mở trang riêng " + i.title}><ExternalLink /></Link>
                  </Button>
                  <Button size="icon" variant="ghost" disabled={busy} aria-label="Đánh dấu yêu thích" aria-pressed={i.favorite}
                    onClick={() => run(() => updateItem(i.id, { favorite: !i.favorite }))}>
                    <Star className={i.favorite ? "fill-progress text-progress" : ""} />
                  </Button>
                  <Button size="icon" variant="ghost" disabled={busy} aria-label="Chuyển vào thùng rác"
                    onClick={() => run(() => softDeleteItem(i.id), () => toast.success("Đã chuyển vào thùng rác", {
                      action: { label: "Hoàn tác", onClick: async () => { await restoreItem(i.id); router.refresh(); } },
                    }))}><Trash2 /></Button>
                </>
              )}
            </li>
          );
        })}
      </ul>
      )}
      <Pager at={at} size={size} resize={n => {setSize(n); turn(1);}} onPage={(n) => turn(n, { filtered: !!(query || favorites || collection || sort !== "recent") })} />
      <Dialog open={!!current} onOpenChange={(open) => { if (!open) select(""); }}>
        {current && <DialogContent aria-describedby={undefined}
          className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-auto p-6 sm:max-w-2xl">
          <DialogTitle className="break-words pr-6">{current.title}</DialogTitle>
          <DetailView key={current.id} item={current} collections={collections} close={() => select("")} />
        </DialogContent>}
      </Dialog>
      <Dialog open={!!purging} onOpenChange={(open) => { if (!open) purge(undefined); }}>
        {purging && <DialogContent>
          <DialogTitle className="pr-6 leading-snug break-words">Xóa vĩnh viễn “{purging.title}”?</DialogTitle>
          <DialogDescription>Toàn bộ ghi chú kèm theo cũng mất, không lấy lại được.</DialogDescription>
          <div className="flex flex-wrap justify-end gap-2">
            <Button autoFocus variant="outline" onClick={() => purge(undefined)}>Giữ lại</Button>
            <Button variant="destructive" disabled={busy} onClick={() => run(() => purgeItem(purging.id), () => purge(undefined))}>Xóa hẳn</Button>
          </div>
        </DialogContent>}
      </Dialog>
    </PageShell>
  );
}
