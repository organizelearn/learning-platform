import { PageHeader, PageShell } from "@/components/page-header";
import { QuickAdd } from "@/components/items/quick-add";
import { ItemsView } from "@/components/items/items-view";
import { toCardData } from "@/components/items/to-card-data";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import type { ItemCardData } from "@/components/items/item-card";
import { EmptyState } from "@/components/empty-state";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Sách · Study Hub" };
export const dynamic = "force-dynamic";

const DEMO_ITEMS: ItemCardData[] = [
  {
    id: "demo-book-1",
    type: "book",
    title: "Thiết Kế Hệ Thống Phân Tán (Book Demo)",
    description: "Cuốn sách kinh điển về lưu trữ, xử lý và thiết kế các hệ thống dữ liệu quy mô lớn của Martin Kleppmann.",
    thumbnailUrl: "https://m.media-amazon.com/images/I/91N-nNIn2iL._AC_UF1000,1000_QL80_.jpg",
    favorite: true,
    enrichStatus: "done",
    progressCurrent: 145,
    progressTotal: 320,
    noteCount: 2,
    tags: [{ id: "t3", name: "Công nghệ", color: "#176b3f" }],
  },
];

export default async function Page() {
  let items = DEMO_ITEMS;

  try {
    const db = getDb();
    const raw = await db.item.findMany({
      where: { type: "book" },
      include: itemCardInclude,
      orderBy: { updatedAt: "desc" },
    });

    const realItems = raw.map(toCardData);
    if (realItems.length > 0) items = realItems;
  } catch {
    // Fallback when DB offline
  }

  return (
    <PageShell>
      <PageHeader title="Sách" count={items.length} />
      <QuickAdd
        placeholder="Nhập ISBN hoặc tên sách…"
        className="mb-6"
      />
      {items.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Chưa có sách nào"
          hint="Thêm sách đầu tiên để bắt đầu học."
          action={
            <Button asChild>
              <label htmlFor="quick-add-input" className="cursor-pointer">Thêm sách</label>
            </Button>
          }
        />
      ) : (
        <ItemsView items={items} storageKey="study-hub:view:sach" />
      )}
    </PageShell>
  );
}
