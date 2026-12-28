"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { DocText } from "@/components/doc-text";

// Large handbooks can exceed the serverless response limit when converted to
// HTML and RSC together. Send the source once and format it in the browser.
const Markdown = dynamic(() => import("./markdown"), { ssr: false, loading: () => <p>Đang mở tài liệu…</p> });

function Pdf({ text, name }: { text: string; name: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const download = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const blob = new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type: "application/pdf" });
    const location = URL.createObjectURL(blob);
    if (frame.current) frame.current.src = location;
    if (download.current) download.current.href = location;
    return () => URL.revokeObjectURL(location);
  }, [text]);
  return (
    <>
      <a ref={download} download={name}>Tải PDF</a>
      <iframe ref={frame} title={name} className="h-[80vh] w-full" />
    </>
  );
}

/** One document with its table of contents beside it. */
export default function Reader({ path, text }: { path: string; text: string }) {
  return (
    <DocText>
      {path.endsWith(".pdf") ? <Pdf text={text} name={path.split("/").at(-1)!} />
        : path.endsWith(".md") ? <Markdown path={path} text={text} />
        : <pre>{text}</pre>}
    </DocText>
  );
}
