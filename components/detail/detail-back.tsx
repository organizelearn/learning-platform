"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { ItemType } from "@/lib/generated/prisma/enums";

const BACK_HREF: Record<ItemType, string> = {
  document: "/tai-lieu",
  video: "/video",
  image: "/hinh-anh",
  book: "/sach",
  note: "/tai-lieu",
  board: "/canvas",
};

const BACK_LABEL: Record<ItemType, string> = {
  document: "Tài liệu",
  video: "Video",
  image: "Hình ảnh",
  book: "Sách",
  note: "Ghi chú",
  board: "Canvas",
};

type Props = {
  type: ItemType;
  title: string;
};

export function DetailBack({ type, title }: Props) {
  const router = useRouter();

  return (
    <div className="flex items-center gap-2 mb-6">
      <button
        onClick={() => router.back()}
        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-meta text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
        aria-label="Quay lại"
      >
        <ArrowLeft className="size-4" />
        <span>{BACK_LABEL[type]}</span>
      </button>
      <span className="text-muted-foreground/40 text-meta">/</span>
      <span className="text-meta text-foreground truncate max-w-[40ch]">{title}</span>
    </div>
  );
}

export function DetailBackLink({ type }: { type: ItemType }) {
  return (
    <Link
      href={BACK_HREF[type]}
      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-meta text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
    >
      <ArrowLeft className="size-4" />
      <span>{BACK_LABEL[type]}</span>
    </Link>
  );
}
