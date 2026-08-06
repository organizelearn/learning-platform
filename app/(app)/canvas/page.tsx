import { Workflow } from "lucide-react";
import Link from "next/link";
import { PageHeader, PageShell } from "@/components/page-header";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import { toCardData } from "@/components/items/to-card-data";
import { ItemMenu } from "@/components/items/item-menu";
import { Button } from "@/components/ui/button";
import { createBoardAction } from "@/app/actions/items";
import { EmptyState } from "@/components/empty-state";
import type { ItemCardData } from "@/components/items/item-card";

export const metadata = { title: "Canvas · Study Hub" };
export const dynamic = "force-dynamic";

const DEMO_ITEMS: ItemCardData[] = [
  {
    id: "demo-board-1",
    type: "board",
    title: "Sơ đồ tư duy kiến trúc (Canvas Demo)",
    description: "Flowchart kết nối các thành phần API Gateway, Auth Service và PostgreSQL.",
    favorite: true,
    enrichStatus: "done",
    noteCount: 0,
    tags: [{ id: "t1", name: "Kiến trúc", color: "#0e6b57" }],
  },
];

export default async function Page() {
  let items = DEMO_ITEMS;

  try {
    const db = getDb();
    const raw = await db.item.findMany({
      where: { type: "board" },
      include: itemCardInclude,
      orderBy: { updatedAt: "desc" },
    });

    const realItems = raw.map(toCardData);
    if (realItems.length > 0) items = realItems;
  } catch {
    // Fallback when DB offline
  }

  return (
    <PageShell>
      <PageHeader title="Canvas" count={items.length}>
        <form action={createBoardAction}>
          <Button type="submit" size="sm" id="canvas-new-btn">
            Tạo canvas mới
          </Button>
        </form>
      </PageHeader>

      {items.length === 0 ? (
        <EmptyState
          icon={Workflow}
          title="Chưa có canvas nào"
          hint="Tạo canvas để vẽ sơ đồ tư duy hoặc flowchart."
          action={
            <form action={createBoardAction}>
              <Button type="submit">Tạo canvas mới</Button>
            </form>
          }
        />
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="group relative flex flex-col gap-3 rounded-xl border border-border bg-card p-5 transition-shadow hover:shadow-md"
            >
              <Link href={`/canvas/${item.id}`} className="flex-1">
                <div className="flex items-center gap-2">
                  <Workflow className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                  <h3 className="truncate text-ui font-medium">{item.title}</h3>
                </div>
                {item.description && (
                  <p className="mt-1 line-clamp-2 text-meta text-muted-foreground">
                    {item.description}
                  </p>
                )}
              </Link>
              <div className="flex items-center justify-between">
                {item.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag.id}
                    className="rounded-full px-2 py-0.5 text-utility font-medium"
                    style={{ background: `${tag.color}22`, color: tag.color }}
                  >
                    {tag.name}
                  </span>
                ))}
                <ItemMenu id={item.id} type="board" favorite={item.favorite} inTrash={false} title={item.title} />
              </div>
            </article>
          ))}
        </div>
      )}
    </PageShell>
  );
}
