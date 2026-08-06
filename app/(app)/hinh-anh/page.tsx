import { Image as ImageIcon } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { QuickAdd } from "@/components/items/quick-add";
import { ImagesMasonry } from "@/components/items/images-masonry";
import { toCardData } from "@/components/items/to-card-data";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";

export const metadata = { title: "Hình ảnh · Study Hub" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const db = getDb();
  const raw = await db.item.findMany({
    where: { type: "image" },
    include: itemCardInclude,
    orderBy: { updatedAt: "desc" },
  });

  const items = raw.map(toCardData);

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
          action={null}
        />
      ) : (
        <ImagesMasonry items={items} />
      )}
    </PageShell>
  );
}
