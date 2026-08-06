import { Layers, Plus } from "lucide-react";
import Link from "next/link";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/db";
import { ItemsView } from "@/components/items/items-view";
import { toCardData } from "@/components/items/to-card-data";
import { itemCardInclude } from "@/lib/queries";
import { CreateCollectionDialog } from "@/components/collections/create-collection-dialog";

export const metadata = { title: "Bộ sưu tập · Study Hub" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const db = getDb();
  let collections: any[] = [];

  try {
    collections = await db.collection.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        items: {
          include: { item: { include: itemCardInclude } },
          orderBy: { order: "asc" },
          take: 4,
        },
        _count: { select: { items: { where: { item: { deletedAt: null } } } } },
      },
    });
  } catch {
    // Fallback when DB is offline
  }

  return (
    <PageShell>
      <PageHeader title="Bộ sưu tập" count={collections.length}>
        <CreateCollectionDialog />
      </PageHeader>

      {collections.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Chưa có bộ sưu tập nào"
          hint="Gom tài liệu, video và sách của một môn vào một chỗ."
          action={<CreateCollectionDialog trigger={<Button>Tạo bộ sưu tập</Button>} />}
        />
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((col: any) => {
            const previews = col.items.slice(0, 4).map((ci: any) => ci.item);
            return (
              <Link
                key={col.id}
                href={`/bo-suu-tap/${col.id}`}
                className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md"
              >
                {/* 2×2 thumbnail grid */}
                <div className="grid grid-cols-2 gap-1 overflow-hidden rounded-lg">
                  {previews.length > 0
                    ? previews.map((item: any) => (
                        <div
                          key={item.id}
                          className="aspect-video bg-muted overflow-hidden"
                        >
                          {item.thumbnailUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.thumbnailUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-muted-foreground/30 text-utility">
                              {item.title.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                        </div>
                      ))
                    : Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="aspect-video bg-muted" />
                      ))}
                </div>

                <div>
                  <h3 className="truncate font-medium text-ui">{col.name}</h3>
                  <p className="mt-0.5 text-utility text-muted-foreground">
                    {col._count.items} mục
                  </p>
                  {col.description && (
                    <p className="mt-1 line-clamp-2 text-meta text-muted-foreground">
                      {col.description}
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}
