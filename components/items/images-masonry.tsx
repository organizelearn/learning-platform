"use client";

import Image from "next/image";
import Link from "next/link";
import { ItemMenu } from "./item-menu";
import type { ItemCardData } from "./item-card";

type Props = {
  items: ItemCardData[];
};

/**
 * CSS-column masonry grid for images.
 * No JS needed — the browser balances columns automatically.
 */
export function ImagesMasonry({ items }: Props) {
  return (
    <div
      className="columns-2 gap-3 sm:columns-3 lg:columns-4"
      style={{ columnFill: "balance" }}
    >
      {items.map((item) => (
        <article
          key={item.id}
          className="group relative mb-3 break-inside-avoid overflow-hidden rounded-xl border border-border bg-card"
        >
          <Link
            href={`/hinh-anh/${item.id}`}
            className="block w-full overflow-hidden"
          >
            {item.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.thumbnailUrl}
                alt={item.title}
                className="block w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                loading="lazy"
              />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center bg-muted text-muted-foreground/30 text-ui">
                {item.title}
              </div>
            )}
          </Link>

          {/* Overlay on hover */}
          <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/60 via-transparent to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            <p className="line-clamp-2 text-utility font-medium text-white">{item.title}</p>
            <div className="mt-1 flex items-center justify-between">
              {item.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-full px-2 py-0.5 text-utility text-white"
                  style={{ background: `${tag.color}88` }}
                >
                  {tag.name}
                </span>
              ))}
              <ItemMenu id={item.id} type={item.type} favorite={item.favorite} inTrash={false} />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
