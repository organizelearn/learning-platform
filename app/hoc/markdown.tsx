import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

// No HTML, no links to follow and no picture that would load from elsewhere.
export default function Text({ children }: { children: string }) {
  return (
    <Markdown
      remarkPlugins={[remarkGfm]}
      skipHtml
      components={{ a: ({ children }) => <>{children}</>, img: () => null }}
    >
      {children}
    </Markdown>
  );
}
