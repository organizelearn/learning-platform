"use client";

import { useCallback, useState } from "react";
import { updateItem } from "@/app/actions/items";

/** Saves where reading or watching stopped. Says so when that did not work. */
export function useProgress(id: string) {
  const [error, setError] = useState("");
  const save = useCallback(async (current: number, total?: number | null) => {
    try {
      const result = await updateItem(id, {
        progressCurrent: total ? Math.min(current, total) : current,
        ...(total ? { progressTotal: total } : {}),
      });
      setError(result.ok ? "" : result.error || "Chưa lưu được tiến độ.");
      return result.ok;
    } catch {
      setError("Mất kết nối, chưa lưu được tiến độ.");
      return false;
    }
  }, [id]);
  return { save, error };
}
