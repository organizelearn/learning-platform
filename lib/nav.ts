import {
  BookOpen,
  CircleHelp,
  FileText,
  GraduationCap,
  Home,
  Image as ImageIcon,
  Layers,
  PlayCircle,
  NotebookPen,
  Trash2,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import type { ItemType } from "@/lib/generated/prisma/enums";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown in the mobile bottom bar (which has room for four plus the + button). */
  primary?: boolean;
};

export const NAV: NavItem[] = [
  { href: "/hoc", label: "Học tập", icon: GraduationCap },
  { href: "/", label: "Hôm nay", icon: Home, primary: true },
  { href: "/tai-lieu", label: "Tài liệu", icon: FileText, primary: true },
  { href: "/ghi-chu", label: "Ghi chú", icon: NotebookPen },
  { href: "/video", label: "Video", icon: PlayCircle },
  { href: "/hinh-anh", label: "Hình ảnh", icon: ImageIcon },
  { href: "/sach", label: "Sách", icon: BookOpen, primary: true },
  { href: "/canvas", label: "Canvas", icon: Workflow },
  { href: "/bo-suu-tap", label: "Bộ sưu tập", icon: Layers },
];

export const GUIDE: NavItem = { href: "/huong-dan", label: "Hướng dẫn", icon: CircleHelp };
export const TRASH: NavItem = { href: "/thung-rac", label: "Thùng rác", icon: Trash2 };

/** Where each kind of item is listed. */
export const SECTIONS: Record<ItemType, { href: string; label: string }> = {
  document: { href: "/tai-lieu", label: "Tài liệu" },
  video: { href: "/video", label: "Video" },
  book: { href: "/sach", label: "Sách" },
  board: { href: "/canvas", label: "Canvas" },
  image: { href: "/hinh-anh", label: "Hình ảnh" },
  note: { href: "/ghi-chu", label: "Ghi chú" },
};

/** Notes and images are read on the document page. */
export const itemHref = (type: ItemType, id: string) =>
  (type === "note" || type === "image" ? "/tai-lieu" : SECTIONS[type].href) + "/" + id;

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
