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
        "resume-rail group flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 transition-shadow hover:shadow-sm",
        hasProgress && "pl-4"
      )}
      style={hasProgress ? ({ "--rail-fill": railFill } as React.CSSProperties) : undefined}
    >
      {/* Thumbnail / icon */}
      <Link
        href={href}
        className="relative size-10 shrink-0 overflow-hidden rounded-md bg-muted flex items-center justify-center"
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
          <Icon className="size-4 text-muted-foreground/50" strokeWidth={1.5} />
        )}
      </Link>

      {/* Main content */}
      <Link href={href} className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {favorite && (
            <Star className="size-3 shrink-0 fill-progress text-progress" aria-label="Yêu thích" />
          )}
          <span className="truncate text-ui font-medium text-foreground">{title}</span>
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-utility text-muted-foreground">
          <span className="shrink-0">{TYPE_LABEL[type]}</span>
          {description && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{description}</span>
            </>
          )}
        </div>
      </Link>

      {/* Tags */}
      <div className="hidden items-center gap-1 md:flex">
        {tags.slice(0, 2).map((tag) => (
          <span
            key={tag.id}
            className="rounded-full px-2 py-0.5 text-utility"
            style={{ background: `${tag.color}22`, color: tag.color }}
          >
            {tag.name}
          </span>
        ))}
      </div>

      {/* Progress + note count */}
      <div className="flex shrink-0 items-center gap-2 text-utility text-muted-foreground">
        {hasProgress && (
          <span className="tabular text-progress-text font-medium">
            {Math.round(progress! * 100)}%
          </span>
        )}
        {noteCount > 0 && (
          <span className="flex items-center gap-0.5">
            <MessageSquare className="size-3" />
            {noteCount}
          </span>
        )}
      </div>

      {/* Menu */}
      <ItemMenu id={id} type={type} favorite={favorite} inTrash={inTrash} title={title} />
    </article>
  );
}
