"use client";

import { useSyncExternalStore } from "react";
import { LayoutGrid, List } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "../ui/toggle-group";

export type View = "grid" | "list";
const KEY = "study-hub:view";
const EVENT = "study-hub:view-changed";

function watch(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(EVENT, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(EVENT, update);
  };
}
const read = (): View => {
  try { return localStorage.getItem(KEY) === "grid" ? "grid" : "list"; } catch { return "list"; }
};

/** Remembered on this device only. */
export function useView() {
  const view = useSyncExternalStore(watch, read, () => "list" as View);
  const choose = (next: View) => {
    try { localStorage.setItem(KEY, next); } catch {}
    window.dispatchEvent(new Event(EVENT));
  };
  return [view, choose] as const;
}

export function ViewToggle({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return (
    <ToggleGroup type="single" variant="outline" spacing={0} value={view} aria-label="Cách hiển thị"
      onValueChange={(value) => { if (value) onChange(value as View); }}>
      <ToggleGroupItem value="list" aria-label="Xem dạng danh sách" className="size-10"><List /></ToggleGroupItem>
      <ToggleGroupItem value="grid" aria-label="Xem dạng lưới" className="size-10"><LayoutGrid /></ToggleGroupItem>
    </ToggleGroup>
  );
}
