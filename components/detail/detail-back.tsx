"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { ItemType } from "@/lib/generated/prisma/enums";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";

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
    <div className="flex items-center gap-3 mb-4">
      <Breadcrumb>
        <BreadcrumbList className="text-xs sm:text-sm">
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href={BACK_HREF[type]} className="flex items-center gap-1.5 font-medium hover:text-primary transition-colors">
                <ArrowLeft className="size-3.5" />
                <span>{BACK_LABEL[type]}</span>
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="font-semibold text-foreground truncate max-w-[280px] sm:max-w-[500px]">
              {title}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  );
}

export function DetailBackLink({ type }: { type: ItemType }) {
  return (
    <Button variant="ghost" size="sm" asChild className="gap-1.5 text-xs rounded-xl text-muted-foreground hover:text-foreground">
      <Link href={BACK_HREF[type]}>
        <ArrowLeft className="size-3.5" />
        <span>{BACK_LABEL[type]}</span>
      </Link>
    </Button>
  );
}
