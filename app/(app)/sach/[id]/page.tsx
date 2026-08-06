import { getDb } from "@/lib/db";
import { itemDetailInclude } from "@/lib/queries";
import { BookDetail } from "@/components/detail/book-detail";
import { DetailSidebar } from "@/components/detail/detail-sidebar";
import { DetailBack } from "@/components/detail/detail-back";

export const dynamic = "force-dynamic";

const DEMO_BOOK = {
  id: "demo-book-1",
  type: "book" as const,
  title: "Thiết Kế Hệ Thống Phân Tán (Book Demo)",
  description: "Cuốn sách kinh điển về lưu trữ, xử lý và thiết kế các hệ thống dữ liệu quy mô lớn của Martin Kleppmann." as string | null,
  thumbnailUrl: "https://m.media-amazon.com/images/I/91N-nNIn2iL._AC_UF1000,1000_QL80_." as string | null,
  progressCurrent: 145,
  progressTotal: 320,
  favorite: true,
  createdAt: new Date(),
  tags: [{ tagId: "t3", tag: { name: "Công nghệ", color: "#176b3f" } }],
  notes: [
    { id: "nb1", contentText: "Chương 5: Replication — Leader vs Leaderless.", createdAt: new Date() },
    { id: "nb2", contentText: "Bắt đầu đọc phần 2 về Distributed Data.", createdAt: new Date() },
  ],
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const item = await getDb().item.findUnique({ where: { id }, select: { title: true } });
    if (item) return { title: `${item.title} · Study Hub` };
  } catch {}
  return { title: `${DEMO_BOOK.title} · Study Hub` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let itemData = DEMO_BOOK;

  try {
    const item = await getDb().item.findUnique({
      where: { id },
      include: itemDetailInclude,
    });

    if (item && item.type === "book") {
      itemData = {
        id: item.id,
        type: "book" as const,
        title: item.title,
        description: item.description ?? null,
        thumbnailUrl: item.thumbnailUrl ?? DEMO_BOOK.thumbnailUrl,
        progressCurrent: item.progressCurrent ?? 0,
        progressTotal: item.progressTotal ?? 0,
        favorite: item.favorite,
        createdAt: item.createdAt,
        tags: item.tags,
        notes: item.notes,
      };
    }
  } catch {
    // Fallback to demo book when DB is offline
  }

  const tags = itemData.tags.map((t) => ({
    id: t.tagId,
    name: t.tag.name,
    color: t.tag.color,
  }));

  const notes = itemData.notes.map((n) => ({
    id: n.id,
    contentText: n.contentText,
    createdAt: n.createdAt,
  }));

  const titleStr: string = String(itemData.title || "Sách");

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-6 md:px-8 md:py-8 flex flex-col gap-4">
      <DetailBack type="book" title={titleStr} />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <BookDetail
          itemId={itemData.id}
          title={titleStr}
          description={itemData.description}
          thumbnailUrl={itemData.thumbnailUrl ?? null}
          progressCurrent={itemData.progressCurrent}
          progressTotal={itemData.progressTotal}
        />

        <DetailSidebar
          itemId={itemData.id}
          type="book"
          title={titleStr}
          description={itemData.description}
          favorite={itemData.favorite}
          tags={tags}
          notes={notes}
          createdAt={itemData.createdAt}
        />
      </div>
    </div>
  );
}
