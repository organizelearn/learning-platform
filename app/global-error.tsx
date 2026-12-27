"use client";

import { Failure, type FailureProps } from "@/components/failure";
import "./globals.css";

// Stands in for the root layout, so it brings its own document. The theme is not known here.
export default function GlobalError(props: FailureProps) {
  return (
    <html lang="vi">
      <body>
        <title>Lỗi · Study Hub</title>
        <main><Failure {...props} /></main>
      </body>
    </html>
  );
}
