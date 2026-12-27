import { useState } from "react";
import { Archive, ExternalLink, FolderOpen, Link2, Star, Trash2, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { humanSize } from "@/lib/detect";
import { attempt, call, titleOf, type Anchor, type Item, type Note, type Open } from "./bridge";

const day = (iso: string) => new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" }).format(new Date(iso));
const clock = (s: number) => [s >= 3600 ? Math.floor(s / 3600) : -1, Math.floor(s / 60) % 60, s % 60]
  .filter((n) => n >= 0).map((n, i) => (i ? String(n).padStart(2, "0") : n)).join(":");
export const anchorName = (a: Anchor) => (a.page ? "Trang " + a.page : "Phút " + clock(a.seconds ?? 0));

export function Notes({ item, at, jump }: { item: Item; at?: Anchor; jump?: (a: Anchor) => void }) {
  const [draft, setDraft] = useState({ id: "", text: "" });
  const [pinned, pin] = useState(false);
  const notes = item.notes ?? [];
  const save = (next: Partial<Note>[]) => attempt(async () => (await call("update", item.id, { notes: next }), true));
  return (
    <section className="grid gap-2">
      <h2 className="font-semibold">Ghi chú</h2>
      <Textarea aria-label="Nội dung ghi chú" placeholder="Ghi lại điều bạn vừa học…" value={draft.text}
        onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
      {at && !draft.id && (
        <label className="flex items-center gap-2 text-meta">
          <input type="checkbox" checked={pinned} onChange={(e) => pin(e.target.checked)} /> Gắn với {anchorName(at).toLowerCase()}
        </label>
      )}
      <div className="flex gap-2">
        <Button variant="outline" disabled={!draft.text.trim()} onClick={async () => {
          const next = draft.id
            ? notes.map((n) => (n.id === draft.id ? { ...n, text: draft.text } : n))
            : [{ text: draft.text, ...(pinned && at ? { anchor: at } : {}) }, ...notes];
          if (await save(next)) setDraft({ id: "", text: "" });
        }}>{draft.id ? "Lưu ghi chú" : "Thêm ghi chú"}</Button>
        {draft.id && <Button variant="ghost" onClick={() => setDraft({ id: "", text: "" })}>Bỏ sửa</Button>}
      </div>
      {notes.map((n) => (
        <article key={n.id} className="rounded-lg border bg-card p-3">
          {n.anchor && (
            <Button size="xs" variant="secondary" disabled={!jump} onClick={() => jump?.(n.anchor!)}>{anchorName(n.anchor)}</Button>
          )}
          <p className="whitespace-pre-wrap break-words">{n.text}</p>
          <div className="mt-2 flex items-center gap-1">
            <small className="mr-auto text-muted-foreground">{day(n.createdAt)}</small>
            <Button size="sm" variant="ghost" onClick={() => setDraft({ id: n.id, text: n.text })}>Sửa</Button>
            <Button size="sm" variant="ghost" onClick={() => save(notes.filter((x) => x.id !== n.id))}>Xóa</Button>
          </div>
        </article>
      ))}
    </section>
  );
}

/** What the owner adds to an item. All of it is stored in .study-hub beside the files. */
export default function Info({ item, state, at, jump, removed, onClose, className }: {
  item: Item; state: Open; at?: Anchor; jump: (a: Anchor) => void; removed: () => void; onClose?: () => void; className?: string;
}) {
  const { id } = item;
  const [tag, setTag] = useState("");
  const update = (patch: object) => attempt(async () => (await call("update", id, patch), true));
  const file = item.kind === "file";
  const tags = item.tags ?? [];
  return (
    <aside className={className ?? "grid w-72 shrink-0 content-start gap-5 overflow-y-auto border-l border-border/60 bg-sidebar/50 p-4 xl:w-80"} aria-label="Thông tin mục">
      {onClose && (
        <div className="-mt-1 flex items-center justify-between border-b border-border/60 pb-2.5">
          <span className="text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">Thông tin mục</span>
          <Button type="button" size="icon-xs" variant="ghost" aria-label="Đóng thông tin" title="Đóng thông tin" onClick={onClose}>
            <X className="size-3.5" />
          </Button>
        </div>
      )}
      <form key={titleOf(item)} className="grid gap-2" onSubmit={(e) => {
        e.preventDefault();
        void attempt(() => call("rename", id, String(new FormData(e.currentTarget).get("name"))));
      }}>
        <label>{file ? "Tên tệp" : "Tên"}<Input name="name" required maxLength={200} defaultValue={file ? item.name : titleOf(item)} disabled={item.missing} /></label>
        <div className="flex flex-wrap items-center gap-1">
          <Button size="sm" variant="outline" disabled={item.missing}>Đổi tên</Button>
          <Button type="button" size="icon-sm" variant="ghost" aria-label="Đánh dấu yêu thích" aria-pressed={!!item.favorite} onClick={() => update({ favorite: !item.favorite })}>
            <Star className={item.favorite ? "fill-progress text-progress" : ""} />
          </Button>
          {item.trashed ? (
            <Button type="button" size="sm" variant="ghost" onClick={() => update({ trashed: false })}><Undo2 /> Khôi phục</Button>
          ) : (
            <Button type="button" size="sm" variant="ghost" aria-pressed={!!item.archived} onClick={() => update({ archived: !item.archived })}><Archive /> {item.archived ? "Lấy ra" : "Cất đi"}</Button>
          )}
          {!item.missing && file ? (
            <>
              <Button type="button" size="icon-sm" variant="ghost" aria-label="Mở bằng ứng dụng khác" title="Mở bằng ứng dụng khác" onClick={() => attempt(() => call("openFile", id))}><ExternalLink /></Button>
              <Button type="button" size="icon-sm" variant="ghost" aria-label="Hiện trong Explorer" title="Hiện trong Explorer" onClick={() => attempt(() => call("showFile", id))}><FolderOpen /></Button>
            </>
          ) : (
            <Button type="button" size="icon-sm" variant="ghost" aria-label="Bỏ khỏi thư viện" title="Bỏ khỏi thư viện"
              onClick={() => { if (confirm("Bỏ mục này cùng ghi chú và nhãn của nó?")) void attempt(async () => { await call("remove", id); removed(); }); }}><Trash2 /></Button>
          )}
        </div>
        <small className="text-muted-foreground">{[humanSize(item.size), "Thêm " + day(item.createdAt)].filter(Boolean).join(" · ")}</small>
      </form>
      {item.missing && (
        <section role="alert" className="grid gap-2 rounded-lg border border-destructive p-3">
          <strong>Không thấy tệp ở chỗ cũ</strong>
          <p className="break-all text-meta">{item.path}</p>
          <p className="text-meta">Ghi chú, nhãn và bộ sưu tập vẫn còn. Trả tệp về chỗ cũ, hoặc liên kết lại với một tệp giống hệt.</p>
          {item.candidates?.map((p) => (
            <Button key={p} size="sm" variant="outline" className="h-auto justify-start whitespace-normal break-all py-1 text-left"
              onClick={() => attempt(() => call("relink", id, p))}><Link2 /> {p}</Button>
          ))}
          <label className="text-meta">Chọn tệp khác
            <select className="mt-1 h-8 w-full rounded-lg border border-input bg-card px-2" value="" onChange={(e) => { if (e.target.value) void attempt(() => call("relink", id, e.target.value)); }}>
              <option value="">Tệp trong thư viện…</option>
              {state.items.filter((i) => i.kind === "file" && !i.missing).map((i) => <option key={i.id} value={i.path}>{i.path}</option>)}
            </select>
          </label>
        </section>
      )}
      {file && !item.missing && (
        <label>Thư mục
          <select aria-label="Thư mục" className="mt-1 h-8 w-full rounded-lg border border-input bg-card px-2" value={item.folder}
            onChange={(e) => attempt(() => call("move", id, e.target.value))}>
            <option value="">{state.name}</option>
            {state.folders.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </label>
      )}
      <section className="grid gap-2">
        <h2 className="font-semibold">Nhãn</h2>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((name) => (
            <Button key={name} size="sm" variant="secondary" aria-label={"Bỏ nhãn " + name} onClick={() => update({ tags: tags.filter((t) => t !== name) })}>{name} <X /></Button>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={async (e) => {
          e.preventDefault();
          if (tag.trim() && (await update({ tags: [...tags, tag.trim()] }))) setTag("");
        }}>
          <Input aria-label="Tên nhãn" placeholder="Tên nhãn" list="tags" maxLength={60} value={tag} onChange={(e) => setTag(e.target.value)} />
          <datalist id="tags">{Object.keys(state.tags).map((t) => <option key={t} value={t} />)}</datalist>
          <Button variant="outline" disabled={!tag.trim()}>Gắn nhãn</Button>
        </form>
      </section>
      <section className="grid gap-2">
        <h2 className="font-semibold">Bộ sưu tập</h2>
        {state.collections.map((c) => (
          <label key={c.id} className="flex items-center gap-2">
            <input type="checkbox" checked={c.items.includes(id)} onChange={(e) => attempt(() => call("collect", c.id, id, e.target.checked))} /> {c.name}
          </label>
        ))}
        {!state.collections.length && <p className="text-meta text-muted-foreground">Tạo bộ sưu tập ở cột bên trái.</p>}
      </section>
      {item.kind !== "note" && <Notes key={id} item={item} at={at} jump={item.missing ? undefined : jump} />}
    </aside>
  );
}
