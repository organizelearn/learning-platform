"use client";

import { Search, ArrowUpDown } from "lucide-react";
import { ViewToggle, type View } from "./view-toggle";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
    <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-card border border-border/80 p-2.5 rounded-2xl mb-5 shadow-xs">
      {/* Search Input */}
      <div className="relative flex-1 w-full sm:max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
        <Input
          type="text"
          placeholder="Tìm kiếm tài liệu, video, sách…"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9 h-9 rounded-xl bg-background/80 text-sm border-border/80 focus-visible:ring-1 focus-visible:ring-primary/50"
        />
      </div>

      <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
        {/* Sort Select */}
        <Select
          value={sortOption}
          onValueChange={(val) => onSortChange(val as SortOption)}
        >
          <SelectTrigger className="w-[140px] h-9 rounded-xl text-xs font-medium bg-background/80 border-border/80">
            <ArrowUpDown className="size-3.5 mr-1.5 opacity-60" />
            <SelectValue placeholder="Sắp xếp" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="default" className="text-xs">Mới nhất</SelectItem>
            <SelectItem value="title-asc" className="text-xs">Tên A-Z</SelectItem>
            <SelectItem value="title-desc" className="text-xs">Tên Z-A</SelectItem>
          </SelectContent>
        </Select>

        {/* View Toggle */}
        {view !== undefined && onViewChange !== undefined && (
          <ViewToggle view={view} onChange={onViewChange} />
        )}
      </div>
    </div>
  );
}
