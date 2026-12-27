import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Layers, X } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { attempt, call, fileUrl, type Item } from "./bridge";
import { createSlugger, matchHeadingId, resolveLibraryLink, type TocEntry } from "./markdown-links";

export type Snippet = { snippet: string; sourceDocId: string; headingContext?: string };
const LIMIT = 5 * 1024 * 1024;
export const SNIPPET_LIMIT = 20_000;
const TOC_INLINE_MIN_WIDTH = 720;
const TOC_WIDTH_KEY = "study-lib-toc-width";
const TOC_MIN = 180;
const TOC_DEFAULT = 236;
const TOC_MAX = 380;
const clampToc = (w: number) => Math.max(TOC_MIN, Math.min(TOC_MAX, Math.round(w)));
const readTocWidth = (): number | undefined => {
  try {
    const raw = Number(localStorage.getItem(TOC_WIDTH_KEY));
    return Number.isFinite(raw) && raw >= TOC_MIN ? clampToc(raw) : undefined;
  } catch {
    return undefined;
  }
};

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

export default function Reader({
  item,
  items = [],
  targetHash,
  hashNonce = 0,
  tocOpen = true,
  setTocOpen,
  onTocCount,
  openItem,
  compose,
}: {
  item: Item;
  items?: Item[];
  targetHash?: string;
  hashNonce?: number;
  tocOpen?: boolean;
  setTocOpen?: (open: boolean) => void;
  onTocCount?: (count: number, wide: boolean) => void;
  openItem?: (id: string, hash?: string) => void;
  compose: (snippet: Snippet) => void;
}) {
  const [file, setFile] = useState<{ text: string; guessed: boolean }>();
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<{ snippet: string; heading?: string }>();
  const [toc, setToc] = useState<TocEntry[]>([]);
  const [activeId, setActiveId] = useState("");
  const [wideReader, setWideReader] = useState(true);
  const [tocWidth, setTocWidth] = useState<number | undefined>(readTocWidth);
  const [resizingToc, setResizingToc] = useState(false);

  const shellRef = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);
  const tocAsideRef = useRef<HTMLElement>(null);
  const tocListRef = useRef<HTMLOListElement>(null);
  const tocRef = useRef<TocEntry[]>([]);

  const persistTocWidth = useCallback((w: number | undefined) => {
    if (w === undefined) {
      setTocWidth(undefined);
      try { localStorage.removeItem(TOC_WIDTH_KEY); } catch { /* noop */ }
      return;
    }
    const next = clampToc(w);
    setTocWidth(next);
    try { localStorage.setItem(TOC_WIDTH_KEY, String(next)); } catch { /* noop */ }
  }, []);

  const currentTocWidth = () => Math.round(tocAsideRef.current?.getBoundingClientRect().width ?? tocWidth ?? TOC_DEFAULT);

  const startResizeToc = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const initial = Math.round(tocAsideRef.current?.getBoundingClientRect().width ?? tocWidth ?? TOC_DEFAULT);
    const startX = e.clientX;
    setResizingToc(true);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const maxDynamic = () => Math.min(TOC_MAX, Math.max(TOC_MIN, Math.floor((shellRef.current?.clientWidth ?? 900) * 0.42)));
    let latest = initial;
    const onMove = (ev: PointerEvent) => {
      latest = Math.max(TOC_MIN, Math.min(maxDynamic(), Math.round(initial + (startX - ev.clientX))));
      setTocWidth(latest);
    };
    const onUp = () => {
      setResizingToc(false);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      persistTocWidth(latest);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }, [tocWidth, persistTocWidth]);
  const start = useRef(item.position?.scroll ?? 0);
  const consumedHash = useRef<string>("");
  const highlightTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const url = fileUrl(item);
  const { id, missing } = item;
  const large = (item.size ?? 0) > LIMIT;
  const markdown = item.view === "markdown";

  // Adapt TOC layout to the reader's own width rather than only the window width.
  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    const syncWidth = (width: number) => setWideReader(width >= TOC_INLINE_MIN_WIDTH);
    syncWidth(el.clientWidth);
    const observer = new ResizeObserver((entries) => {
      const width = entries.at(-1)?.contentRect.width;
      if (typeof width === "number") syncWidth(width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    onTocCount?.(markdown ? toc.length : 0, wideReader);
  }, [markdown, toc.length, wideReader, onTocCount]);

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
  const { head, body } = useMemo(() => (markdown ? splitHead(file?.text ?? "") : { head: "", body: file?.text ?? "" }), [file, markdown]);

  const scrollToHeading = useCallback((headingId: string, instant = false) => {
    const container = area.current;
    const article = articleRef.current;
    if (!container || !article) return false;
    const target = [...article.querySelectorAll<HTMLElement>("h1, h2, h3, h4")].find((el) => el.id === headingId);
    if (!target) return false;

    const top = Math.max(0, target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 20);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({ top, behavior: instant || reduced ? "auto" : "smooth" });
    setActiveId(headingId);
    target.focus({ preventScroll: true });

    clearTimeout(highlightTimer.current);
    article.querySelectorAll(".lib-heading-target").forEach((el) => el.classList.remove("lib-heading-target"));
    target.classList.add("lib-heading-target");
    highlightTimer.current = setTimeout(() => target.classList.remove("lib-heading-target"), 1600);
    return true;
  }, []);

  const jumpToHash = useCallback(
    (rawHash: string, instant = false) => {
      const matched = matchHeadingId(tocRef.current, rawHash);
      if (matched && scrollToHeading(matched, instant)) return true;
      toast.info(`Không tìm thấy mục "#${rawHash}" trong tệp này.`);
      return false;
    },
    [scrollToHeading],
  );

  // Assign deterministic heading IDs, tabindex="-1", and build the Table of Contents.
  useLayoutEffect(() => {
    if (!markdown || !ready || !articleRef.current) {
      tocRef.current = [];
      setToc([]);
      setActiveId("");
      return;
    }
    const slug = createSlugger();
    const entries: TocEntry[] = [];
    for (const heading of articleRef.current.querySelectorAll<HTMLElement>("h1, h2, h3, h4")) {
      const text = heading.textContent?.trim() ?? "";
      if (!text) continue;
      const headingId = slug(text);
      heading.id = headingId;
      heading.tabIndex = -1;
      entries.push({ id: headingId, text, level: Number(heading.tagName.slice(1)) });
    }
    tocRef.current = entries;
    setToc(entries);
    setActiveId((prev) => (entries.some((e) => e.id === prev) ? prev : entries[0]?.id ?? ""));

    const hashKey = targetHash ? `${id}:${hashNonce}:${targetHash}` : "";
    if (targetHash && hashKey !== consumedHash.current) {
      consumedHash.current = hashKey;
      const matched = matchHeadingId(entries, targetHash);
      if (matched) scrollToHeading(matched, true);
    }
  }, [markdown, ready, body, id, targetHash, hashNonce, scrollToHeading]);

  // Restore saved scroll position once on initial load (unless opening directly to a #hash).
  useEffect(() => {
    if (!ready || targetHash) return;
    area.current?.scrollTo({ top: start.current });
  }, [ready, targetHash]);

  // Scrollspy: keep activeId & aria-current synchronized with scroll position.
  useEffect(() => {
    const container = area.current;
    const article = articleRef.current;
    if (!markdown || !toc.length || !container || !article) return;

    let frame = 0;
    const syncActive = () => {
      frame = 0;
      const headings = [...article.querySelectorAll<HTMLElement>("h1[id], h2[id], h3[id], h4[id]")];
      if (!headings.length) return;
      const offset = container.getBoundingClientRect().top + 48;
      let current = headings[0].id;
      for (const h of headings) {
        if (h.getBoundingClientRect().top <= offset) current = h.id;
        else break;
      }
      setActiveId(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(syncActive);
    };
    const onScrollEnd = () => {
      syncActive();
      const activeLink = tocListRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
      activeLink?.scrollIntoView({ block: "nearest" });
    };

    syncActive();
    container.addEventListener("scroll", onScroll, { passive: true });
    container.addEventListener("scrollend", onScrollEnd, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      container.removeEventListener("scroll", onScroll);
      container.removeEventListener("scrollend", onScrollEnd);
    };
  }, [markdown, toc]);

  // Close compact TOC drawer on Escape.
  const hasToc = markdown && toc.length > 0;
  const showInlineToc = hasToc && wideReader && tocOpen;
  const showDrawerToc = hasToc && !wideReader && tocOpen;

  useEffect(() => {
    if (!showDrawerToc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTocOpen?.(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showDrawerToc, setTocOpen]);

  useEffect(() => {
    const look = () => setPicked(selected(area.current));
    document.addEventListener("selectionchange", look);
    return () => document.removeEventListener("selectionchange", look);
  }, []);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scrolled = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const top = Math.round(area.current?.scrollTop ?? 0);
      if (top === start.current) return;
      start.current = top;
      void attempt(() => call("update", id, { position: { scroll: top } }));
    }, 900);
  }, [id]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(highlightTimer.current);
    },
    [],
  );

  const page = useMemo(() => {
    if (!markdown) return <pre className="whitespace-pre-wrap font-mono text-ui">{body}</pre>;
    return (
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          img: () => null,
          a: ({ href, children }) => {
            const resolved = resolveLibraryLink(item.folder, href ?? "", items);
            if (resolved.kind === "unsafe") return <span>{children}</span>;
            if (resolved.kind === "external") {
              return (
                <a
                  href={resolved.url}
                  className="lib-link lib-link-external"
                  title={`Mở trình duyệt: ${resolved.url}`}
                  onClick={(e) => {
                    e.preventDefault();
                    void attempt(() => call("openUrl", resolved.url));
                  }}
                >
                  {children}
                  <ExternalLink className="lib-link-icon" aria-hidden />
                </a>
              );
            }
            if (resolved.kind === "anchor") {
              return (
                <a
                  href={`#${resolved.hash}`}
                  className="lib-link"
                  onClick={(e) => {
                    e.preventDefault();
                    jumpToHash(resolved.hash);
                  }}
                >
                  {children}
                </a>
              );
            }
            if (resolved.kind === "item") {
              return (
                <a
                  href={href}
                  className="lib-link lib-link-internal"
                  title={`Mở ${resolved.item.path}${resolved.hash ? "#" + resolved.hash : ""}`}
                  onClick={(e) => {
                    e.preventDefault();
                    openItem?.(resolved.item.id, resolved.hash);
                  }}
                >
                  {children}
                </a>
              );
            }
            return (
              <a
                href={href}
                className="lib-link lib-link-missing"
                title={`Không tìm thấy trong thư viện: ${resolved.target}`}
                onClick={(e) => {
                  e.preventDefault();
                  toast.info(`Không tìm thấy tệp "${resolved.target}" trong thư viện.`);
                }}
              >
                {children}
              </a>
            );
          },
        }}
      >
        {body}
      </Markdown>
    );
  }, [body, markdown, item.folder, items, openItem, jumpToHash]);

  const minLevel = useMemo(() => (toc.length ? Math.min(...toc.map((t) => t.level)) : 1), [toc]);
  const count = picked ? [...picked.snippet].length : 0;

  const renderTocList = (closeAfterClick: boolean) => (
    <ol ref={tocListRef} className="lib-toc-list space-y-0.5">
      {toc.map((entry) => {
        const depth = Math.max(0, entry.level - minLevel);
        const active = entry.id === activeId;
        return (
          <li key={entry.id}>
            <a
              href={`#${entry.id}`}
              aria-current={active ? "true" : undefined}
              data-active={active ? "true" : undefined}
              style={{ paddingLeft: 10 + depth * 12 }}
              className="lib-toc-link"
              onClick={(e) => {
                e.preventDefault();
                scrollToHeading(entry.id);
                if (closeAfterClick) setTocOpen?.(false);
              }}
            >
              {entry.text}
            </a>
          </li>
        );
      })}
    </ol>
  );

  return (
    <div ref={shellRef} className="lib-reader-shell relative flex min-h-0 flex-1 flex-col overflow-hidden bg-card">
      {file?.guessed && (
        <p className="border-b px-4 py-1.5 text-meta text-muted-foreground">
          Tệp không lưu bằng UTF-8 nên có thể sai dấu. Lưu lại bằng UTF-8 trong trình soạn thảo.
        </p>
      )}
      {error && (
        <p role="alert" className="border-b px-4 py-1.5 text-meta text-destructive">
          {error}
        </p>
      )}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div ref={area} onScroll={scrolled} className="min-h-0 min-w-0 flex-1 overflow-y-auto" tabIndex={0} aria-label="Nội dung tệp">
          {large ? (
            <p className="p-8 text-center">Tệp lớn hơn 5 MB. Hãy mở bằng trình soạn thảo.</p>
          ) : file && !file.text.trim() ? (
            <p className="p-8 text-center text-muted-foreground">
              Tệp này đang trống. Viết nội dung trong trình soạn thảo rồi lưu, trang này tự cập nhật.
            </p>
          ) : (
            file && (
              <article ref={articleRef} className="sh-reading lib-reading mx-auto max-w-[74ch]">
                {head && (
                  <details className="mb-5 rounded-lg border border-border/70 bg-muted/30 px-3 py-1.5 text-meta text-muted-foreground">
                    <summary className="cursor-pointer select-none font-medium">Thông tin đầu tệp</summary>
                    <pre className="mt-2 overflow-x-auto text-xs">{head}</pre>
                  </details>
                )}
                {page}
              </article>
            )
          )}
        </div>
        {showInlineToc && (
          <aside
            ref={tocAsideRef}
            id="lib-toc-panel"
            aria-label="Mục lục"
            style={tocWidth !== undefined ? { width: `min(${tocWidth}px, 42cqi)` } : undefined}
            className="lib-toc-inline"
          >
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Kéo để chỉnh độ rộng mục lục"
              aria-valuemin={TOC_MIN}
              aria-valuemax={TOC_MAX}
              aria-valuenow={tocWidth ?? TOC_DEFAULT}
              tabIndex={0}
              title="Kéo để chỉnh độ rộng mục lục · Nhấp đúp để tự động co giãn"
              data-dragging={resizingToc ? "true" : undefined}
              onPointerDown={startResizeToc}
              onDoubleClick={() => persistTocWidth(undefined)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") { e.preventDefault(); persistTocWidth(currentTocWidth() + 16); }
                else if (e.key === "ArrowRight") { e.preventDefault(); persistTocWidth(currentTocWidth() - 16); }
                else if (e.key === "Home") { e.preventDefault(); persistTocWidth(TOC_MIN); }
                else if (e.key === "End") { e.preventDefault(); persistTocWidth(TOC_MAX); }
                else if (e.key === "Enter") { e.preventDefault(); persistTocWidth(undefined); }
              }}
              className="lib-resizer-left"
            />
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">Mục lục</span>
              <Button size="icon-xs" variant="ghost" aria-label="Ẩn mục lục" title="Ẩn mục lục" onClick={() => setTocOpen?.(false)}>
                <X className="size-3.5" />
              </Button>
            </div>
            {renderTocList(false)}
          </aside>
        )}
        {showDrawerToc && (
          <>
            <div
              className="absolute inset-0 z-20 bg-black/25 backdrop-blur-[1px]"
              aria-hidden
              onClick={() => setTocOpen?.(false)}
            />
            <aside id="lib-toc-panel" aria-label="Mục lục" className="lib-toc-drawer">
              <div className="mb-3 flex items-center justify-between border-b border-border/60 pb-2.5">
                <span className="text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">Mục lục · {toc.length}</span>
                <Button size="icon-xs" variant="ghost" aria-label="Đóng mục lục" onClick={() => setTocOpen?.(false)}>
                  <X className="size-3.5" />
                </Button>
              </div>
              {renderTocList(true)}
            </aside>
          </>
        )}
      </div>

      {/* Contextual selection pill: stays out of the way until the reader highlights text. */}
      {picked && (
        <div
          role="toolbar"
          aria-label="Công cụ đoạn đã chọn"
          className="lib-selection-bar"
        >
          <span role="status" className="text-meta text-muted-foreground">
            {count > SNIPPET_LIMIT ? "Đoạn quá dài, hãy chọn ngắn hơn" : `Đã chọn ${count} ký tự`}
          </span>
          <Button
            size="sm"
            disabled={count > SNIPPET_LIMIT}
            // Keeps the selection: a button takes the focus on press otherwise.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              compose({ snippet: picked.snippet, sourceDocId: id, ...(picked.heading ? { headingContext: picked.heading } : {}) })
            }
          >
            <Layers /> Tạo bộ bài
          </Button>
        </div>
      )}
    </div>
  );
}
