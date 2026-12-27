import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect } from "react";

function target(path:string, href?:string) {
  if(!href) return;
  if(href.startsWith("#")) return href;
  try {
    const base=new URL("https://kb.invalid/"+path.split("/").map(encodeURIComponent).join("/"));
    const url=new URL(href,base);
    if(url.origin!==base.origin) return /^https?:$/.test(url.protocol) ? url.href : undefined;
    let file=decodeURIComponent(url.pathname.slice(1));
    if(file.startsWith("content/")) return "/hoc#kien-thuc";
    if(file.endsWith("/")) file+="README.md";
    if(!/\.(md|csv|json|pdf)$|LICENSE$/i.test(file)) return;
    return "/hoc/tai-lieu?file="+encodeURIComponent(file)+url.hash;
  } catch { return; }
}

export default function Markdown({path,text}:{path:string;text:string}) {
  useEffect(()=>{
    const used=new Set<string>();
    for (const h of document.querySelectorAll(".kb article :is(h1,h2,h3,h4,h5,h6)")) {
      const base=(h.textContent??"").trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N} _-]/gu,"").replaceAll(" ","-");
      let id=base;
      for(let i=1;used.has(id);i++) id=base+"-"+i;
      h.id=id;
      used.add(id);
    }
    try {if(location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView()}
    catch { /* Ignore malformed fragments in third-party notes. */ }
  },[path,text]);
  return <ReactMarkdown skipHtml remarkPlugins={[remarkGfm]} components={{
    img:({alt})=>alt ? <span>{alt}</span> : null,
    a:({href,children})=>{
      const url=target(path,href);
      return url ? <a href={url} rel="noreferrer noopener">{children}</a> : <>{children}</>;
    },
  }}>{text}</ReactMarkdown>;
}
