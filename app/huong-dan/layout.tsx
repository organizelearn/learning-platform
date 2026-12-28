import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Contents } from "./contents";
import { ToTop } from "@/components/to-top";
import { guide } from "@/lib/guide";
import "@/components/doc.css";

// Anyone may read the guide, but it is of no use in a search engine.
export const metadata = { title: "Hướng dẫn · Study Hub", robots: { index: false, follow: false } };

export default function GuideLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="doc">
      <header className="doc-bar">
        <Link href="/huong-dan" className="doc-home"><span aria-hidden /> Hướng dẫn Study Hub</Link>
        {/* A full load: /hoc keeps its own screens and its own offline copy. */}
        <a href="/hoc">Vào học <ArrowRight size={17} aria-hidden /></a>
      </header>
      <div className="doc-layout">
        <Contents articles={guide.map(({ slug, title }) => ({ slug, title }))} />
        <div className="doc-main">{children}</div>
      </div>
      <ToTop />
    </main>
  );
}
