"use client";

import { Search } from "lucide-react";
import { ViewToggle, type View } from "./view-toggle";

type SortOption = "default" | "title-asc" | "title-desc";

type Props = {
  view?: View;
  onViewChange?: (v: View) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortOption: SortOption;
  onSortChange: (s: SortOption) => void;
};

export function ListToolbar({
  view,
  onViewChange,
  searchQuery,
  onSearchChange,
  sortOption,
  onSortChange,
}: Props) {
  return (
    <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-card border border-border p-2 rounded-xl mb-4">
      {/* Search */}
      <div className="relative flex-1 w-full sm:max-w-xs">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="size-4 text-muted-foreground" />
        </div>
        <input
          type="text"
          placeholder="Tìm kiếm..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full bg-background border border-border text-ui placeholder:text-muted-foreground rounded-lg pl-9 pr-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-ring"
        />
      </div>

      <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
        {/* Sort */}
        <select
          value={sortOption}
          onChange={(e) => onSortChange(e.target.value as SortOption)}
          className="bg-background border border-border text-meta rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-ring"
          aria-label="Sắp xếp"
        >
          <option value="default">Mới nhất</option>
          <option value="title-asc">Tên A-Z</option>
          <option value="title-desc">Tên Z-A</option>
        </select>

        {/* View Toggle */}
        {view !== undefined && onViewChange !== undefined && (
          <ViewToggle view={view} onChange={onViewChange} />
        )}
      </div>
    </div>
  );
}
