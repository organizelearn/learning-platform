"use client";

import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { EmptyState } from "./empty-state";

export type FailureProps = { error: Error & { digest?: string }; unstable_retry: () => void };

/** What every error page shows. The code finds the entry in the server's log, the message itself stays off the screen. */
export function Failure({ error, unstable_retry }: FailureProps) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="mx-auto w-[92%] max-w-xl py-16">
      <EmptyState
        icon={TriangleAlert}
        title="Trang này chưa mở được"
        hint="Dữ liệu đã lưu vẫn còn nguyên. Thử lại, hoặc quay về phần học rồi mở lại sau."
        action={
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <button type="button" onClick={() => unstable_retry()} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground"><RotateCcw size={16} aria-hidden /> Thử lại</button>
            {/* A full load, so nothing of the broken page stays. */}
            <a href="/hoc" className="inline-flex min-h-11 items-center font-medium text-primary">Về phần học</a>
          </div>
        }
      />
      {error.digest && <p className="mt-4 text-center text-utility text-muted-foreground">Mã lỗi {error.digest}</p>}
    </div>
  );
}
