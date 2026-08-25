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
import { cn, getTagStyle } from "@/lib/utils";
import { ItemMenu } from "./item-menu";
import type { ItemType, EnrichStatus } from "@/lib/generated/prisma/enums";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

const TYPE_ICON: Record<ItemType, React.ElementType> = {
  document: FileText,
  video: PlayCircle,
  image: ImageIcon,
  book: BookOpen,
  note: MessageSquare,
  board: Workflow,
};

const TYPE_LABEL: Record<ItemType, string> = {
  document: "Tài liệu",
  video: "Video",
  image: "Hình ảnh",
  book: "Sách",
  note: "Ghi chú",
  board: "Canvas",
};

const TYPE_HREF: Record<ItemType, string> = {
  document: "/tai-lieu",
  video: "/video",
  image: "/hinh-anh",
  book: "/sach",
  note: "/tai-lieu",
  board: "/canvas",
};

const TYPE_GRADIENT: Record<ItemType, string> = {
  document: "from-indigo-500/20 via-blue-400/10 to-transparent",
  video:    "from-red-500/20 via-orange-400/10 to-transparent",
  book:     "from-amber-500/20 via-yellow-400/10 to-transparent",
  image:    "from-teal-500/20 via-cyan-400/10 to-transparent",
  note:     "from-violet-500/20 via-purple-400/10 to-transparent",
  board:    "from-purple-500/20 via-violet-400/10 to-transparent",
};

const TYPE_ICON_COLOR: Record<ItemType, string> = {
  document: "text-indigo-500/70",
  video:    "text-red-500/70",
  book:     "text-amber-500/70",
  image:    "text-teal-500/70",
  note:     "text-violet-500/70",
  board:    "text-purple-500/70",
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

  const pct = progress !== null ? Math.round(progress * 100) : 0;
  const hasProgress = progress !== null && progress > 0;

  return (
    <Card className="group relative flex flex-col overflow-hidden rounded-2xl border-border/80 bg-card transition-all duration-200 hover:shadow-lg hover:border-border hover:-translate-y-1">
      {/* Thumbnail / Header */}
      <Link href={href} className="relative block aspect-video w-full overflow-hidden bg-muted">
        {item.thumbnailUrl ? (
          <Image
            src={item.thumbnailUrl}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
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
                  "size-10 transition-transform duration-300 group-hover:scale-110",
                  TYPE_ICON_COLOR[item.type]
                )}
                strokeWidth={1.3}
              />
            )}
          </div>
        )}

        {/* Type Badge */}
        <div className="absolute left-2.5 top-2.5 z-10">
          <Badge variant="secondary" className="bg-card/90 backdrop-blur-md text-[10px] font-medium px-2 py-0.5 shadow-xs border border-border/40">
            {TYPE_LABEL[item.type]}
          </Badge>
        </div>

        {/* Favorite star */}
        {item.favorite && (
          <span className="absolute right-2.5 top-2.5 rounded-full bg-card/90 p-1.5 backdrop-blur-md shadow-xs z-10">
            <Star className="size-3.5 fill-progress text-progress" />
          </span>
        )}

        {/* Progress bar overlay at bottom of thumbnail */}
        {hasProgress && (
          <div className="absolute inset-x-0 bottom-0 z-10">
            <div className="h-1.5 w-full bg-background/60 backdrop-blur-xs">
              <div
                className="h-full bg-progress transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}
      </Link>

      {/* Body */}
      <CardContent className="flex flex-1 flex-col gap-2.5 p-3.5">
        <Link href={href} className="flex-1 group/title">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover/title:text-primary transition-colors">
            {item.title}
          </h3>
          {item.description && (
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground leading-relaxed">
              {item.description}
            </p>
          )}
        </Link>

        {/* Tags */}
        {item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.tags.slice(0, 3).map((tag) => {
              const tagStyle = getTagStyle(tag.color);
              return (
                <span
                  key={tag.id}
                  className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", tagStyle.className)}
                  style={tagStyle.style}
                >
                  <span
                    className="size-1.5 rounded-full"
                    style={tagStyle.dotStyle}
                    aria-hidden="true"
                  />
                  {tag.name}
                </span>
              );
            })}
            {item.tags.length > 3 && (
              <span className="rounded-full px-1.5 py-0.5 text-[10px] text-muted-foreground bg-muted font-medium">
                +{item.tags.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Footer: progress text + note count + menu */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/40">
          <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
            {hasProgress && (
              <span className="tabular text-progress-text font-semibold">
                {pct}%
              </span>
            )}
            {item.noteCount > 0 && (
              <span className="flex items-center gap-1">
                <MessageSquare className="size-3" />
                <span>{item.noteCount}</span>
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
      </CardContent>
    </Card>
  );
}

// Skeleton for loading state
export function ItemCardSkeleton() {
  return (
    <Card className="flex flex-col overflow-hidden rounded-2xl border-border/80 bg-card">
      <div className="aspect-video w-full animate-pulse bg-muted" />
      <CardContent className="flex flex-col gap-2.5 p-3.5">
        <div className="h-4 w-3/4 animate-pulse rounded-md bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded-md bg-muted" />
      </CardContent>
    </Card>
  );
}
