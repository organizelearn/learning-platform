"use client";

import { useCallback, useRef } from "react";
import { Info } from "lucide-react";
import { useTheme } from "next-themes";
import { editLibrary } from "@/app/actions/library";
import { Button } from "../ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "../ui/sheet";
import CanvasBoard, { type BoardData } from "./canvas-board";
import { DetailBack } from "./detail-back";
import { DetailSidebar } from "./detail-sidebar";
import type { DetailData } from "./load";

export default function CanvasEditor({ item, collections, board }: DetailData & { board: NonNullable<DetailData["item"]["board"]> }) {
  const { resolvedTheme } = useTheme();
  const version = useRef(board.updatedAt);
  const store = useCallback(async (next: BoardData) => {
    const result = await editLibrary({ op: "diagram", id: item.id, version: version.current, ...next });
    if (result.ok && result.version) version.current = result.version;
    return { ok: result.ok && !!result.version, error: result.error, conflict: result.conflict };
  }, [item.id]);
  return (
    <CanvasBoard board={board as unknown as BoardData} store={store} dark={resolvedTheme === "dark"} className="h-[calc(100dvh-76px)] md:h-dvh"
      heading={<DetailBack type="board" title={item.title} />}
      actions={
        <Sheet>
          <SheetTrigger asChild><Button size="sm" variant="outline"><Info /> Thông tin</Button></SheetTrigger>
          <SheetContent className="overflow-y-auto" aria-describedby={undefined}>
            <SheetHeader><SheetTitle>Thông tin canvas</SheetTitle></SheetHeader>
            <div className="px-4 pb-6"><DetailSidebar item={item} collections={collections} /></div>
          </SheetContent>
        </Sheet>
      } />
  );
}
