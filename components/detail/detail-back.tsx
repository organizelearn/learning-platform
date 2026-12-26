import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ItemType } from "@/lib/generated/prisma/enums";
import { SECTIONS } from "@/lib/nav";
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from "../ui/breadcrumb";

export function DetailBack({ type, title }: { type: ItemType | "collection"; title: string }) {
  const { href, label } = type === "collection" ? { href: "/bo-suu-tap", label: "Bộ sưu tập" } : SECTIONS[type];
  return (
    <Breadcrumb>
      <BreadcrumbList className="flex-nowrap">
        <BreadcrumbItem className="shrink-0">
          <BreadcrumbLink asChild>
            <Link href={href} className="flex min-h-10 items-center gap-1.5"><ArrowLeft size={15} /> {label}</Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem className="min-w-0"><BreadcrumbPage className="truncate">{title}</BreadcrumbPage></BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
