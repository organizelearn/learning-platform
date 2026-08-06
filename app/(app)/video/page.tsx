import { PageHeader, PageShell } from "@/components/page-header";
import { QuickAdd } from "@/components/items/quick-add";
import { ItemsView } from "@/components/items/items-view";
import { toCardData } from "@/components/items/to-card-data";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import type { ItemCardData } from "@/components/items/item-card";

export const metadata = { title: "Video · Study Hub" };
export const dynamic = "force-dynamic";

const DEMO_ITEMS: ItemCardData[] = [
  {
    id: "demo-video-1",
    type: "video",
    title: "Khóa học React 19 & Next.js App Router (Video Demo)",
    description: "Hướng dẫn thực chiến các khái niệm quan trọng: Server Components, Server Actions và caching.",
    thumbnailUrl: "https://img.youtube.com/vi/rfscVS0vtbw/maxresdefault.jpg",
    favorite: true,
    enrichStatus: "done",
    progressCurrent: 120,
    progressTotal: 600,
    noteCount: 1,
    tags: [{ id: "t2", name: "Lập trình", color: "#0e6b57" }],
  },
];

export default async function Page() {
  let items = DEMO_ITEMS;

  try {
    const db = getDb();
    const raw = await db.item.findMany({
      where: { type: "video" },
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
      <PageHeader title="Video" count={items.length} />
      <QuickAdd
        placeholder="Dán liên kết YouTube, Vimeo…"
        className="mb-6"
      />
      <ItemsView items={items} storageKey="study-hub:view:video" />
    </PageShell>
  );
}
