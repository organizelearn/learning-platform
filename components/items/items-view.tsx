"use client";

import { useState, useEffect } from "react";
import { ItemCard, ItemCardSkeleton, type ItemCardData } from "./item-card";
import { ItemListRow } from "./item-list-row";
import { ViewToggle } from "./view-toggle";

type View = "grid" | "list";

const STORAGE_KEY = "study-hub:view";

function usePersistedView(key = STORAGE_KEY): [View, (v: View) => void] {
  const [view, setView] = useState<View>("grid");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(key);
      if (stored === "list" || stored === "grid") setView(stored);
    } catch {}
  }, [key]);

  function handleChange(v: View) {
    setView(v);
    try { localStorage.setItem(key, v); } catch {}
  }

  return [view, handleChange];
}

type Props = {
  items: ItemCardData[];
  storageKey?: string;
  inTrash?: boolean;
};

export function ItemsView({ items, storageKey, inTrash = false }: Props) {
  const [view, setView] = usePersistedView(storageKey);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <ViewToggle view={view} onChange={setView} />
      </div>

      {view === "grid" ? (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <ItemCard key={item.id} item={{ ...item, favorite: inTrash ? false : item.favorite }} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <ItemListRow
              key={item.id}
              {...item}
              inTrash={inTrash}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ItemsGridSkeleton() {
  return (
    <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <ItemCardSkeleton key={i} />
      ))}
    </div>
  );
}
