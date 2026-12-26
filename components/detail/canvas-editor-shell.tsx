"use client";

import dynamic from "next/dynamic";

// React Flow measures the page, so it never renders on the server.
export const CanvasEditor = dynamic(() => import("./canvas-editor"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-muted-foreground">Đang mở canvas…</p>,
});
