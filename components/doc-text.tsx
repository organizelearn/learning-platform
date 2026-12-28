"use client";

import { useRef } from "react";
import { Toc } from "./toc";

/** A long text with its table of contents beside it. */
export function DocText({ children }: { children: React.ReactNode }) {
  const article = useRef<HTMLElement>(null);
  return (
    <div className="doc-page">
      <Toc area={article} anchors />
      <article ref={article} className="doc-text">{children}</article>
    </div>
  );
}
