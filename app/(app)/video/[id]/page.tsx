import { getDb } from "@/lib/db";
import { itemDetailInclude } from "@/lib/queries";
import { storage } from "@/lib/storage";
import { VideoDetail } from "@/components/detail/video-detail";
import { DetailSidebar } from "@/components/detail/detail-sidebar";
import { DetailBack } from "@/components/detail/detail-back";

export const dynamic = "force-dynamic";

const DEMO_VIDEO = {
  id: "demo-video-1",
  type: "video" as const,
  title: "Khóa học React 19 & Next.js App Router (Video Demo)",
  description: "Hướng dẫn thực chiến các khái niệm quan trọng: Server Components, Server Actions và caching." as string | null,
  url: "https://www.youtube.com/watch?v=rfscVS0vtbw",
  thumbnailUrl: "https://img.youtube.com/vi/rfscVS0vtbw/maxresdefault.jpg" as string | null,
  progressCurrent: 120,
  progressTotal: 600 as number | null,
  favorite: true,
  createdAt: new Date(),
  tags: [{ tagId: "t2", tag: { name: "Lập trình", color: "#0e6b57" } }],
  notes: [
    { id: "nv1", contentText: "Xem phần Server Component vs Client Component ở phút 02:00.", createdAt: new Date() },
  ],
};

function toYouTubeEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    let videoId: string | null = null;

    if (u.hostname === "youtu.be") {
      videoId = u.pathname.slice(1).split("?")[0];
    } else if (
      u.hostname === "www.youtube.com" ||
      u.hostname === "youtube.com" ||
      u.hostname === "m.youtube.com"
    ) {
      videoId = u.searchParams.get("v");
      if (!videoId && u.pathname.startsWith("/embed/")) {
        videoId = u.pathname.split("/embed/")[1];
      }
      if (!videoId && u.pathname.startsWith("/shorts/")) {
        videoId = u.pathname.split("/shorts/")[1];
      }
    }

    if (!videoId) return null;
    const params = new URLSearchParams({
      rel: "0",
      modestbranding: "1",
      enablejsapi: "1",
    });
    return `https://www.youtube.com/embed/${videoId}?${params}`;
  } catch {
    return null;
  }
}

function toVimeoEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === "vimeo.com" || u.hostname === "www.vimeo.com") {
      const id = u.pathname.slice(1);
      if (/^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }
    return null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const item = await getDb().item.findUnique({ where: { id }, select: { title: true } });
    if (item) return { title: `${item.title} · Study Hub` };
  } catch {}
  return { title: `${DEMO_VIDEO.title} · Study Hub` };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let itemData = DEMO_VIDEO;
  let embedUrl: string | null = toYouTubeEmbed(DEMO_VIDEO.url);
  let directUrl: string | null = null;

  try {
    const item = await getDb().item.findUnique({
      where: { id },
      include: itemDetailInclude,
    });

    if (item && item.type === "video") {
      if (item.url) {
        embedUrl = toYouTubeEmbed(item.url) ?? toVimeoEmbed(item.url);
        if (!embedUrl) directUrl = item.url;
      }
      if (item.storageKey && !embedUrl) {
        const readUrl = await storage().createReadUrl(item.storageKey, 3600);
        directUrl = readUrl ?? `/api/files/${item.id}`;
      }
      itemData = {
        id: item.id,
        type: "video" as const,
        title: item.title,
        url: item.url ?? DEMO_VIDEO.url,
        thumbnailUrl: item.thumbnailUrl ?? null,
        description: item.description ?? null,
        progressCurrent: item.progressCurrent ?? 0,
        progressTotal: item.progressTotal ?? null,
        favorite: item.favorite,
        createdAt: item.createdAt,
        tags: item.tags,
        notes: item.notes,
      };
    }
  } catch {
    // Fallback to demo video when DB is offline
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

  const titleStr: string = String(itemData.title || "Video");

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-6 md:px-8 md:py-8 flex flex-col gap-4">
      <DetailBack type="video" title={titleStr} />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <VideoDetail
          itemId={itemData.id}
          title={titleStr}
          thumbnailUrl={itemData.thumbnailUrl ?? null}
          description={itemData.description ?? null}
          embedUrl={embedUrl}
          directUrl={directUrl}
          progressCurrent={itemData.progressCurrent ?? 0}
          progressTotal={itemData.progressTotal ?? null}
        />

        <DetailSidebar
          itemId={itemData.id}
          type="video"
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
