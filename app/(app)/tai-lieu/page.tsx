import { PageHeader, PageShell } from "@/components/page-header";
import { QuickAdd } from "@/components/items/quick-add";
import { ItemsView } from "@/components/items/items-view";
import { toCardData } from "@/components/items/to-card-data";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import type { ItemCardData } from "@/components/items/item-card";

export const metadata = { title: "Tài liệu · Study Hub" };
export const dynamic = "force-dynamic";

const DEMO_ITEMS: ItemCardData[] = [
  {
    id: "demo-doc-1",
    type: "document",
    title: "Tài liệu kiến trúc hệ thống (PDF Demo)",
    description: "Tài liệu kỹ thuật tổng quan về thiết kế ứng dụng web hiện đại và tối ưu hiệu năng.",
    favorite: true,
    enrichStatus: "done",
    progressCurrent: 3,
    progressTotal: 14,
    noteCount: 2,
    tags: [{ id: "t1", name: "Kiến trúc", color: "#0e6b57" }],
  },
];

export default async function Page() {
  let items = DEMO_ITEMS;

  try {
    const db = getDb();
    const raw = await db.item.findMany({
      where: { type: "document" },
      include: itemCardInclude,
      orderBy: { updatedAt: "desc" },
    });

    const realItems = raw.map(toCardData);
    if (realItems.length > 0) items = realItems;
  } catch {
    // Fallback to demo item when DB is offline
  }

  return (
    <PageShell>
      <PageHeader title="Tài liệu" count={items.length} />
      <QuickAdd
        placeholder="Dán liên kết PDF / bài viết, hoặc kéo tệp vào đây…"
        className="mb-6"
      />
      <ItemsView items={items} storageKey="study-hub:view:tai-lieu" />
    </PageShell>
  );
}
