"use client";

import Image from "next/image";
import Link from "next/link";
import {
  BookOpen,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  PlayCircle,
  Star,
  Workflow,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ItemMenu } from "./item-menu";
import type { ItemType, EnrichStatus } from "@/lib/generated/prisma/enums";

const TYPE_ICON: Record<ItemType, React.ElementType> = {
  document: FileText,
  video: PlayCircle,
  image: ImageIcon,
  book: BookOpen,
  note: MessageSquare,
  board: Workflow,
};

const TYPE_HREF: Record<ItemType, string> = {
  document: "/tai-lieu",
  video: "/video",
  image: "/hinh-anh",
  book: "/sach",
  note: "/tai-lieu", // notes don't have their own route yet
  board: "/canvas",
};

/** Gradient background for placeholder thumbnails — one per content type. */
const TYPE_GRADIENT: Record<ItemType, string> = {
  document: "from-indigo-500/25 via-blue-400/15 to-blue-300/10",
  video:    "from-red-500/25 via-orange-400/15 to-amber-300/10",
  book:     "from-amber-500/25 via-yellow-400/15 to-lime-300/10",
  image:    "from-teal-500/25 via-cyan-400/15 to-sky-300/10",
  note:     "from-violet-500/25 via-purple-400/15 to-fuchsia-300/10",
  board:    "from-purple-500/25 via-violet-400/15 to-indigo-300/10",
};

/** Icon color in placeholder — matches gradient tone. */
const TYPE_ICON_COLOR: Record<ItemType, string> = {
  document: "text-indigo-500/60",
  video:    "text-red-500/60",
  book:     "text-amber-500/60",
  image:    "text-teal-500/60",
  note:     "text-violet-500/60",
  board:    "text-purple-500/60",
};

export type ItemCardData = {
  id: string;
  type: ItemType;
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  favorite: boolean;
  enrichStatus: EnrichStatus;
  progressCurrent?: number | null;
  progressTotal?: number | null;
  noteCount: number;
  tags: { id: string; name: string; color: string }[];
};

export function ItemCard({ item }: { item: ItemCardData }) {
  const Icon = TYPE_ICON[item.type];
  const href = `${TYPE_HREF[item.type]}/${item.id}`;

  const progress =
    item.progressTotal && item.progressCurrent != null
      ? Math.min(1, item.progressCurrent / item.progressTotal)
      : null;

  const railFill = progress !== null ? `${Math.round(progress * 100)}%` : "0%";
  const hasProgress = progress !== null && progress > 0;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-all duration-200 hover:shadow-lg hover:scale-[1.015] hover:-translate-y-0.5">
      {/* Progress edge rail */}
      {hasProgress && (
        <span
          className="rail-edge absolute inset-0 rounded-xl pointer-events-none z-10"
          style={{ "--rail-fill": railFill } as React.CSSProperties}
          aria-hidden="true"
        />
      )}

      {/* Thumbnail / placeholder */}
      <Link href={href} className="relative block aspect-video w-full overflow-hidden">
        {item.thumbnailUrl ? (
          <Image
            src={item.thumbnailUrl}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className={cn(
              "flex h-full items-center justify-center bg-gradient-to-br",
              TYPE_GRADIENT[item.type]
            )}
          >
            {item.enrichStatus === "pending" ? (
              <Loader2 className="size-8 animate-spin text-muted-foreground/50" />
            ) : item.enrichStatus === "failed" ? (
              <AlertCircle className="size-7 text-destructive/60" />
            ) : (
              <Icon
                className={cn(
                  "size-9 transition-transform duration-300 group-hover:scale-110",
                  TYPE_ICON_COLOR[item.type]
                )}
                strokeWidth={1.25}
              />
            )}
          </div>
        )}

        {/* Favorite star */}
        {item.favorite && (
          <span className="absolute right-2 top-2 rounded-full bg-card/90 p-1 backdrop-blur-sm shadow-sm">
            <Star className="size-3.5 fill-progress text-progress" />
          </span>
        )}
      </Link>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <Link href={href} className="flex-1">
          <h3 className="line-clamp-2 text-ui font-medium leading-snug text-foreground">
            {item.title}
          </h3>
          {item.description && (
            <p className="mt-1 line-clamp-2 text-meta text-muted-foreground">
              {item.description}
            </p>
          )}
        </Link>

        {/* Tags */}
        {item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.tags.slice(0, 3).map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-utility"
                style={{ background: `${tag.color}22`, color: tag.color }}
              >
                <span
                  className="size-1.5 rounded-full"
                  style={{ background: tag.color }}
                  aria-hidden="true"
                />
                {tag.name}
              </span>
            ))}
            {item.tags.length > 3 && (
              <span className="rounded-full px-2 py-0.5 text-utility text-muted-foreground bg-muted">
                +{item.tags.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Footer: progress text + note count + menu */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-utility text-muted-foreground">
            {progress !== null && progress > 0 && (
              <span className="tabular text-progress-text font-medium">
                {Math.round(progress * 100)}%
              </span>
            )}
            {item.noteCount > 0 && (
              <span className="flex items-center gap-0.5">
                <MessageSquare className="size-3" />
                {item.noteCount}
              </span>
            )}
          </div>
          <ItemMenu
            id={item.id}
            type={item.type}
            favorite={item.favorite}
            inTrash={false}
            title={item.title}
          />
        </div>
      </div>
    </article>
  );
}

// Skeleton for loading state
export function ItemCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="aspect-video w-full animate-pulse bg-muted" />
      <div className="flex flex-col gap-2 p-3">
        <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
