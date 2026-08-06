"use client";

import { useState, useCallback, useTransition, useEffect, useRef } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  FileText,
  Loader2,
  AlertCircle,
  RotateCw,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { updateProgress } from "@/app/actions/items";

// Use the worker from the cdn — avoids having to copy the worker binary
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

type Props = {
  itemId: string;
  title: string;
  fileUrl: string | null;
  progressCurrent: number;
  progressTotal: number | null;
};

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const DEFAULT_ZOOM_IDX = 2; // 100%

export function DocumentDetail({
  itemId,
  title,
  fileUrl,
  progressCurrent,
  progressTotal,
}: Props) {
  const [numPages, setNumPages] = useState<number | null>(progressTotal);
  const [pageNumber, setPageNumber] = useState<number>(progressCurrent || 1);
  const [zoomIdx, setZoomIdx] = useState(DEFAULT_ZOOM_IDX);
  const [inputPage, setInputPage] = useState(String(progressCurrent || 1));
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [, startTransition] = useTransition();
  const containerRef = useRef<HTMLDivElement>(null);

  const zoom = ZOOM_STEPS[zoomIdx];

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen().catch(console.error);
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(console.error);
    }
  };

  // Autosave progress whenever page changes
  useEffect(() => {
    const t = setTimeout(() => {
      startTransition(async () => {
        await updateProgress(itemId, pageNumber);
      });
    }, 800);
    return () => clearTimeout(t);
  }, [itemId, pageNumber]);

  const onDocumentLoadSuccess = useCallback(
    ({ numPages }: { numPages: number }) => {
      setNumPages(numPages);
      // Restore last position (capped to actual page count)
      if (progressCurrent && progressCurrent <= numPages) {
        setPageNumber(progressCurrent);
        setInputPage(String(progressCurrent));
      }
    },
    [progressCurrent]
  );

  const goTo = (p: number) => {
    if (!numPages) return;
    const clamped = Math.max(1, Math.min(p, numPages));
    setPageNumber(clamped);
    setInputPage(String(clamped));
  };

  const progress =
    numPages && numPages > 0 ? Math.min(1, pageNumber / numPages) : 0;

  if (!fileUrl) {
    return (
      <div className="flex flex-col items-center justify-center h-96 rounded-xl border border-border bg-card gap-4 text-center">
        <FileText className="size-12 text-muted-foreground/30" strokeWidth={1} />
        <div>
          <p className="text-ui font-medium">Không có tệp PDF</p>
          <p className="text-meta text-muted-foreground mt-1">
            Tài liệu này không có tệp đính kèm.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className={cn(
        "flex flex-col gap-0 border-border bg-card overflow-hidden min-h-0",
        isFullscreen ? "h-screen w-screen border-0 rounded-none z-[100]" : "rounded-xl border"
      )}
    >
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-20 flex-wrap">
        {/* Page navigation */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => goTo(pageNumber - 1)}
            disabled={pageNumber <= 1}
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40 transition-colors"
            aria-label="Trang trước"
          >
            <ChevronLeft className="size-4" />
          </button>

          <div className="flex items-center gap-1 text-meta">
            <input
              value={inputPage}
              onChange={(e) => setInputPage(e.target.value)}
              onBlur={() => {
                const n = parseInt(inputPage, 10);
                if (Number.isFinite(n)) goTo(n);
                else setInputPage(String(pageNumber));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const n = parseInt(inputPage, 10);
                  if (Number.isFinite(n)) goTo(n);
                  else setInputPage(String(pageNumber));
                }
              }}
              className="tabular w-10 rounded border border-border bg-background text-center text-meta outline-none focus:ring-1 focus:ring-ring py-0.5"
              aria-label="Số trang"
            />
            {numPages && (
              <span className="text-muted-foreground">/ {numPages}</span>
            )}
          </div>

          <button
            onClick={() => goTo(pageNumber + 1)}
            disabled={!numPages || pageNumber >= numPages}
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40 transition-colors"
            aria-label="Trang sau"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>

        {/* Progress bar */}
        {numPages && numPages > 0 && (
          <div className="flex-1 min-w-[80px]">
            <div
              className="h-1.5 rounded-full bg-progress-track overflow-hidden"
              role="progressbar"
              aria-valuenow={Math.round(progress * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full bg-progress rounded-full transition-all duration-300"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
          </div>
        )}
        {numPages && (
          <span className="tabular text-utility text-progress-text font-medium">
            {Math.round(progress * 100)}%
          </span>
        )}

        {/* Zoom controls */}
        <div className="flex items-center gap-1 ml-auto">
          <button
            onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
            disabled={zoomIdx === 0}
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40 transition-colors"
            aria-label="Thu nhỏ"
          >
            <ZoomOut className="size-4" />
          </button>
          <span className="tabular text-utility text-muted-foreground w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
            disabled={zoomIdx === ZOOM_STEPS.length - 1}
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40 transition-colors"
            aria-label="Phóng to"
          >
            <ZoomIn className="size-4" />
          </button>
          <button
            onClick={() => setZoomIdx(DEFAULT_ZOOM_IDX)}
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            aria-label="Đặt lại zoom"
            title="Đặt lại 100%"
          >
            <RotateCw className="size-3.5" />
          </button>
          
          <div className="w-px h-5 bg-border mx-1" />
          
          <button
            onClick={toggleFullscreen}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors text-utility font-medium",
              isFullscreen 
                ? "bg-primary/10 text-primary hover:bg-primary/20" 
                : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}
            title="Chế độ đọc (Toàn màn hình)"
          >
            {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            <span className="hidden sm:inline">Chế độ đọc</span>
          </button>
        </div>
      </div>

      {/* PDF Canvas */}
      <div className="overflow-auto flex-1 bg-muted/40 flex justify-center p-4">
        <Document
          file={fileUrl}
          onLoadSuccess={onDocumentLoadSuccess}
          loading={
            <div className="flex flex-col items-center justify-center h-64 gap-3 text-muted-foreground">
              <Loader2 className="size-8 animate-spin" />
              <span className="text-meta">Đang tải PDF…</span>
            </div>
          }
          error={
            <div className="flex flex-col items-center justify-center h-64 gap-3">
              <AlertCircle className="size-8 text-destructive/60" />
              <div className="text-center">
                <p className="text-ui font-medium text-destructive">Không tải được PDF</p>
                <p className="text-meta text-muted-foreground mt-1">
                  Kiểm tra tệp hoặc thử lại.
                </p>
              </div>
            </div>
          }
          className={cn("transition-all duration-200")}
        >
          <Page
            pageNumber={pageNumber}
            scale={zoom}
            className="shadow-lg rounded overflow-hidden"
            loading={
              <div
                className="flex items-center justify-center bg-white rounded shadow-lg"
                style={{ width: 600 * zoom, height: 800 * zoom }}
              >
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
              </div>
            }
          />
        </Document>
      </div>

      {/* Title bar at bottom */}
      <div className="px-4 py-2 border-t border-border bg-card/80 text-meta text-muted-foreground truncate">
        {title}
      </div>
    </div>
  );
}
