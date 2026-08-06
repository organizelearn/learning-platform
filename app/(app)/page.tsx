import { Sparkles } from "lucide-react";
import { PageShell } from "@/components/page-header";
import { QuickAdd } from "@/components/items/quick-add";
import { ItemListRow } from "@/components/items/item-list-row";
import { StatsRow } from "@/components/stats-row";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import { toCardData } from "@/components/items/to-card-data";
import type { ItemCardData } from "@/components/items/item-card";

export const dynamic = "force-dynamic";

const DEMO_PROGRESS: ItemCardData[] = [
  {
    id: "demo-doc-1",
    type: "document",
    title: "Tài liệu kiến trúc hệ thống (PDF Demo)",
    description: "Tài liệu kỹ thuật tổng quan về thiết kế ứng dụng web hiện đại và tối ưu hiệu năng.",
    favorite: true,
    enrichStatus: "done",
    progressCurrent: 3,
    progressTotal: 14,
    noteCount: 2,
    tags: [{ id: "t1", name: "Kiến trúc", color: "#0e6b57" }],
  },
  {
    id: "demo-video-1",
    type: "video",
    title: "Khóa học React 19 & Next.js App Router (Video Demo)",
    description: "Hướng dẫn thực chiến các khái niệm quan trọng: Server Components, Server Actions.",
    thumbnailUrl: "https://img.youtube.com/vi/rfscVS0vtbw/maxresdefault.jpg",
    favorite: true,
    enrichStatus: "done",
    progressCurrent: 120,
    progressTotal: 600,
    noteCount: 1,
    tags: [{ id: "t2", name: "Lập trình", color: "#0e6b57" }],
  },
  {
    id: "demo-book-1",
    type: "book",
    title: "Thiết Kế Hệ Thống Phân Tán (Book Demo)",
    description: "Cuốn sách kinh điển về lưu trữ, xử lý và thiết kế các hệ thống dữ liệu quy mô lớn.",
    thumbnailUrl: "https://m.media-amazon.com/images/I/91N-nNIn2iL._AC_UF1000,1000_QL80_.jpg",
    favorite: true,
    enrichStatus: "done",
    progressCurrent: 145,
    progressTotal: 320,
    noteCount: 2,
    tags: [{ id: "t3", name: "Công nghệ", color: "#176b3f" }],
  },
];

export default async function TodayPage() {
  let progressItems = DEMO_PROGRESS;
  let recentItems: ItemCardData[] = [];

  try {
    const db = getDb();
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const inProgress = await db.item.findMany({
      where: {
        lastOpenedAt: { gte: thirtyDaysAgo },
        progressCurrent: { gt: 0 },
      },
      include: itemCardInclude,
      orderBy: { lastOpenedAt: "desc" },
      take: 20,
    });

    const recent = await db.item.findMany({
      where: {
        OR: [{ lastOpenedAt: null }, { progressCurrent: null }],
      },
      include: itemCardInclude,
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    const realProgress = inProgress.map(toCardData);
    const realRecent = recent.map(toCardData);

    if (realProgress.length > 0 || realRecent.length > 0) {
      progressItems = realProgress;
      recentItems = realRecent;
    }
  } catch {
    // Fallback to demo items when DB is offline
  }

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Chào buổi sáng" : hour < 18 ? "Chào buổi chiều" : "Chào buổi tối";

  return (
    <PageShell>
      <header className="mb-8">
        <h1 className="text-greet font-display font-bold tracking-tight">{greeting} 👋</h1>
        <p className="mt-1.5 text-ui text-muted-foreground">
          {progressItems.length + recentItems.length} mục đang chờ bạn.
        </p>
      </header>

      <StatsRow />

      <QuickAdd className="mb-8" />

      <div className="space-y-8">
        {progressItems.length > 0 && (
          <section>
            <h2 className="mb-3 text-section font-display font-semibold">Đang đọc / xem</h2>
            <div className="flex flex-col gap-2">
              {progressItems.map((item) => (
                <ItemListRow key={item.id} {...item} />
              ))}
            </div>
          </section>
        )}

        {recentItems.length > 0 && (
          <section>
            <h2 className="mb-3 text-section font-display font-semibold">Mới thêm</h2>
            <div className="flex flex-col gap-2">
              {recentItems.map((item) => (
                <ItemListRow key={item.id} {...item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </PageShell>
  );
}
