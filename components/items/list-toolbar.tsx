"use client";

import { Search } from "lucide-react";
import { Input } from "../ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { ViewToggle, type View } from "./view-toggle";

export const sorts = { recent: "Gần đây", az: "Tên A–Z", za: "Tên Z–A" };
export type Sort = keyof typeof sorts;
export function sorted<T extends { title: string }>(items: T[], sort: Sort) {
  if (sort === "recent") return items;
  const way = sort === "az" ? 1 : -1;
  return [...items].sort((a, b) => way * a.title.localeCompare(b.title, "vi"));
}

export function ListToolbar({ query, onQuery, sort, onSort, view, onView, children }: {
  query: string; onQuery: (query: string) => void;
  sort: Sort; onSort: (sort: Sort) => void;
  view?: View; onView?: (view: View) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <label className="relative min-w-40 flex-1 basis-full sm:basis-0">
        <Search className="absolute left-3 top-3 text-muted-foreground" size={17} />
        <Input aria-label="Tìm trong thư viện" className="h-10 bg-card pl-10" type="search"
          value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Tìm tên, thẻ, liên kết…" />
      </label>
      {children}
      <Select value={sort} onValueChange={(value) => onSort(value as Sort)}>
        <SelectTrigger aria-label="Sắp xếp" className="bg-card data-[size=default]:h-10"><SelectValue /></SelectTrigger>
        <SelectContent>
          {Object.entries(sorts).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}
        </SelectContent>
      </Select>
      {view && onView && <ViewToggle view={view} onChange={onView} />}
    </div>
  );
}
