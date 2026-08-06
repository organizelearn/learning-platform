import { Tag as TagIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { PageHeader, PageShell } from "@/components/page-header";
import { ItemsView } from "@/components/items/items-view";
import { toCardData } from "@/components/items/to-card-data";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import { EmptyState } from "@/components/empty-state";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const decodedName = decodeURIComponent(name);
  return { title: `Thẻ: ${decodedName} · Study Hub` };
}

export const dynamic = "force-dynamic";

export default async function TagPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const decodedName = decodeURIComponent(name);

  let items: any[] = [];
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
      <div className="flex items-center gap-3 mb-8">
        <div 
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${tagColor}22`, color: tagColor }}
        >
          <TagIcon className="h-5 w-5" />
        </div>
        <PageHeader title={decodedName} count={items.length} />
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={TagIcon}
          title="Thẻ này chưa có mục nào"
          hint="Thêm thẻ này vào tài liệu, video hoặc sách để phân loại."
          action={null}
        />
      ) : (
        <ItemsView items={items} storageKey={`study-hub:view:tag:${decodedName}`} />
      )}
    </PageShell>
  );
}
