import {
  BookOpen,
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

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown in the mobile bottom bar (which has room for four plus the + button). */
  primary?: boolean;
};

export const NAV: NavItem[] = [
  { href: "/hoc", label: "Kho bài học", icon: GraduationCap },
  { href: "/", label: "Hôm nay", icon: Home, primary: true },
  { href: "/tai-lieu", label: "Tài liệu", icon: FileText, primary: true },
  { href: "/ghi-chu", label: "Ghi chú", icon: NotebookPen },
  { href: "/video", label: "Video", icon: PlayCircle },
  { href: "/hinh-anh", label: "Hình ảnh", icon: ImageIcon },
  { href: "/sach", label: "Sách", icon: BookOpen, primary: true },
  { href: "/canvas", label: "Canvas", icon: Workflow },
  { href: "/bo-suu-tap", label: "Bộ sưu tập", icon: Layers },
];

export const TRASH: NavItem = { href: "/thung-rac", label: "Thùng rác", icon: Trash2 };

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
