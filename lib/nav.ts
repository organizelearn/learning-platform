import {
  BookOpen,
  FileText,
  Home,
  Image as ImageIcon,
  Layers,
  PlayCircle,
  Trash2,
  Workflow,
  BrainCircuit,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown in the mobile bottom bar (which has room for four plus the + button). */
  primary?: boolean;
  /** Tailwind text-color class used for the icon when the item is active. */
  color?: string;
};

export const NAV: NavItem[] = [
  { href: "/", label: "Hôm nay", icon: Home, primary: true, color: "text-sky-500" },
  { href: "/tai-lieu", label: "Tài liệu", icon: FileText, primary: true, color: "text-indigo-500" },
  { href: "/video", label: "Video", icon: PlayCircle, color: "text-red-500" },
  { href: "/hinh-anh", label: "Hình ảnh", icon: ImageIcon, color: "text-teal-500" },
  { href: "/sach", label: "Sách", icon: BookOpen, primary: true, color: "text-amber-500" },
  { href: "/canvas", label: "Canvas", icon: Workflow, color: "text-purple-500" },
  { href: "/flashcard", label: "Flashcard", icon: BrainCircuit, color: "text-pink-500" },
  { href: "/bo-suu-tap", label: "Bộ sưu tập", icon: Layers, color: "text-emerald-500" },
];

export const TRASH: NavItem = { href: "/thung-rac", label: "Thùng rác", icon: Trash2 };

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
