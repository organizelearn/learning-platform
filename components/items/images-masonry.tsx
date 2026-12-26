import Link from "next/link";
import { itemHref } from "@/lib/nav";
import type { Card } from "./card";
import { Thumb } from "./thumb";

/** Pictures keep their own shape. The browser balances the columns. */
export function ImagesMasonry({ items }: { items: Card[] }) {
  return (
    <ul className="columns-2 gap-3 sm:columns-3 lg:columns-4">
      {items.map((item) => (
        <li key={item.id} className="mb-3 break-inside-avoid overflow-hidden rounded-xl border bg-card">
          <Link href={itemHref(item.type, item.id)}>
            <Thumb item={item} className="min-h-24 w-full" />
            <span className="block truncate px-3 py-2 text-meta">{item.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
