import type { ShelfData } from "./library";

/** Counted from the rows already on the page, so a number here is always real. */
export function StatsRow({ items }: { items: ShelfData["items"] }) {
  const started = items.filter((i) => i.progressCurrent && !(i.progressTotal && i.progressCurrent >= i.progressTotal));
  const stats = [
    ["Mục đã lưu", items.length],
    ["Đang dở", started.length],
    ["Ghi chú", items.reduce((sum, i) => sum + i._count.notes, 0)],
  ] as const;
  return (
    <dl className="mb-6 grid grid-cols-3 divide-x rounded-2xl border bg-card">
      {stats.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse px-3 py-3 sm:px-5">
          <dt className="truncate text-meta text-muted-foreground">{label}</dt>
          <dd className="tabular text-title font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
