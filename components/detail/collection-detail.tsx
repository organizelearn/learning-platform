"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderOpen, SearchX } from "lucide-react";
import { toast } from "sonner";
import { editLibrary } from "@/app/actions/library";
import { paged } from "@/lib/paging";
import { fold } from "@/lib/study/types";
import { ItemGrid } from "../items/item-grid";
import { ListToolbar, sorted, type Sort } from "../items/list-toolbar";
import { PageHeader, PageShell } from "../page-header";
import { Pager } from "../pager";
import { EmptyState } from "../empty-state";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { useMutation } from "../use-mutation";
import { usePage } from "../use-page";
import { DetailBack } from "./detail-back";
import type { CollectionData } from "./load";

export function CollectionDetail({ id, name, description, items }: CollectionData) {
  const router = useRouter();
  const { run, busy } = useMutation();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const { page, turn, first } = usePage();
  const search = (text: string) => { setQuery(text); first(); };
  const order = (by: Sort) => { setSort(by); first(); };
  const shown = sorted(items.filter((i) => fold([i.title, ...i.tags].join(" ")).includes(fold(query))), sort);
  const at = paged(shown, page, 30);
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
        <>
        <ItemGrid items={at.rows} action={(item) => (
          <Button size="sm" variant="ghost" disabled={busy} aria-label={"Bỏ " + item.title + " khỏi bộ sưu tập"}
            onClick={() => run(() => editLibrary({ op: "membership", id: item.id, collection: id, add: false }))}>Bỏ khỏi bộ</Button>
        )} />
        <Pager at={at} onPage={(n) => turn(n, { filtered: !!query || sort !== "recent" })} />
        </>
      ) : (
        items.length ? (
          <EmptyState icon={SearchX} title="Không có mục phù hợp" hint="Thử từ khóa khác."
            action={<Button variant="outline" onClick={() => search("")}>Xóa từ khóa</Button>} />
        ) : (
          <EmptyState icon={FolderOpen} title="Bộ sưu tập này chưa có mục nào" hint="Mở một mục trong thư viện rồi đánh dấu bộ sưu tập này."
            action={<Button asChild variant="outline"><Link href="/tai-lieu">Mở thư viện</Link></Button>} />
        )
      )}
    </PageShell>
  );
}
