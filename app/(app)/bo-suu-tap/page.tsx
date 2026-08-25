import { Layers, FolderOpen } from "lucide-react";
import Link from "next/link";
import { PageHeader, PageShell } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import { CreateCollectionDialog } from "@/components/collections/create-collection-dialog";

export const metadata = { title: "Bộ sưu tập · Study Hub" };
export const dynamic = "force-dynamic";

type CollectionItemWithItem = {
  id: string;
  name: string;
  description: string | null;
  items: {
    item: {
      id: string;
      title: string;
      thumbnailUrl: string | null;
    };
  }[];
  _count: { items: number };
};

export default async function Page() {
  const db = getDb();
  let collections: CollectionItemWithItem[] = [];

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
      <PageHeader
        title="Bộ sưu tập"
        description="Gom nhóm các tài liệu, video, sách và ghi chú theo từng chủ đề hoặc môn học"
        count={collections.length}
      >
        <CreateCollectionDialog />
      </PageHeader>

      {collections.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="Chưa có bộ sưu tập nào"
          hint="Tạo bộ sưu tập để sắp xếp gọn gàng các tài liệu theo từng môn học hoặc dự án."
          action={<CreateCollectionDialog trigger={<Button className="rounded-xl">Tạo bộ sưu tập đầu tiên</Button>} />}
        />
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((col) => {
            const previews = col.items.slice(0, 4).map((ci) => ci.item);
            return (
              <Card
                key={col.id}
                className="group relative flex flex-col overflow-hidden rounded-2xl border-border/80 bg-card p-4 transition-all duration-200 hover:shadow-lg hover:border-border hover:-translate-y-1"
              >
                <Link href={`/bo-suu-tap/${col.id}`} className="flex-1 flex flex-col gap-3">
                  {/* 2×2 thumbnail grid */}
                  <div className="grid grid-cols-2 gap-1.5 overflow-hidden rounded-xl bg-muted/50 p-1 border border-border/40">
                    {previews.length > 0
                      ? previews.map((item) => (
                          <div
                            key={item.id}
                            className="aspect-video bg-muted overflow-hidden rounded-lg relative"
                          >
                            {item.thumbnailUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.thumbnailUrl}
                                alt=""
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-muted-foreground/40 text-xs font-bold uppercase">
                                {item.title.slice(0, 2)}
                              </div>
                            )}
                          </div>
                        ))
                      : Array.from({ length: 4 }).map((_, i) => (
                          <div key={i} className="aspect-video bg-muted/60 rounded-lg" />
                        ))}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-semibold text-base text-foreground group-hover:text-primary transition-colors truncate">
                        {col.name}
                      </h3>
                      <Badge variant="secondary" className="text-xs px-2 py-0 h-5 font-mono">
                        {col._count.items} mục
                      </Badge>
                    </div>
                    {col.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                        {col.description}
                      </p>
                    )}
                  </div>
                </Link>
              </Card>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}
