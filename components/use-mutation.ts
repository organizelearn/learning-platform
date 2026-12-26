"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export type Result = { ok: boolean; error?: string };

/** One change at a time, with the reason shown when it fails. */
export function useMutation() {
  const router = useRouter();
  const [busy, wait] = useState(false);
  async function run(work: () => Promise<Result>, success?: () => void) {
    if (busy) return;
    wait(true);
    try {
      const result = await work();
      if (!result.ok) return void toast.error(result.error || "Không thực hiện được. Hãy thử lại.");
      success?.();
      router.refresh();
    } catch { toast.error("Chưa kết nối được máy chủ. Hãy thử lại."); }
    finally { wait(false); }
  }
  return { run, busy };
}
