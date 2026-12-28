import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Markdown from "react-markdown";
import { MarkdownPre } from "@/components/markdown-pre";
import remarkGfm from "remark-gfm";
import { DocText } from "@/components/doc-text";
import { articleOf, guide } from "@/lib/guide";

type Props = { params: Promise<{ slug: string }> };
// All articles are built ahead. No `dynamicParams = false`: a save in the library refreshes every page,
// and a page that may not be built again answers 404 from then on.
export const generateStaticParams = () => guide.map(({ slug }) => ({ slug }));
export async function generateMetadata({ params }: Props) {
  const article = articleOf((await params).slug);
  return { title: (article?.title ?? "Hướng dẫn") + " · Study Hub", description: article?.about };
}

export default async function ArticlePage({ params }: Props) {
  const article = articleOf((await params).slug);
  if (!article) notFound();
  const index = guide.indexOf(article);
  const before = guide[index - 1], after = guide[index + 1];
  return (
    <>
      <DocText key={article.slug}>
        <h1>{article.title}</h1>
        <Markdown skipHtml remarkPlugins={[remarkGfm]} components={{
          pre: MarkdownPre,
          a: ({ href, children }) => <Link href={href ?? "/huong-dan"}>{children}</Link>,
        }}>{article.body}</Markdown>
      </DocText>
      <nav className="doc-beside" aria-label="Bài khác">
        {before && <Link href={"/huong-dan/" + before.slug}><small><ChevronLeft size={14} aria-hidden /> Bài trước</small>{before.title}</Link>}
        {after && <Link data-next href={"/huong-dan/" + after.slug}><small>Bài sau <ChevronRight size={14} aria-hidden /></small>{after.title}</Link>}
      </nav>
    </>
  );
}
