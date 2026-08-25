import { Tag as TagIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { PageHeader, PageShell } from "@/components/page-header";
import { ItemsView } from "@/components/items/items-view";
import { toCardData } from "@/components/items/to-card-data";
import type { ItemCardData } from "@/components/items/item-card";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const decodedName = decodeURIComponent(name);
  return { title: `Thẻ: ${decodedName} · Study Hub` };
}

export const dynamic = "force-dynamic";

export default async function TagPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const decodedName = decodeURIComponent(name);

  let items: ItemCardData[] = [];
  let tagColor = "#666";

  try {
    const db = getDb();
    
    // Check if tag exists
    const tag = await db.tag.findUnique({
      where: { name: decodedName },
    });
    
    if (!tag) {
      return notFound();
    }
    
    tagColor = tag.color;

    // Fetch items with this tag
    const raw = await db.item.findMany({
      where: {
        tags: { some: { tagId: tag.id } },
        deletedAt: null,
      },
      include: itemCardInclude,
      orderBy: { updatedAt: "desc" },
    });

    items = raw.map(toCardData);
  } catch {
    // Fallback when DB is offline
  }

  return (
    <PageShell>
      <PageHeader
        title={`#${decodedName}`}
        description={`Tất cả các tài liệu, sách, video gắn thẻ #${decodedName}`}
        count={items.length}
        breadcrumbs={[
          { label: "Trang chủ", href: "/" },
          { label: `Thẻ #${decodedName}` },
        ]}
      />

      {items.length === 0 ? (
        <EmptyState
          icon={TagIcon}
          title="Thẻ này chưa có mục nào"
          hint="Thêm thẻ này vào tài liệu, video hoặc sách từ trang chi tiết để phân loại."
        />
      ) : (
        <ItemsView items={items} storageKey={`study-hub:view:tag:${decodedName}`} />
      )}
    </PageShell>
  );
}
