import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";

/** Less used actions behind one button. Choosing one, Escape and a click elsewhere close it. */
export function Menu({ name, children }: { name: string; children: React.ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (box.current?.open && !box.current.contains(e.target as Node)) box.current.open = false;
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, []);
  const close = () => { if (box.current) box.current.open = false; };
  return (
    <details ref={box} className="sh-menu" onKeyDown={(e) => {
      if (e.key !== "Escape" || !box.current?.open) return;
      close();
      box.current.querySelector("summary")?.focus();
    }}>
      <summary>{name} <ChevronDown size={15} aria-hidden /></summary>
      <div onClick={close}>{children}</div>
    </details>
  );
}
