"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { editLibrary } from "@/app/actions/library";
import { fold } from "@/lib/study/types";
import { ItemGrid } from "../items/item-grid";
import { ListToolbar, sorted, type Sort } from "../items/list-toolbar";
import { PageHeader, PageShell } from "../page-header";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { useMutation } from "../use-mutation";
import { DetailBack } from "./detail-back";
import type { CollectionData } from "./load";

export function CollectionDetail({ id, name, description, items }: CollectionData) {
  const router = useRouter();
  const { run, busy } = useMutation();
  const [query, search] = useState("");
  const [sort, order] = useState<Sort>("recent");
  const shown = sorted(items.filter((i) => fold([i.title, ...i.tags].join(" ")).includes(fold(query))), sort);
  return (
    <PageShell>
      <DetailBack type="collection" title={name} />
      <PageHeader title={name} count={items.length} />
      {description && <p className="-mt-3 mb-5 whitespace-pre-wrap text-muted-foreground">{description}</p>}
      <details className="mb-5 rounded-xl border bg-card p-4">
        <summary className="cursor-pointer font-medium">Sửa bộ sưu tập</summary>
        <form className="mt-3 grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void run(() => editLibrary({
            op: "collection-edit", id, title: String(fields.get("title")), description: String(fields.get("description")) || null,
          }), () => toast.success("Đã lưu thay đổi"));
        }}>
          <label>Tên<Input name="title" required maxLength={150} defaultValue={name} /></label>
          <label>Mô tả<Textarea name="description" maxLength={1000} defaultValue={description ?? ""} /></label>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy}>Lưu bộ sưu tập</Button>
            <Button type="button" variant="destructive" disabled={busy} onClick={() => {
              const change = (removed: boolean) => editLibrary({ op: "collection-remove", id, removed });
              void run(() => change(true), () => {
                toast.success("Đã xóa bộ sưu tập, các mục bên trong vẫn còn", {
                  action: { label: "Hoàn tác", onClick: async () => { await change(false); router.refresh(); } },
                });
                router.push("/bo-suu-tap");
              });
            }}>Xóa bộ sưu tập</Button>
          </div>
        </form>
      </details>
      {items.length > 0 && <ListToolbar query={query} onQuery={search} sort={sort} onSort={order} />}
      {shown.length ? (
        <ItemGrid items={shown} action={(item) => (
          <Button size="sm" variant="ghost" disabled={busy} aria-label={"Bỏ " + item.title + " khỏi bộ sưu tập"}
            onClick={() => run(() => editLibrary({ op: "membership", id: item.id, collection: id, add: false }))}>Bỏ khỏi bộ</Button>
        )} />
      ) : (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          {items.length ? "Không có mục phù hợp." : "Chưa có mục nào. Mở một mục trong thư viện rồi đánh dấu bộ sưu tập này."}
        </p>
      )}
    </PageShell>
  );
}
