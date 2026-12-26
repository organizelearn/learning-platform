"use client";

import { useState } from "react";
import { BookOpen, FileText, ImageIcon, NotebookPen, PlayCircle, Workflow } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Card } from "./card";

export const icons = { document: FileText, video: PlayCircle, book: BookOpen, board: Workflow, image: ImageIcon, note: NotebookPen };

/** Covers come from other sites or the private file route, so neither goes through the Next image proxy. */
export function Thumb({ item, className }: { item: Pick<Card, "type" | "thumb">; className?: string }) {
  const [broken, setBroken] = useState(false);
  const Icon = icons[item.type];
  if (!item.thumb || broken)
    return (
      <span className={cn("grid place-items-center bg-accent text-accent-foreground", className)}>
        <Icon className="size-8" strokeWidth={1.25} />
      </span>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)}
      className={cn("object-cover", className)} />
  );
}
