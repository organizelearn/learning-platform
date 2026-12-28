"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

/** A side column on a wide screen. On a narrow one it is a button that opens it, and picking something closes it. */
export function Fold({ title, className, children }: { title: string; className: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // The place that is open stays in sight in a long column. Only the column moves, never the page.
  useEffect(() => {
    const at = box.current?.querySelector("[aria-current]")?.getBoundingClientRect(), view = box.current?.getBoundingClientRect();
    if (at?.height && view && (at.top < view.top || at.bottom > view.bottom))
      box.current!.scrollTop += at.top - view.top - view.height / 3;
  });
  return (
    <div ref={box} className={"fold " + className} data-open={open}>
      <button type="button" className="fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        {title} <ChevronDown size={16} aria-hidden />
      </button>
      <div className="fold-body" onClick={(e) => { if ((e.target as Element).closest("a, button")) setOpen(false); }}>
        <p className="fold-title">{title}</p>
        {children}
      </div>
    </div>
  );
}
