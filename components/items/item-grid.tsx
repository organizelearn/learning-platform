import Link from "next/link";
import { itemHref, SECTIONS } from "@/lib/nav";
import type { Card } from "./card";
import { Thumb } from "./thumb";

/** Cards link to the page of the item. `action` adds a button under a card. */
export function ItemGrid({ items, action }: { items: Card[]; action?: (item: Card) => React.ReactNode }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {items.map((item) => (
        <li key={item.id} className="relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md">
          <Link href={itemHref(item.type, item.id)} className="flex-1">
            <Thumb item={item} className="aspect-video w-full" />
            <span className="block p-3">
              <strong className="line-clamp-2 break-words font-medium">{item.title}</strong>
              <span className="block truncate text-meta text-muted-foreground">
                {[SECTIONS[item.type].label, ...item.tags.slice(0, 3).map((t) => "#" + t)].join(" · ")}
              </span>
              {item.percent !== null && <span className="tabular text-meta text-progress-text">{item.percent}%</span>}
            </span>
          </Link>
          {item.percent !== null && (
            <span aria-hidden className="rail-edge pointer-events-none absolute inset-0"
              style={{ "--rail-fill": item.percent + "%" } as React.CSSProperties} />
          )}
          {action && <div className="px-3 pb-3">{action(item)}</div>}
        </li>
      ))}
    </ul>
  );
}
