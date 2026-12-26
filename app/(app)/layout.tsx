import { requireSession } from "@/lib/auth-guard";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isDemo } from "@/lib/study/access";
import { getDb } from "@/lib/db";
import { Sidebar } from "@/components/shell/sidebar";
import { BottomNav } from "@/components/shell/bottom-nav";
import { QuickAdd } from "@/components/quick-add";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (isDemo((await headers()).get("host"))) redirect("/hoc");
  await requireSession();

  const tags = await getDb().tag.findMany({
    orderBy: { name: "asc" },
    include: {
      // Nested counts need their own filter — the soft-delete extension does not
      // reach into relations.
      _count: { select: { items: { where: { item: { deletedAt: null } } } } },
    },
  });

  const tagChips = tags
    .map((t) => ({ id: t.id, name: t.name, color: t.color, count: t._count.items }))
    .filter((t) => t.count > 0)
    .slice(0, 12);

  return (
    <div className="flex min-h-dvh">
      <Sidebar tags={tagChips} />

      {/* Bottom padding clears the mobile tab bar. */}
      <main className="min-w-0 flex-1 pb-[76px] md:pb-0">{children}</main>

      <BottomNav addButton={<QuickAdd compact />} />
    </div>
  );
}
