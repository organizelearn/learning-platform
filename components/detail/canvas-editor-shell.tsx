"use client";

/**
 * Client-side wrapper that dynamically loads the CanvasEditor with SSR disabled.
 * Next.js 16 forbids `ssr: false` in Server Components; it must live in a
 * Client Component instead.
 */
import dynamic from "next/dynamic";
import type { Node, Edge } from "@xyflow/react";

const CanvasEditorInner = dynamic(
  () => import("./canvas-editor").then((m) => m.CanvasEditor),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen items-center justify-center text-muted-foreground">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <span className="text-meta">Đang tải canvas…</span>
        </div>
      </div>
    ),
  }
);

type Props = {
  itemId: string;
  title: string;
  initialNodes: Node[];
  initialEdges: Edge[];
};

export function CanvasEditorShell(props: Props) {
  return <CanvasEditorInner {...props} />;
}
