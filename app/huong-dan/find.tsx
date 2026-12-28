"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, Search, SearchX } from "lucide-react";
import { searchGuide } from "@/lib/guide";

/** Every article, or the ones that match what is typed. */
export function Find() {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  // Something may be typed before this page is ready to listen.
  useEffect(() => { if (input.current?.value) setQuery(input.current.value); }, []);
  const found = searchGuide(query);
  return (
    <>
      <label className="doc-find">
        <Search size={18} aria-hidden />
        <input ref={input} type="search" aria-label="Tìm trong hướng dẫn" placeholder="Bạn cần làm gì? Ví dụ: sao lưu, mất mạng" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <p role="status" className="sr-only">{query.trim() ? found.length + " bài phù hợp" : ""}</p>
      {found.length > 0 ? (
        <ul className="doc-list">
          {found.map((a) => (
            <li key={a.slug}>
              <Link href={"/huong-dan/" + a.slug}>
                <BookOpen size={18} aria-hidden />
                <span><strong>{a.title}</strong><small>{a.line}</small></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="doc-empty">
          <SearchX size={28} strokeWidth={1.5} aria-hidden />
          <h2>Chưa có hướng dẫn cho “{query.trim()}”</h2>
          <p>Thử từ ngắn hơn, không cần gõ dấu.</p>
          <button type="button" onClick={() => setQuery("")}>Xem mọi bài</button>
        </div>
      )}
    </>
  );
}
