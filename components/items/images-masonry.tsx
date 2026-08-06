"use client";

import Image from "next/image";
import Link from "next/link";
import { ItemMenu } from "./item-menu";
import type { ItemCardData } from "./item-card";
import { useState } from "react";
import { ListToolbar } from "./list-toolbar";

type Props = {
  items: ItemCardData[];
};

/**
 * CSS-column masonry grid for images.
 * No JS needed — the browser balances columns automatically.
 */
export function ImagesMasonry({ items }: Props) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState<"default" | "title-asc" | "title-desc">("default");

  const filteredItems = items.filter((item) => {
    if (!searchQuery.trim()) return true;
    const lowerQ = searchQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(lowerQ) ||
      (item.description && item.description.toLowerCase().includes(lowerQ))
    );
  });

  const sortedItems = [...filteredItems].sort((a, b) => {
    if (sortOption === "title-asc") return a.title.localeCompare(b.title);
    if (sortOption === "title-desc") return b.title.localeCompare(a.title);
    return 0; // "default" relies on the initial array order which is newest-first from DB
  });

  return (
    <div className="space-y-4">
      <ListToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortOption={sortOption}
        onSortChange={setSortOption}
      />
      <div
        className="columns-2 gap-3 sm:columns-3 lg:columns-4"
        style={{ columnFill: "balance" }}
      >
      {sortedItems.map((item) => (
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
              <ItemMenu id={item.id} type={item.type} favorite={item.favorite} inTrash={false} title={item.title} />
            </div>
          </div>
        </article>
      ))}
      </div>
    </div>
  );
}
