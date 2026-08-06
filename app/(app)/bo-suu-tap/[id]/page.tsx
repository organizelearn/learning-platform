import { notFound } from "next/navigation";
import { Layers } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ItemsView } from "@/components/items/items-view";
import { toCardData } from "@/components/items/to-card-data";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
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
      <div className="flex items-center gap-2 mb-6">
        <Link
          href="/bo-suu-tap"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-meta text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          <span>Bộ sưu tập</span>
        </Link>
        <span className="text-muted-foreground/40 text-meta">/</span>
        <span className="text-meta text-foreground truncate max-w-[40ch]">{col.name}</span>
      </div>

      <header className="mb-6 flex flex-col gap-2">
        <h1 className="text-page font-display font-bold">{col.name}</h1>
        {col.description && (
          <p className="text-ui text-muted-foreground max-w-3xl">{col.description}</p>
        )}
        <div className="text-meta text-muted-foreground mt-1 tabular">
          {items.length} mục
        </div>
      </header>

      {items.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Bộ sưu tập trống"
          hint="Bạn chưa thêm mục nào vào bộ sưu tập này."
          action={
            <Button asChild>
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
