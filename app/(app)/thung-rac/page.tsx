import { Trash2 } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ItemsView } from "@/components/items/items-view";
import { toCardData } from "@/components/items/to-card-data";
import type { ItemCardData } from "@/components/items/item-card";
import { getDbUnfiltered } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import { PurgeAllButton } from "@/components/trash/purge-all-button";

export const metadata = { title: "Thùng rác · Study Hub" };
export const dynamic = "force-dynamic";

export default async function Page() {
  // Must use unfiltered client — getDb() hides all deleted rows.
  const db = getDbUnfiltered();
  let items: ItemCardData[] = [];

  try {
    const raw = await db.item.findMany({
      where: { deletedAt: { not: null } },
      include: itemCardInclude,
      orderBy: { deletedAt: "desc" },
    });
    items = raw.map(toCardData);
  } catch {
    // Fallback when DB is offline
  }

  return (
    <PageShell>
      <PageHeader
        title="Thùng rác"
        description="Các mục đã xoá tạm thời. Bạn có thể khôi phục lại hoặc xoá vĩnh viễn."
        count={items.length}
        breadcrumbs={[
          { label: "Trang chủ", href: "/" },
          { label: "Thùng rác" },
        ]}
      >
        {items.length > 0 && <PurgeAllButton ids={items.map((i) => i.id)} />}
      </PageHeader>

      {items.length === 0 ? (
        <EmptyState
          icon={Trash2}
          title="Thùng rác trống"
          hint="Không có mục nào trong thùng rác. Các mục đã xoá sẽ xuất hiện tại đây."
        />
      ) : (
        <ItemsView
          items={items}
          storageKey="study-hub:view:thung-rac"
          inTrash={true}
        />
      )}
    </PageShell>
  );
}
