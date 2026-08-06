import { getDb } from "@/lib/db";
import { itemDetailInclude } from "@/lib/queries";
import { storage } from "@/lib/storage";
import { DocumentDetailShell } from "@/components/detail/document-detail-shell";
import { DetailSidebar } from "@/components/detail/detail-sidebar";
import { DetailBack } from "@/components/detail/detail-back";

export const dynamic = "force-dynamic";

const DEMO_DOC = {
  id: "demo-doc-1",
  type: "document" as const,
  title: "Tài liệu kiến trúc hệ thống (PDF Demo)",
  description: "Tài liệu kỹ thuật tổng quan về thiết kế ứng dụng web hiện đại và tối ưu hiệu năng." as string | null,
  fileUrl: "https://raw.githubusercontent.com/mozilla/pdf.js/ba2edeae/web/compressed.tracemonkey-pldi-09.pdf" as string | null,
  progressCurrent: 3,
  progressTotal: 14 as number | null,
  favorite: true,
  createdAt: new Date(),
  tags: [{ tagId: "t1", tag: { name: "Kiến trúc", color: "#0e6b57" } }],
  notes: [
    { id: "n1", contentText: "Cần chú ý chương 2 về tối ưu luồng dữ liệu.", createdAt: new Date() },
    { id: "n2", contentText: "Đã hoàn thành đọc phần giới thiệu.", createdAt: new Date() },
  ],
};

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const item = await getDb().item.findUnique({ where: { id }, select: { title: true } });
    if (item) return { title: `${item.title} · Study Hub` };
  } catch {}
  return { title: `${DEMO_DOC.title} · Study Hub` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let itemData = DEMO_DOC;

  try {
    const item = await getDb().item.findUnique({
      where: { id },
      include: itemDetailInclude,
    });

    if (item && item.type === "document") {
      let fileUrl: string | null = null;
      if (item.storageKey) {
        const readUrl = await storage().createReadUrl(item.storageKey, 3600);
        fileUrl = readUrl ?? `/api/files/${item.id}`;
      } else if (item.url) {
        fileUrl = item.url;
      }
      itemData = {
        id: item.id,
        type: "document" as const,
        title: item.title,
        description: item.description ?? null,
        fileUrl: fileUrl ?? DEMO_DOC.fileUrl,
        progressCurrent: item.progressCurrent ?? 1,
        progressTotal: item.progressTotal ?? null,
        favorite: item.favorite,
        createdAt: item.createdAt,
        tags: item.tags,
        notes: item.notes,
      };
    }
  } catch {
    // Fallback to demo doc when DB is offline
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

  const titleStr: string = String(itemData.title || "Tài liệu");

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-6 md:px-8 md:py-8 flex flex-col gap-4 min-h-0">
      <DetailBack type="document" title={titleStr} />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 flex-1 min-h-0">
        <DocumentDetailShell
          itemId={itemData.id}
          title={titleStr}
          fileUrl={itemData.fileUrl ?? null}
          progressCurrent={itemData.progressCurrent ?? 1}
          progressTotal={itemData.progressTotal ?? null}
        />

        <DetailSidebar
          itemId={itemData.id}
          type="document"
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
