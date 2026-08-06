"use client";

import { LayoutGrid, List } from "lucide-react";
import { cn } from "@/lib/utils";

export type View = "grid" | "list";

type Props = {
  view: View;
  onChange: (v: View) => void;
};

export function ViewToggle({ view, onChange }: Props) {
  return (
    <div className="flex items-center rounded-lg border border-border bg-card p-0.5" role="group" aria-label="Chế độ xem">
      <button
        id="view-toggle-grid"
        type="button"
        aria-pressed={view === "grid"}
        aria-label="Dạng lưới"
        onClick={() => onChange("grid")}
        className={cn(
          "grid size-7 place-items-center rounded-md transition-colors",
          view === "grid"
            ? "bg-accent text-accent-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <LayoutGrid className="size-4" />
      </button>
      <button
        id="view-toggle-list"
        type="button"
        aria-pressed={view === "list"}
        aria-label="Dạng danh sách"
        onClick={() => onChange("list")}
        className={cn(
          "grid size-7 place-items-center rounded-md transition-colors",
          view === "list"
            ? "bg-accent text-accent-foreground"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <List className="size-4" />
      </button>
    </div>
  );
}
