import { BookOpen, Flame, FileText, MessageSquare, TrendingUp } from "lucide-react";
import { getDb } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export async function StatsRow() {
  let totalItems = 0;
  let inProgressCount = 0;
  let noteCount = 0;

  try {
    const db = getDb();
    [totalItems, inProgressCount, noteCount] = await Promise.all([
      db.item.count({ where: { deletedAt: null } }),
      db.item.count({ where: { progressCurrent: { gt: 0 }, deletedAt: null } }),
      db.note.count({ where: { deletedAt: null } }),
    ]);
  } catch {
    // Mock data if DB is offline
    totalItems = 24;
    inProgressCount = 5;
    noteCount = 42;
  }

  const stats = [
    {
      label: "Tổng tài liệu",
      value: totalItems.toString(),
      subtext: "Toàn bộ tài nguyên",
      icon: FileText,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-500/15 border-blue-500/20",
    },
    {
      label: "Đang học / đọc",
      value: inProgressCount.toString(),
      subtext: "Chưa hoàn thành",
      icon: BookOpen,
      color: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500/15 border-amber-500/20",
    },
    {
      label: "Tổng ghi chú",
      value: noteCount.toString(),
      subtext: "Kiến thức đã đọng lại",
      icon: MessageSquare,
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500/15 border-emerald-500/20",
    },
    {
      label: "Chuỗi học tập",
      value: "3 ngày",
      subtext: "Duy trì phong độ 🔥",
      icon: Flame,
      color: "text-orange-600 dark:text-orange-400",
      bg: "bg-orange-500/15 border-orange-500/20",
    },
  ];

  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-8">
      {stats.map((s, i) => {
        const Icon = s.icon;
        return (
          <Card
            key={i}
            className="border-border/80 bg-card hover:border-border transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 group"
          >
            <CardContent className="p-4 flex items-center gap-3.5">
              <div
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105",
                  s.bg
                )}
              >
                <Icon className={cn("size-5", s.color)} strokeWidth={2} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted-foreground truncate">{s.label}</p>
                <p className="text-2xl font-display font-bold text-foreground tracking-tight tabular">
                  {s.value}
                </p>
                <p className="text-[11px] text-muted-foreground/70 truncate hidden sm:block">
                  {s.subtext}
                </p>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}
