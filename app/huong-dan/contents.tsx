"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fold } from "@/components/fold";

export function Contents({ articles }: { articles: { slug: string; title: string }[] }) {
  const path = usePathname();
  const link = (href: string, title: string) => (
    <li key={href}><Link href={href} aria-current={path === href ? "page" : undefined}><span>{title}</span></Link></li>
  );
  return (
    <Fold title="Các bài hướng dẫn" className="doc-tree">
      <nav aria-label="Các bài hướng dẫn">
        <ul>
          {articles.map((a) => link("/huong-dan/" + a.slug, a.title))}
          {link("/huong-dan/co-gi-moi", "Có gì mới")}
        </ul>
      </nav>
    </Fold>
  );
}
