import { requireSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { Sidebar } from "@/components/shell/sidebar";
import { BottomNav } from "@/components/shell/bottom-nav";
import { MobileQuickAddFab } from "@/components/items/mobile-quick-add-fab";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireSession();

  let tagChips = [
    { id: "demo-tag-1", name: "Lập trình", color: "#0e6b57", count: 4 },
    { id: "demo-tag-2", name: "Kiến trúc", color: "#b25e00", count: 2 },
    { id: "demo-tag-3", name: "Tiếng Anh", color: "#176b3f", count: 3 },
  ];

  try {
    const tags = await getDb().tag.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: { select: { items: { where: { item: { deletedAt: null } } } } },
      },
    });

    const mapped = tags
      .map((t) => ({ id: t.id, name: t.name, color: t.color, count: t._count.items }))
      .filter((t) => t.count > 0)
      .slice(0, 12);
    if (mapped.length > 0) tagChips = mapped;
  } catch {
    // Graceful fallback when DB is offline
  }

  return (
    <div className="flex min-h-dvh">
      <Sidebar tags={tagChips} />

      {/* Bottom padding clears the mobile tab bar. */}
      <main className="min-w-0 flex-1 pb-[76px] md:pb-0">{children}</main>

      <BottomNav addButton={<MobileQuickAddFab />} />
    </div>
  );
}
