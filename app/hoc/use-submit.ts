import { useRef, useState } from "react";
import type { Receipt, Submission } from "@/lib/study/types";
import { request } from "./request";

// Distributes over a union, so each operation keeps its own fields.
type WithoutId<T> = T extends unknown ? Omit<T, "id"> : never;

// Keeps the submission ID after a lost response, so sending again never records twice.
export function useSubmit<I extends { id: string } = Submission, O = Receipt>(
  save: (saved: O) => void,
  path = "",
) {
  const [pending, setPending] = useState<I>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  function reset() {
    setPending(undefined);
    setError("");
  }
  async function send(input: WithoutId<I>) {
    if (lock.current) return;
    const data = pending ?? ({ id: crypto.randomUUID(), ...input } as unknown as I);
    lock.current = true;
    setPending(data);
    setBusy(true);
    setError("");
    try {
      const saved = await request<O>(path, data);
      setPending(undefined);
      save(saved);
      return saved;
    } catch (e) {
      // The server refused it for good: nothing was recorded and the same ID cannot succeed.
      if ([400, 403, 404, 409].includes((e as { status?: number }).status ?? 0))
        setPending(undefined);
      setError(e instanceof Error ? e.message : "Mất kết nối.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { pending, busy, error, send, reset };
}
