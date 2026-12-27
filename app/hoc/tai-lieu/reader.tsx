"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";

// Large handbooks can exceed the serverless response limit when converted to
// HTML and RSC together. Send the source once and format it in the browser.
const Markdown=dynamic(()=>import("./markdown"),{ssr:false,loading:()=> <p>Đang mở tài liệu…</p>});

function Pdf({text}:{text:string}) {
  const frame=useRef<HTMLIFrameElement>(null);
  const download=useRef<HTMLAnchorElement>(null);
  useEffect(()=>{
    const blob=new Blob([Uint8Array.from(atob(text),c=>c.charCodeAt(0))],{type:"application/pdf"});
    const location=URL.createObjectURL(blob);
    if (frame.current) frame.current.src=location;
    if (download.current) download.current.href=location;
    return ()=>URL.revokeObjectURL(location);
  },[text]);
  return <><a ref={download} download="Note SAA.pdf">Tải PDF</a>
    <iframe ref={frame} title="Note SAA" className="w-full h-[75vh]"/></>;
}

export default function Reader({path,text}:{path:string;text:string}) {
  if (path.endsWith(".pdf")) return <Pdf text={text}/>;
  if (!path.endsWith(".md")) return <pre>{text}</pre>;
  return <Markdown path={path} text={text}/>;
}
