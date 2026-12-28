import { DocText } from "@/components/doc-text";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { MarkdownPre } from "@/components/markdown-pre";
import remarkGfm from "remark-gfm";
import { targetOf } from "@/lib/study/knowledge";

export default function Markdown({ path, text }: { path: string; text: string }) {
  return (
    <DocText path={path}>
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        components={{
          pre: MarkdownPre,
          img: ({ alt }) => (alt ? <span>{alt}</span> : null),
          a: ({ href, children }) => {
            const url = targetOf(path, href);
            if (!url) return <>{children}</>;
            return url.startsWith("/hoc/tai-lieu") ? (
              <Link href={url} prefetch={false}>
                {children}
              </Link>
            ) : (
              <a href={url} rel="noreferrer noopener">
                {children}
              </a>
            );
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </DocText>
  );
}
