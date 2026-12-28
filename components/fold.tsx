"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, PanelLeftOpen, PanelRightOpen } from "lucide-react";

/** A side column on a wide screen. On a narrow one it is a button that opens it, and picking something closes it. */
export function Fold({
  title,
  className,
  children,
}: {
  title: string;
  className: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, collapse] = useState(false);
  useEffect(() => {
    const close = (e: Event) => {
      if ((e as CustomEvent).detail !== box.current) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog:modal") && box.current?.dataset.open === "true") {
        box.current.querySelector<HTMLButtonElement>(".fold-head")?.focus();
        setOpen(false);
      }
    };
    document.addEventListener("kb-open", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("kb-open", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const box = useRef<HTMLDivElement>(null);
  // The place that is open stays in sight in a long column. Only the column moves, never the page.
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    const body = root.querySelector<HTMLElement>(".fold-body");
    const scroller = body && body.scrollHeight > body.clientHeight ? body : root;
    const at = root.querySelector("[aria-current]")?.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    if (at?.height && (at.top < view.top || at.bottom > view.bottom))
      scroller.scrollBy(0, at.top - view.top - view.height / 3);
  });
  return (
    <div ref={box} className={"fold " + className} data-open={open} data-collapsed={collapsed}>
      <button
        type="button"
        className="fold-toggle"
        aria-expanded={!collapsed}
        title={title}
        aria-label={title}
        onClick={() => collapse(!collapsed)}
      >
        {collapsed ? (className.includes("toc") ? <PanelRightOpen size={18}/> : <PanelLeftOpen size={18}/>) : (
          <>{title}<ChevronDown size={15} /></>
        )}
      </button>
      <button
        type="button"
        className="fold-head"
        aria-expanded={open}
        onClick={() => {
          document.dispatchEvent(new CustomEvent("kb-open", { detail: box.current }));
          setOpen(!open);
        }}
      >
        {title} <ChevronDown size={16} aria-hidden />
      </button>
      <div
        className="fold-body"
        onClick={(e) => {
          if ((e.target as Element).closest("a, .toc nav button")) setOpen(false);
        }}
      >
        <p className="fold-title">{title}</p>
        {children}
      </div>
    </div>
  );
}
