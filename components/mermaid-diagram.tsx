"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Code2, Copy, Expand, Maximize, Minus, Plus, Workflow, X } from "lucide-react";
import Image from "next/image";

let engine: Promise<typeof import("mermaid").default> | undefined;
let serial = 0;
function loadEngine() {
  engine ??= import("mermaid")
    .then(({ default: mermaid }) => {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        htmlLabels: false,
        suppressErrorRendering: true,
        maxTextSize: 50000,
        maxEdges: 500,
        theme: "neutral",
        fontFamily: "Arial, sans-serif",
        themeVariables: {
          primaryColor: "#e1f1ec",
          primaryTextColor: "#163f38",
          primaryBorderColor: "#318271",
          lineColor: "#557571",
        },
      });
      return mermaid;
    })
    .catch((e) => {
      engine = undefined;
      throw e;
    });
  return engine;
}

type Diagram = { url: string; width: number; height: number; label: string };
// Some imported notes use flowchart labels without quotes or sequence-style
// arrows in a flowchart. Only retry legacy notation when the original fails.
function legacyLabels(code: string) {
  if (/^(flowchart|graph)\b/i.test(code.trimStart())) {
    return code
      .replace(/-->>(?=\|)/g, "-->")
      .replace(/==+="([^"\n]+)"==+>/g, '==>|"$1"|')
      .replace(/\|([^|\n"]+)\|/g, '|"$1"|')
      .replace(/(\b[\w-]+)\[((?:[^[\]"\n]|\[[^\]\n]*\])+)\]/g, (raw, id: string, label: string) => {
        const clean = label.trim();
        if (/^[(/\\[]/.test(clean) || !/[()[\]{}<>]|\\n/.test(clean)) return raw;
        return id + '["' + clean.replaceAll("\\n", "<br/>") + '"]';
      });
  }
  if (/^sequenceDiagram\b/i.test(code.trimStart())) {
    return code.replace(/^(\s*\S+->>?\S+:\s+.*)$/gm, (line) => line.replace(/;(?!\s*$)/g, "#59;"));
  }
  if (/^classDiagram\b/i.test(code.trimStart())) {
    return code.replace(/( : [^:\n]+):(?=\w)/g, "$1#58;");
  }
  if (/^mindmap\b/i.test(code.trimStart())) {
    return code.replace(/\["([^"\n]+)"\s*-->\s*([^\]\n]+)\]/g, '["$1 → $2"]');
  }
  return code;
}

async function render(source: string, signal: AbortSignal): Promise<Diagram> {
  // Do not let documents supply renderer configuration, remote images or CSS URLs.
  if (
    !source.trim() ||
    source.length > 50000 ||
    /%%\s*\{|^\s*---\s*$|<\s*(?:img|image|script|iframe)\b|url\s*\(\s*[^#\s]|\bimg\s*:/im.test(source)
  )
    throw Error();
  const mermaid = await loadEngine();
  signal.throwIfAborted();
  const id = "study-diagram-" + ++serial;
  const stage = document.createElement("div");
  stage.style.cssText =
    "position:fixed;inset:0 auto auto -20000px;width:1200px;visibility:hidden;pointer-events:none";
  stage.setAttribute("aria-hidden", "true");
  document.body.appendChild(stage);
  try {
    const code = source.replace(/"[^"\n]*"/g, (s) => s.replaceAll("\\n", "<br/>"));
    const { svg } = await mermaid.render(id, code, stage).catch((error: unknown) => {
      const fallback = legacyLabels(code);
      if (fallback === code || signal.aborted) throw error;
      stage.replaceChildren();
      return mermaid.render(id + "-compat", fallback, stage);
    });
    signal.throwIfAborted();
    // Keep the final SVG outside the page DOM. No scripts, callbacks or active links.
    const node = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
    if (node.localName !== "svg") throw Error();
    const dims = node
      .getAttribute("viewBox")
      ?.trim()
      .split(/[\s,]+/)
      .map(Number);
    const width = Math.ceil(dims?.[2] || 800),
      height = Math.ceil(dims?.[3] || 480);
    if (width <= 0 || height <= 0 || !Number.isFinite(width + height)) throw Error();
    node.setAttribute("width", String(width));
    node.setAttribute("height", String(height));
    node.style.removeProperty("max-width");
    const title =
      node.querySelector("title")?.textContent || source.match(/^\s*(?:accTitle:|title\s+)\s*(.+)$/im)?.[1];
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(node)], { type: "image/svg+xml" }),
    );
    return { url, width, height, label: title || "Sơ đồ Mermaid" };
  } finally {
    stage.remove();
  }
}

export function MermaidDiagram({ source }: { source: string }) {
  const area = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [diagram, setDiagram] = useState<Diagram>();
  const [error, setError] = useState(false);
  const [code, showCode] = useState(false);
  const [copy, setCopy] = useState("");
  const [zoom, setZoom] = useState(100);
  useEffect(() => {
    const controller = new AbortController();
    let image: Diagram | undefined;
    const start = async () => {
      try {
        image = await render(source, controller.signal);
        if (controller.signal.aborted) URL.revokeObjectURL(image.url);
        else setDiagram(image);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void start();
        }
      },
      { rootMargin: "450px" },
    );
    observer.observe(area.current!);
    return () => {
      controller.abort();
      observer.disconnect();
      if (image) URL.revokeObjectURL(image.url);
    };
  }, [source]);
  const picture = diagram && (
    <Image
      unoptimized
      src={diagram.url}
      width={diagram.width}
      height={diagram.height}
      alt={diagram.label}
      onError={() => setError(true)}
    />
  );
  return (
    <figure ref={area} className="kb-diagram">
      <figcaption>
        <span>
          <Workflow size={16} />
          Mermaid
        </span>
        {!error && (
          <button type="button" aria-pressed={code} onClick={() => showCode(!code)}>
            <Code2 size={16} />
            {code ? "Sơ đồ" : "Mã nguồn"}
          </button>
        )}
        {(code || error) && (
          <button
            type="button"
            title="Sao chép mã"
            aria-label="Sao chép mã"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(source);
                setCopy("Đã chép");
              } catch {
                setCopy("Không thể sao chép");
              }
              setTimeout(() => setCopy(""), 1800);
            }}
          >
            {copy === "Đã chép" ? <Check size={16} /> : <Copy size={16} />}
            <span role="status">{copy}</span>
          </button>
        )}
        {diagram && !error && !code && (
          <button
            type="button"
            title="Phóng to sơ đồ"
            aria-label="Phóng to sơ đồ"
            onClick={() => {
              setZoom(100);
              dialog.current?.showModal();
            }}
          >
            <Expand size={16} />
          </button>
        )}
      </figcaption>
      {error && <p role="status">Không thể vẽ sơ đồ. Bạn có thể xem mã nguồn bên dưới.</p>}
      {code || error ? (
        <pre dir="ltr">
          <code>{source}</code>
        </pre>
      ) : (
        <div className="kb-graph" aria-busy={!diagram}>
          {picture || <span role="status">Đang chuẩn bị sơ đồ…</span>}
        </div>
      )}
      {diagram && !error && (
        <dialog
          ref={dialog}
          aria-label="Xem sơ đồ"
          onClick={(e) => {
            if (e.target === e.currentTarget) dialog.current?.close();
          }}
        >
          <div className="kb-zoom">
            <button type="button" aria-label="Thu nhỏ" disabled={zoom <= 25} onClick={() => setZoom(zoom - 25)}>
              <Minus size={17} />
            </button>
            <output>{zoom}%</output>
            <button type="button" aria-label="Phóng to" disabled={zoom >= 400} onClick={() => setZoom(zoom + 25)}>
              <Plus size={17} />
            </button>
            <button type="button" title="Vừa màn hình" aria-label="Vừa màn hình" onClick={() => setZoom(100)}>
              <Maximize size={17} />
            </button>
            <button type="button" autoFocus aria-label="Đóng sơ đồ" onClick={() => dialog.current?.close()}>
              <X size={18} />
            </button>
          </div>
          <div className="kb-graph" tabIndex={0} role="region" aria-label="Nội dung sơ đồ">
            <div style={{ width: zoom + "%" }}>{picture}</div>
          </div>
        </dialog>
      )}
    </figure>
  );
}
