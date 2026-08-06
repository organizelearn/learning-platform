"use client";

/**
 * Client-side wrapper for DocumentDetail with ssr: false.
 * Prevents react-pdf from rendering worker scripts on the server during SSR,
 * which triggers "Encountered a script tag while rendering React component".
 */
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const DocumentDetailInner = dynamic(
  () => import("./document-detail").then((m) => m.DocumentDetail),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-col items-center justify-center h-96 rounded-xl border border-border bg-card gap-3 text-muted-foreground">
        <Loader2 className="size-8 animate-spin" />
        <span className="text-meta">Đang tải trình xem PDF…</span>
      </div>
    ),
  }
);

type Props = {
  itemId: string;
  title: string;
  fileUrl: string | null;
  progressCurrent: number;
  progressTotal: number | null;
};

export function DocumentDetailShell(props: Props) {
  return <DocumentDetailInner {...props} />;
}
