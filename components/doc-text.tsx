"use client";

import { useRef } from "react";
import { ReadingTools } from "./reading";
import { Toc } from "./toc";

/** A long text with its table of contents beside it. */
export function DocText({ children, path }: { children: React.ReactNode; path?:string }) {
  const article = useRef<HTMLElement>(null);
  return (
    <div className="doc-page">
      {path && <ReadingTools area={article} readingKey={"file:"+path} documentMode/>}
      <Toc area={article} anchors />
      <article ref={article} className="doc-text">{children}</article>
    </div>
  );
}
