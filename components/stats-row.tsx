import { BookOpen, CheckCircle, Flame, FileText, MessageSquare } from "lucide-react";
import { getDb } from "@/lib/db";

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
      icon: FileText,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
    },
    {
      label: "Đang học",
      value: inProgressCount.toString(),
      icon: BookOpen,
      color: "text-amber-500",
      bg: "bg-amber-500/10",
    },
    {
      label: "Tổng ghi chú",
      value: noteCount.toString(),
      icon: MessageSquare,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Chuỗi ngày",
      value: "3 ngày",
      icon: Flame,
      color: "text-orange-500",
      bg: "bg-orange-500/10",
    },
  ];

  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {stats.map((s, i) => {
        const Icon = s.icon;
        return (
          <div
            key={i}
            className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-sm"
          >
            <div className={`flex size-12 shrink-0 items-center justify-center rounded-full ${s.bg}`}>
              <Icon className={`size-6 ${s.color}`} />
            </div>
            <div>
              <p className="text-utility text-muted-foreground">{s.label}</p>
              <p className="text-2xl font-display font-bold text-foreground">
                {s.value}
              </p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
