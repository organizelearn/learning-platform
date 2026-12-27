import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Layers } from "lucide-react";
import Text from "@/app/hoc/markdown";
import { Button } from "@/components/ui/button";
import { attempt, call, fileUrl, type Item } from "./bridge";

export type Snippet = { snippet: string; sourceDocId: string; headingContext?: string };
const LIMIT = 5 * 1024 * 1024;
export const SNIPPET_LIMIT = 20_000;

// UTF-8 first. Older Vietnamese and Windows files are often saved in something else.
export function decode(bytes: ArrayBuffer): { text: string; guessed: boolean } {
  const head = new Uint8Array(bytes.slice(0, 2));
  if (head[0] === 0xff && head[1] === 0xfe) return { text: new TextDecoder("utf-16le").decode(bytes), guessed: false };
  if (head[0] === 0xfe && head[1] === 0xff) return { text: new TextDecoder("utf-16be").decode(bytes), guessed: false };
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), guessed: false };
  } catch {
    return { text: new TextDecoder("windows-1258").decode(bytes), guessed: true };
  }
}
/** The settings at the top of some files are not part of the text. */
export function splitHead(raw: string) {
  const text = raw.replace(/\r\n?/g, "\n");
  const match = /^---\n([\s\S]*?)\n---(?:\n+|$)/.exec(text);
  return match ? { head: match[1], body: text.slice(match[0].length) } : { head: "", body: text };
}

/** What is selected inside the text, with the heading above it. */
function selected(area: HTMLElement | null) {
  const selection = window.getSelection();
  if (!area || !selection?.rangeCount || selection.isCollapsed) return undefined;
  const range = selection.getRangeAt(0);
  if (!area.contains(range.startContainer) || !area.contains(range.endContainer)) return undefined;
  const snippet = selection.toString().replace(/\r\n?/g, "\n").normalize("NFC").trim();
  if (!snippet) return undefined;
  let heading: string | undefined;
  for (const h of area.querySelectorAll("h1, h2, h3, h4")) {
    if (!(h.compareDocumentPosition(range.startContainer) & Node.DOCUMENT_POSITION_FOLLOWING) && !h.contains(range.startContainer)) break;
    heading = h.textContent?.trim().slice(0, 200) || heading;
  }
  return { snippet, heading };
}

export default function Reader({ item, compose }: { item: Item; compose: (snippet: Snippet) => void }) {
  const [file, setFile] = useState<{ text: string; guessed: boolean }>();
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<{ snippet: string; heading?: string }>();
  const area = useRef<HTMLDivElement>(null);
  const start = useRef(item.position?.scroll ?? 0);
  const url = fileUrl(item);
  const { missing } = item;
  const large = (item.size ?? 0) > LIMIT;

  // A file saved again in another program is read again. What is on screen stays until then.
  useEffect(() => {
    if (missing || large) return;
    const stop = new AbortController();
    void (async () => {
      try {
        const reply = await fetch(url, { signal: stop.signal });
        if (!reply.ok) throw Error();
        setFile(decode(await reply.arrayBuffer()));
        setError("");
      } catch {
        if (!stop.signal.aborted) setError("Không đọc được tệp. Có thể ứng dụng khác đang giữ tệp này.");
      }
    })();
    return () => stop.abort();
  }, [url, missing, large]);
  const ready = !!file;
  useEffect(() => {
    if (ready) area.current?.scrollTo({ top: start.current });
  }, [ready]);
  useEffect(() => {
    const look = () => setPicked(selected(area.current));
    document.addEventListener("selectionchange", look);
    return () => document.removeEventListener("selectionchange", look);
  }, []);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { id } = item;
  const scrolled = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const top = Math.round(area.current?.scrollTop ?? 0);
      if (top === start.current) return;
      start.current = top;
      void attempt(() => call("update", id, { position: { scroll: top } }));
    }, 900);
  }, [id]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const markdown = item.view === "markdown";
  const { head, body } = useMemo(() => (markdown ? splitHead(file?.text ?? "") : { head: "", body: file?.text ?? "" }), [file, markdown]);
  const page = useMemo(() => (markdown ? <Text>{body}</Text> : <pre className="whitespace-pre-wrap font-mono text-ui">{body}</pre>), [body, markdown]);
  const count = picked ? [...picked.snippet].length : 0;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2" role="toolbar" aria-label="Công cụ đọc">
        <Button size="sm" variant="outline" disabled={missing} onClick={() => attempt(() => call("openFile", id))}>Mở bằng trình soạn thảo</Button>
        <span role="status" className="ml-auto text-meta text-muted-foreground">
          {picked ? (count > SNIPPET_LIMIT ? "Đoạn quá dài, hãy chọn ngắn hơn" : `Đã chọn ${count} ký tự`) : "Chọn một đoạn để tạo bộ bài"}
        </span>
        <Button size="sm" disabled={!picked || count > SNIPPET_LIMIT}
          // Keeps the selection: a button takes the focus on press otherwise.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => picked && compose({ snippet: picked.snippet, sourceDocId: id, ...(picked.heading ? { headingContext: picked.heading } : {}) })}>
          <Layers /> Tạo bộ bài
        </Button>
      </div>
      {file?.guessed && <p className="border-b px-3 py-2 text-meta text-muted-foreground">Tệp không lưu bằng UTF-8 nên có thể sai dấu. Lưu lại bằng UTF-8 trong trình soạn thảo.</p>}
      {error && <p role="alert" className="border-b px-3 py-2 text-meta text-destructive">{error}</p>}
      <div ref={area} onScroll={scrolled} className="min-h-0 flex-1 overflow-auto" tabIndex={0} aria-label="Nội dung tệp">
        {large ? (
          <p className="p-8 text-center">Tệp lớn hơn 5 MB. Hãy mở bằng trình soạn thảo.</p>
        ) : file && !file.text.trim() ? (
          <p className="p-8 text-center text-muted-foreground">Tệp này đang trống. Viết nội dung trong trình soạn thảo rồi lưu, trang này tự cập nhật.</p>
        ) : (
          file && (
            <article className="sh-reading lib-reading mx-auto max-w-[78ch]">
              {head && (
                <details className="mb-6 text-meta text-muted-foreground">
                  <summary>Thông tin đầu tệp</summary>
                  <pre>{head}</pre>
                </details>
              )}
              {page}
            </article>
          )
        )}
      </div>
    </div>
  );
}
