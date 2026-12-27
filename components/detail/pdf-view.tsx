"use client";

import { useEffect, useRef, useState } from "react";
import { Document, Page } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { ChevronLeft, ChevronRight, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Progress } from "../ui/progress";

const zooms = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

/** Shows a PDF. Whoever uses it sets the address of the PDF.js worker and saves the page. */
export default function PdfView({ file, place, save, error = "", options }: {
  file: string;
  // The page where reading stopped, or null when it was never saved.
  place: number | null;
  save: (page: number, total: number) => Promise<boolean>;
  error?: string;
  // Extra data of PDF.js, such as character maps. Keep the same object between renders.
  options?: React.ComponentProps<typeof Document>["options"];
}) {
  const first = place || 1;
  const [page, setPage] = useState(first);
  const [typed, type] = useState(String(first));
  const [total, setTotal] = useState<number>();
  const [zoom, setZoom] = useState(2);
  const [width, setWidth] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const saved = useRef(place);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.min(900, entry.contentRect.width)));
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);
  // Turning a page is progress. Only opening the file is not.
  useEffect(() => {
    if (!total || page === saved.current || (saved.current === null && page === 1)) return;
    const timer = setTimeout(async () => { if (await save(page, total)) saved.current = page; }, 800);
    return () => clearTimeout(timer);
  }, [page, total, save]);

  function go(target: number) {
    const next = total && Number.isInteger(target) ? Math.max(1, Math.min(target, total)) : page;
    setPage(next);
    type(String(next));
    area.current?.scrollTo({ top: 0 });
  }
  return (
    <div ref={frame} className="flex h-[78dvh] flex-col overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-1 border-b p-2">
        <Button size="icon" variant="ghost" aria-label="Trang trước" disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft /></Button>
        <form onSubmit={(event) => { event.preventDefault(); go(Number(typed)); }}>
          <Input aria-label="Số trang" inputMode="numeric" className="tabular w-14 text-center" value={typed}
            onChange={(e) => type(e.target.value)} onBlur={() => go(Number(typed))} />
        </form>
        <span className="tabular text-meta text-muted-foreground">/ {total ?? "…"}</span>
        <Button size="icon" variant="ghost" aria-label="Trang sau" disabled={!total || page >= total} onClick={() => go(page + 1)}><ChevronRight /></Button>
        {total && (
          <span className="flex min-w-24 flex-1 items-center gap-2 px-2">
            <Progress aria-label="Tiến độ đọc" value={(100 * page) / total} className="[&>*]:bg-progress" />
            <span className="tabular text-meta text-progress-text">{Math.round((100 * page) / total)}%</span>
          </span>
        )}
        <Button size="icon" variant="ghost" aria-label="Thu nhỏ" disabled={!zoom} onClick={() => setZoom(zoom - 1)}><ZoomOut /></Button>
        <Button size="icon" variant="ghost" aria-label="Phóng to" disabled={zoom === zooms.length - 1} onClick={() => setZoom(zoom + 1)}><ZoomIn /></Button>
        <Button size="icon" variant="ghost" aria-label="Đọc toàn màn hình" onClick={() =>
          void (document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen())}><Maximize2 /></Button>
      </div>
      {error && <p role="alert" className="border-b px-3 py-2 text-meta text-destructive">{error}</p>}
      <div ref={area} className="min-h-0 flex-1 overflow-auto bg-muted">
        {width > 0 && (
          <Document file={file} options={options} loading={<p className="p-8 text-center">Đang tải tệp…</p>}
            error={<p role="alert" className="p-8 text-center">Không đọc được tệp ở đây. Bấm Mở tệp để xem bằng ứng dụng khác.</p>}
            onLoadSuccess={({ numPages }) => {
              setTotal(numPages);
              if (page > numPages) { setPage(numPages); type(String(numPages)); }
            }}>
            <Page pageNumber={page} width={width * zooms[zoom]} className="mx-auto w-fit" loading="" />
          </Document>
        )}
      </div>
    </div>
  );
}
