import { Image as ImageIcon } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { QuickAdd } from "@/components/items/quick-add";
import { ImagesMasonry } from "@/components/items/images-masonry";
import { Button } from "@/components/ui/button";
import { toCardData } from "@/components/items/to-card-data";
import type { ItemCardData } from "@/components/items/item-card";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";

export const metadata = { title: "Hình ảnh · Study Hub" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const db = getDb();
  let items: ItemCardData[] = [];

  try {
    const raw = await db.item.findMany({
      where: { type: "image" },
      include: itemCardInclude,
      orderBy: { updatedAt: "desc" },
    });
    items = raw.map(toCardData);
  } catch {
    // Fallback when DB is offline
  }

  return (
    <PageShell>
      <PageHeader title="Hình ảnh" count={items.length} />
      <QuickAdd
        placeholder="Kéo ảnh vào đây, hoặc dán liên kết ảnh…"
        className="mb-6"
      />

      {items.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title="Chưa có hình nào"
          hint="Kéo nhiều ảnh vào cùng lúc cũng được."
          action={
            <Button asChild>
              <label htmlFor="quick-add-file-btn" className="cursor-pointer">Thêm hình ảnh</label>
            </Button>
          }
        />
      ) : (
        <ImagesMasonry items={items} />
      )}
    </PageShell>
  );
}
