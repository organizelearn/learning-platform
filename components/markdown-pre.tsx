import type { ComponentPropsWithoutRef } from "react";
import type { ExtraProps } from "react-markdown";
import { MermaidDiagram } from "./mermaid-diagram";

// Only replace fenced Mermaid blocks. Inline code and other languages retain
// their normal Markdown renderer, including whitespace and language classes.
export function MarkdownPre({ node, ...props }: ComponentPropsWithoutRef<"pre"> & ExtraProps) {
  const code = node?.children[0];
  if (
    code?.type === "element" &&
    code.tagName === "code" &&
    String(code.properties.className)
      .split(/[ ,]+/)
      .some((c) => /^language-mermaid$/i.test(c))
  ) {
    const source = code.children
      .map((c) => (c.type === "text" ? c.value : ""))
      .join("")
      .trimEnd();
    return <MermaidDiagram key={source} source={source} />;
  }
  return <pre {...props} />;
}
