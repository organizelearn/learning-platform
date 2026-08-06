"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { QuickAdd } from "./quick-add";

/**
 * Mobile FAB that expands into a QuickAdd input sheet on tap.
 * Sits in BottomNav's centre slot, lifted above the bar with -translate-y-3.
 */
export function MobileQuickAddFab() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        id="mobile-fab-btn"
        type="button"
        aria-label={open ? "Đóng" : "Thêm mục mới"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform active:scale-95"
      >
        {open ? <X className="size-5" /> : <Plus className="size-5" />}
      </button>

      {/* Slide-up quick-add panel */}
      <div
        className={cn(
          "fixed inset-x-0 z-50 px-4 transition-all duration-300 ease-out md:hidden",
          open
            ? "bottom-[76px] translate-y-0 opacity-100"
            : "bottom-[76px] translate-y-4 opacity-0 pointer-events-none"
        )}
        aria-hidden={!open}
      >
        <QuickAdd
          className="shadow-xl"
          placeholder="Dán liên kết, ISBN, ghi chú…"
        />
      </div>
    </>
  );
}
