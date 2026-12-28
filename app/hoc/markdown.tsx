import Markdown from "react-markdown";
import { MarkdownPre } from "@/components/markdown-pre";
import remarkGfm from "remark-gfm";

import { targetOf } from "@/lib/study/knowledge";

// Only link to known internal routes. The lesson hash belongs to the study router.
export default function Text({ children, path }: { children: string; path?: string }) {
  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      skipHtml
      components={{
          pre: MarkdownPre,
        a: ({ href, children }) => {
          const url = path && targetOf(path, href);
          if (url?.startsWith("/hoc/")) return <a href={url}>{children}</a>;
          if (url?.startsWith("#") && url.length > 1)
            return (
              <button
                type="button"
                className="sh-link"
                onClick={() => {
                  try {
                    document.getElementById(decodeURIComponent(url.slice(1)))?.scrollIntoView();
                  } catch {
                    /* Ignore invalid fragments from imported articles. */
                  }
                }}
              >
                {children}
              </button>
            );
          return <>{children}</>;
        },
        img: () => null,
      }}
    >
      {children}
    </Markdown>
  );
}
