"use client";

import { useEffect, useId, useRef, useState, type ComponentPropsWithRef } from "react";
import { normalizeTyping } from "@/lib/study/types";

type Props = Omit<ComponentPropsWithRef<"input">, "value" | "ref"> & {
  value: string;
  target?: string;
  variant?: "live" | "blind";
  exact?: boolean;
  hideLength?: boolean;
  embedded?: boolean;
};

// Keep native editing, selection, IME and the phone keyboard. The cells are a visual
// rendering of the same field, not a second copy of the answer below the prompt.
export function TypingField({
  value,
  target,
  variant = "blind",
  exact = false,
  hideLength,
  embedded,
  ...input
}: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState({ start: value.length, end: value.length });
  const help = useId();
  const live = variant === "live";
  const cells = target && (live || !hideLength) ? [...target] : null;

  useEffect(() => {
    const field = ref.current;
    if (!field || embedded || input.disabled || input.readOnly) return;
    const resume = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.isComposing ||
        e.keyCode === 229 ||
        e.target === field ||
        document.querySelector('dialog[open], [aria-modal="true"]')
      )
        return;
      if (
        !(e.target instanceof Element) ||
        e.target.closest('input, textarea, select, [contenteditable], [role="textbox"]')
      )
        return;
      if (e.target !== document.body && !field.closest(".sh-card")?.contains(e.target)) return;
      if (e.key === " " && e.target.closest("button, a")) return;
      if (e.key === "?" || window.getSelection()?.toString()) return;
      if (e.key.length === 1 || e.key === "Backspace" || e.key === "Dead" || e.key === "Process") {
        // Focus before the browser's default key action, so it inserts the first
        // character itself, with the user's own keyboard layout and undo history.
        field.focus();
      }
    };
    document.addEventListener("keydown", resume, true);
    return () => document.removeEventListener("keydown", resume, true);
  }, [embedded, input.disabled, input.readOnly]);

  const typed = [...value];
  const fieldDisabled = input.disabled || input.readOnly;
  const start = [...value.slice(0, selection.start)].length;
  const end = [...value.slice(0, selection.end)].length;
  const count = Math.max(cells?.length ?? 0, typed.length);
  const sync = (field: HTMLInputElement) =>
    setSelection({ start: field.selectionStart ?? 0, end: field.selectionEnd ?? 0 });
  return (
    <div className="sh-type-area">
      <div className="sh-type-surface" data-slots={!!cells}>
        {cells && (
          <div className="sh-letters" aria-hidden>
            {Array.from({ length: count }, (_, i) => {
              const got = typed[i],
                expected = cells[i];
              const match = got && expected && normalizeTyping(got, exact) === normalizeTyping(expected, exact);
              return (
                <span
                  key={i}
                  data-index={i}
                  data-status={got === undefined ? "empty" : !live ? "typed" : match ? "right" : "wrong"}
                  data-selected={i >= start && i < end}
                  data-cursor={
                    start === end
                      ? i === start
                        ? "before"
                        : i === count - 1 && start === count
                          ? "after"
                          : undefined
                      : undefined
                  }
                >
                  {(got ?? (live ? expected : "")) === " " ? "␣" : (got ?? (live ? expected : ""))}
                </span>
              );
            })}
          </div>
        )}
        <input
          {...input}
          ref={ref}
          value={value}
          className="sh-type-input"
          aria-describedby={help}
          enterKeyHint="done"
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
          spellCheck={false}
          onSelect={(e) => sync(e.currentTarget)}
          onFocus={(e) => sync(e.currentTarget)}
          onChange={(e) => {
            sync(e.currentTarget);
            input.onChange?.(e);
          }}
          onClick={(e) => {
            if (!cells || fieldDisabled) return;
            const field = e.currentTarget;
            const slot = document
              .elementsFromPoint(e.clientX, e.clientY)
              .find((el) => el.hasAttribute("data-index") && field.parentElement?.contains(el));
            const rect = slot?.getBoundingClientRect();
            const i =
              slot && rect
                ? Number(slot.getAttribute("data-index")) + Number(e.clientX > rect.left + rect.width / 2)
                : typed.length;
            const at = typed.slice(0, i).join("").length;
            field.setSelectionRange(at, at);
            sync(field);
          }}
        />
      </div>
      <small id={help} className="sh-type-tip" hidden={fieldDisabled}>
        <span className="sh-type-ready">{live ? "Gõ theo mẫu" : "Gõ câu trả lời"} · Enter để nộp</span>
        <span className="sh-type-wake">Chạm để mở bàn phím</span>
      </small>
    </div>
  );
}
