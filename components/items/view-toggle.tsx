"use client";

import { LayoutGrid, List } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export type View = "grid" | "list";

type Props = {
  view: View;
  onChange: (v: View) => void;
};

export function ViewToggle({ view, onChange }: Props) {
  return (
    <ToggleGroup
      type="single"
      value={view}
      onValueChange={(val) => {
        if (val) onChange(val as View);
      }}
      className="border border-border/80 bg-background/80 p-0.5 rounded-xl shadow-2xs gap-0.5"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <ToggleGroupItem
            value="grid"
            aria-label="Chế độ lưới"
            className="size-7 p-0 rounded-lg data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs"
          >
            <LayoutGrid className="size-3.5" />
          </ToggleGroupItem>
        </TooltipTrigger>
        <TooltipContent side="top">Xem dạng lưới</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <ToggleGroupItem
            value="list"
            aria-label="Chế độ danh sách"
            className="size-7 p-0 rounded-lg data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-xs"
          >
            <List className="size-3.5" />
          </ToggleGroupItem>
        </TooltipTrigger>
        <TooltipContent side="top">Xem dạng danh sách</TooltipContent>
      </Tooltip>
    </ToggleGroup>
  );
}
