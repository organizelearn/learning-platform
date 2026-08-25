"use client";

import Link from "next/link";
import Image from "next/image";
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
import { Badge } from "@/components/ui/badge";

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

type Props = {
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
  inTrash?: boolean;
};

export function ItemListRow({
  id,
  type,
  title,
  description,
  thumbnailUrl,
  favorite,
  enrichStatus,
  progressCurrent,
  progressTotal,
  noteCount,
  tags,
  inTrash = false,
}: Props) {
  const Icon = TYPE_ICON[type];
  const href = `${TYPE_HREF[type]}/${id}`;

  const progress =
    progressTotal && progressCurrent != null
      ? Math.min(1, progressCurrent / progressTotal)
      : null;
  const railFill = progress !== null ? `${Math.round(progress * 100)}%` : "0%";
  const hasProgress = progress !== null && progress > 0;

  return (
    <article
      className={cn(
        "group relative flex items-center gap-3.5 rounded-xl border border-border/80 bg-card px-3.5 py-2.5 transition-all duration-150 hover:shadow-md hover:border-border",
        hasProgress && "pl-4"
      )}
    >
      {/* Progress rail on left border */}
      {hasProgress && (
        <span
          className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-progress"
          aria-hidden="true"
        />
      )}

      {/* Thumbnail / icon */}
      <Link
        href={href}
        className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-muted flex items-center justify-center border border-border/40 shadow-2xs"
        tabIndex={-1}
        aria-hidden="true"
      >
        {thumbnailUrl ? (
          <Image src={thumbnailUrl} alt="" fill sizes="40px" className="object-cover" />
        ) : enrichStatus === "pending" ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground/50" />
        ) : enrichStatus === "failed" ? (
          <AlertCircle className="size-4 text-destructive/60" />
        ) : (
          <Icon className="size-4 text-muted-foreground/70" strokeWidth={1.5} />
        )}
      </Link>

      {/* Main content */}
      <Link href={href} className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {favorite && (
            <Star className="size-3.5 shrink-0 fill-progress text-progress" aria-label="Yêu thích" />
          )}
          <span className="truncate text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
            {title}
          </span>
          <Badge variant="outline" className="hidden sm:inline-flex text-[10px] px-1.5 py-0 h-4 shrink-0">
            {TYPE_LABEL[type]}
          </Badge>
        </div>
        {description && (
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
            {description}
          </p>
        )}
      </Link>

      {/* Tags */}
      <div className="hidden items-center gap-1.5 md:flex shrink-0">
        {tags.slice(0, 2).map((tag) => {
          const tagStyle = getTagStyle(tag.color);
          return (
            <span
              key={tag.id}
              className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", tagStyle.className)}
              style={tagStyle.style}
            >
              {tag.name}
            </span>
          );
        })}
      </div>

      {/* Progress + note count */}
      <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
        {hasProgress && (
          <span className="tabular text-progress-text font-semibold">
            {Math.round(progress! * 100)}%
          </span>
        )}
        {noteCount > 0 && (
          <span className="flex items-center gap-1">
            <MessageSquare className="size-3" />
            <span>{noteCount}</span>
          </span>
        )}
      </div>

      {/* Menu */}
      <ItemMenu id={id} type={type} favorite={favorite} inTrash={inTrash} title={title} />
    </article>
  );
}
