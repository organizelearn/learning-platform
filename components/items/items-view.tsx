"use client";

import { useState, useCallback, useSyncExternalStore } from "react";
import { ItemCard, ItemCardSkeleton, type ItemCardData } from "./item-card";
import { ItemListRow } from "./item-list-row";
import { ListToolbar } from "./list-toolbar";
import { type View } from "./view-toggle";

const STORAGE_KEY = "study-hub:view";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function usePersistedView(key = STORAGE_KEY): [View, (v: View) => void] {
  const getSnapshot = () => {
    try {
      const stored = localStorage.getItem(key);
      if (stored === "list" || stored === "grid") return stored;
    } catch {}
    return "grid" as View;
  };

  const getServerSnapshot = () => "grid" as View;

  const persisted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [currentView, setCurrentView] = useState<View | null>(null);

  const view = currentView ?? persisted;

  const handleChange = useCallback((v: View) => {
    setCurrentView(v);
    try {
      localStorage.setItem(key, v);
    } catch {}
  }, [key]);

  return [view, handleChange];
}

type Props = {
  items: ItemCardData[];
  storageKey?: string;
  inTrash?: boolean;
};

export function ItemsView({ items, storageKey, inTrash = false }: Props) {
  const [view, setView] = usePersistedView(storageKey);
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
        view={view}
        onViewChange={setView}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortOption={sortOption}
        onSortChange={setSortOption}
      />

      {view === "grid" ? (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sortedItems.map((item) => (
            <ItemCard key={item.id} item={{ ...item, favorite: inTrash ? false : item.favorite }} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sortedItems.map((item) => (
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
