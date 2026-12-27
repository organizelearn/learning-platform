import { useCallback, useEffect, useId, useRef, useState } from "react";

type Question = { message: string; ok: string; cancel: string };

/**
 * A question that has to be answered before going on. It returns what to render and a function that
 * asks. Escape, the safe button and leaving the page all count as "no".
 */
export function useConfirm() {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const answer = useRef<(yes: boolean) => void>(undefined);
  const [question, setQuestion] = useState<Question>();
  const settle = useCallback((yes: boolean) => {
    answer.current?.(yes);
    answer.current = undefined;
  }, []);
  useEffect(() => {
    if (question && !dialog.current?.open) dialog.current?.showModal();
  }, [question]);
  useEffect(() => () => settle(false), [settle]);
  const ask = useCallback((message: string, { ok, cancel = "Giữ lại" }: { ok: string; cancel?: string }) => {
    settle(false);
    return new Promise<boolean>((resolve) => {
      answer.current = resolve;
      setQuestion({ message, ok, cancel });
    });
  }, [settle]);
  const element = question && (
    <dialog
      ref={dialog}
      className="sh-ask"
      aria-labelledby={id}
      onClose={(e) => {
        settle(e.currentTarget.returnValue === "yes");
        setQuestion(undefined);
      }}
    >
      <p id={id}>{question.message}</p>
      <div className="sh-start">
        {/* First, so it has the focus when the dialog opens. */}
        <button type="button" autoFocus className="sh-search" onClick={() => dialog.current?.close("no")}>{question.cancel}</button>
        <button type="button" className="sh-danger" onClick={() => dialog.current?.close("yes")}>{question.ok}</button>
      </div>
    </dialog>
  );
  return [element, ask] as const;
}
