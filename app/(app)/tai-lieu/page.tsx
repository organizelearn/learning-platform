import Link from "next/link";
import { PageHeader, PageShell } from "@/components/page-header";
import { QuickAdd } from "@/components/items/quick-add";
import { ItemsView } from "@/components/items/items-view";
import { toCardData } from "@/components/items/to-card-data";
import { getDb } from "@/lib/db";
import { itemCardInclude } from "@/lib/queries";
import type { ItemCardData } from "@/components/items/item-card";
import { EmptyState } from "@/components/empty-state";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Tài liệu · Study Hub" };
export const dynamic = "force-dynamic";

const DEMO_ITEMS: ItemCardData[] = [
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
];

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  let items = DEMO_ITEMS;
  const { type } = await searchParams;

  try {
    const db = getDb();
    const raw = await db.item.findMany({
      where: { 
        type: "document",
        mime: type === "pdf" ? "application/pdf" : 
              type === "word" ? { contains: "word" } : 
              type === "other" ? { notIn: ["application/pdf"] } : undefined
      },
      include: itemCardInclude,
      orderBy: { updatedAt: "desc" },
    });

    const realItems = raw.map(toCardData);
    if (realItems.length > 0) items = realItems;
  } catch {
    // Fallback to demo item when DB is offline
  }

  return (
    <PageShell>
      <PageHeader title="Tài liệu" count={items.length} />
      <QuickAdd
        placeholder="Dán liên kết PDF / bài viết, hoặc kéo tệp vào đây…"
        className="mb-6"
      />
      
      <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2 scrollbar-none">
        <Link 
          href="/tai-lieu" 
          className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${!type ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-secondary/80"}`}
        >
          Tất cả
        </Link>
        <Link 
          href="/tai-lieu?type=pdf" 
          className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${type === "pdf" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-secondary/80"}`}
        >
          PDF
        </Link>
        <Link 
          href="/tai-lieu?type=word" 
          className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${type === "word" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-secondary/80"}`}
        >
          Word
        </Link>
        <Link 
          href="/tai-lieu?type=other" 
          className={`px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${type === "other" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-secondary/80"}`}
        >
          Khác
        </Link>
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Chưa có tài liệu nào"
          hint="Thêm tài liệu đầu tiên để bắt đầu học."
          action={
            <Button asChild>
              <label htmlFor="quick-add-input" className="cursor-pointer">Thêm tài liệu</label>
            </Button>
          }
        />
      ) : (
        <ItemsView items={items} storageKey="study-hub:view:tai-lieu" />
      )}
    </PageShell>
  );
}
