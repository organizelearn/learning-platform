import { useEffect, type RefObject } from "react";
import { X } from "lucide-react";
import { shortcuts } from "@/lib/shortcuts";

/** Opens with ? wherever that key does not write something. */
export default function Shortcuts({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "?" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if ((e.target as Element).closest?.("input, textarea, select, [contenteditable]")) return;
      // Another window on top has a question of its own.
      if (document.querySelector("dialog:modal")) return;
      e.preventDefault();
      dialog.current?.showModal();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [dialog]);
  return (
    <dialog ref={dialog} className="sh-keys" aria-labelledby="sh-keys-title" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div>
        <button className="sh-close" aria-label="Đóng" onClick={() => dialog.current?.close()}><X size={19} /></button>
        <h2 id="sh-keys-title">Phím tắt</h2>
        <div>
        {shortcuts.map(({ title, keys }) => (
          <section key={title}>
            <h3>{title}</h3>
            <dl>
              {keys.map(([names, what]) => (
                <div key={what}><dt>{names.map((name) => <kbd key={name}>{name}</kbd>)}</dt><dd>{what}</dd></div>
              ))}
            </dl>
          </section>
        ))}
        </div>
      </div>
    </dialog>
  );
}
