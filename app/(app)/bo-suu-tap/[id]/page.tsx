import { notFound } from "next/navigation";
import { Layers, ArrowLeft } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ItemsView } from "@/components/items/items-view";
import { toCardData } from "@/components/items/to-card-data";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const col = await getDb().collection.findUnique({ where: { id }, select: { name: true } });
    if (col) return { title: `${col.name} · Bộ sưu tập` };
  } catch {}
  return { title: "Bộ sưu tập · Study Hub" };
}

export default async function CollectionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  
  let col = null;
  try {
    col = await db.collection.findUnique({
      where: { id, deletedAt: null },
      include: {
        items: {
          include: { item: { include: itemCardInclude } },
          orderBy: { order: "asc" },
        },
      },
    });
  } catch {
    // Fallback when DB is offline
  }

  if (!col) notFound();

  // Filter out soft-deleted items just in case
  const validItems = col.items.filter((ci) => ci.item.deletedAt === null);
  const items = validItems.map((ci) => toCardData(ci.item));

  return (
    <PageShell>
      <PageHeader
        title={col.name}
        description={col.description || undefined}
        count={items.length}
        breadcrumbs={[
          { label: "Bộ sưu tập", href: "/bo-suu-tap" },
          { label: col.name },
        ]}
      />

      {items.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Bộ sưu tập trống"
          hint="Bạn chưa thêm mục nào vào bộ sưu tập này. Hãy duyệt qua tài liệu để thêm vào."
          action={
            <Button asChild className="rounded-xl shadow-xs">
              <Link href="/tai-lieu">
                Duyệt tài liệu
              </Link>
            </Button>
          }
        />
      ) : (
        <ItemsView items={items} storageKey="study-hub:view:collection" />
      )}
    </PageShell>
  );
}
