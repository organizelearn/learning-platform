"use client";

import { Pager, useListPage } from "../pager";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { softDeleteItem, updateItem } from "@/app/actions/items";
import { editLibrary } from "@/app/actions/library";
import { SECTIONS } from "@/lib/nav";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { useMutation } from "../use-mutation";
import type { DetailData } from "./load";

const day = (iso: string) =>
  new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));

/** Title, tags, collections and notes, the same for every kind of item. */
export function DetailSidebar({ item, collections }: DetailData) {
  const { id } = item;
  const notes = useListPage(item.notes, id, 10);
  const groups = useListPage(collections, id, 10);
  const router = useRouter();
  const { run, busy } = useMutation();
  const [tag, setTag] = useState("");
  const [note, setNote] = useState({ id: "", text: "" });
  return (
    <aside className="grid content-start gap-5" aria-label="Thông tin mục">
      <form key={item.title + item.description} className="grid gap-3" onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void run(() => updateItem(id, {
          title: String(fields.get("title")).trim(), description: String(fields.get("description")).trim() || null,
        }), () => toast.success("Đã lưu thay đổi"));
      }}>
        <label>Tiêu đề<Input name="title" required maxLength={400} defaultValue={item.title} /></label>
        <label>Mô tả<Textarea name="description" maxLength={5000} defaultValue={item.description ?? ""} /></label>
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={busy}>Lưu thông tin</Button>
          <Button type="button" size="icon" variant="ghost" disabled={busy} aria-label="Đánh dấu yêu thích" aria-pressed={item.favorite}
            onClick={() => run(() => updateItem(id, { favorite: !item.favorite }))}>
            <Star className={item.favorite ? "fill-progress text-progress" : ""} />
          </Button>
          <Button type="button" size="icon" variant="ghost" disabled={busy} aria-label="Chuyển vào thùng rác"
            onClick={() => run(() => softDeleteItem(id), () => {
              toast.success("Đã chuyển vào thùng rác");
              router.push(SECTIONS[item.type].href);
            })}><Trash2 /></Button>
          <small className="ml-auto text-muted-foreground">Thêm {day(item.createdAt)}</small>
        </div>
      </form>

      <section className="grid gap-2">
        <h2 className="font-semibold">Thẻ</h2>
        <div className="flex flex-wrap gap-1.5">
          {item.tags.map((name) => (
            <Button key={name} size="sm" variant="secondary" disabled={busy} aria-label={"Bỏ thẻ " + name}
              onClick={() => run(() => editLibrary({ op: "tag", id, name, add: false }))}>{name} <X /></Button>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={(event) => {
          event.preventDefault();
          void run(() => editLibrary({ op: "tag", id, name: tag, add: true }), () => setTag(""));
        }}>
          <Input aria-label="Tên thẻ" placeholder="Tên thẻ" maxLength={50} value={tag} onChange={(e) => setTag(e.target.value)} />
          <Button variant="outline" disabled={busy || !tag.trim()}>Gắn thẻ</Button>
        </form>
      </section>

      {collections.length > 0 && (
        <section className="grid gap-2">
          <h2 className="font-semibold">Bộ sưu tập</h2>
          {groups.at.rows.map((c) => (
            <label key={c.id} className="flex items-center gap-2">
              <Checkbox disabled={busy} checked={item.groups.includes(c.id)}
                onCheckedChange={(add) => run(() => editLibrary({ op: "membership", id, collection: c.id, add: add === true }))} />
              {c.name}
            </label>
          ))}
          <Pager {...groups} label="Trang bộ sưu tập" />
        </section>
      )}

      <section className="grid gap-2">
        <h2 className="font-semibold">Ghi chú</h2>
        <Textarea aria-label="Nội dung ghi chú" placeholder="Ghi lại điều bạn vừa học…" maxLength={20000}
          value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} />
        <div className="flex gap-2">
          <Button variant="outline" disabled={busy || !note.text.trim()} onClick={() =>
            run(() => editLibrary({ op: "note", id, noteId: note.id || crypto.randomUUID(), text: note.text }),
              () => setNote({ id: "", text: "" }))}>
            {note.id ? "Lưu ghi chú" : "Thêm ghi chú"}
          </Button>
          {note.id && <Button variant="ghost" onClick={() => setNote({ id: "", text: "" })}>Bỏ sửa</Button>}
        </div>
        {notes.at.rows.map((n) => (
          <article key={n.id} className="rounded-lg border bg-card p-3">
            <p className="whitespace-pre-wrap break-words">{n.text}</p>
            <div className="mt-2 flex items-center gap-1">
              <small className="mr-auto text-muted-foreground">{day(n.createdAt)}</small>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setNote({ id: n.id, text: n.text })}>Sửa ghi chú</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => {
                const change = (removed: boolean) => editLibrary({ op: "note-remove", id, noteId: n.id, removed });
                void run(() => change(true), () => {
                  if (note.id === n.id) setNote({ id: "", text: "" });
                  toast.success("Đã xóa ghi chú", {
                    action: { label: "Hoàn tác", onClick: async () => { await change(false); router.refresh(); } },
                  });
                });
              }}>Xóa ghi chú</Button>
            </div>
          </article>
        ))}
        <Pager {...notes} label="Trang ghi chú" />
      </section>
    </aside>
  );
}
