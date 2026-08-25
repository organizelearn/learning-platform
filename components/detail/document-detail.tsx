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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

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
  const pct = Math.round(progress * 100);

  if (!fileUrl) {
    return (
      <div className="flex flex-col items-center justify-center h-96 rounded-3xl border border-dashed border-border/80 bg-card/60 gap-4 text-center p-8">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground/60">
          <FileText className="size-7" />
        </div>
        <div>
          <p className="text-base font-semibold text-foreground">Không có tệp PDF đính kèm</p>
          <p className="text-xs text-muted-foreground mt-1">
            Tài liệu này được tạo từ ghi chú hoặc liên kết ngoài.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className={cn(
        "flex flex-col border-border/80 bg-card overflow-hidden min-h-0 shadow-sm transition-all",
        isFullscreen ? "h-screen w-screen border-0 rounded-none z-[100]" : "rounded-3xl border"
      )}
    >
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-border/80 bg-card/90 backdrop-blur-md sticky top-0 z-20 flex-wrap">
        {/* Page navigation */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => goTo(pageNumber - 1)}
                disabled={pageNumber <= 1}
                className="rounded-lg"
              >
                <ChevronLeft className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Trang trước</TooltipContent>
          </Tooltip>

          <div className="flex items-center gap-1.5 text-xs">
            <Input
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
              className="tabular w-12 h-7 rounded-lg text-center text-xs font-medium px-1 bg-background"
              aria-label="Số trang"
            />
            {numPages && (
              <span className="text-muted-foreground">/ {numPages}</span>
            )}
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => goTo(pageNumber + 1)}
                disabled={!numPages || pageNumber >= numPages}
                className="rounded-lg"
              >
                <ChevronRight className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Trang sau</TooltipContent>
          </Tooltip>
        </div>

        {/* Progress bar */}
        {numPages && numPages > 0 && (
          <div className="flex items-center gap-2 flex-1 min-w-[120px] max-w-xs">
            <Progress value={pct} className="h-1.5 rounded-full flex-1" />
            <span className="tabular text-xs text-progress-text font-bold">
              {pct}%
            </span>
          </div>
        )}

        {/* Zoom controls */}
        <div className="flex items-center gap-1 ml-auto">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
                disabled={zoomIdx === 0}
                className="rounded-lg"
              >
                <ZoomOut className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Thu nhỏ</TooltipContent>
          </Tooltip>

          <span className="tabular text-xs text-muted-foreground w-12 text-center font-mono">
            {Math.round(zoom * 100)}%
          </span>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
                disabled={zoomIdx === ZOOM_STEPS.length - 1}
                className="rounded-lg"
              >
                <ZoomIn className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Phóng to</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => setZoomIdx(DEFAULT_ZOOM_IDX)}
                className="rounded-lg"
              >
                <RotateCw className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Đặt lại 100%</TooltipContent>
          </Tooltip>
          
          <div className="w-px h-4 bg-border/80 mx-1" />
          
          <Button
            variant={isFullscreen ? "secondary" : "outline"}
            size="xs"
            onClick={toggleFullscreen}
            className="rounded-xl gap-1.5"
          >
            {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            <span className="hidden sm:inline text-xs">Chế độ đọc</span>
          </Button>
        </div>
      </div>

      {/* PDF Canvas Area */}
      <div className="overflow-auto flex-1 bg-muted/30 flex justify-center p-4 sm:p-6 min-h-[500px]">
        <Document
          file={fileUrl}
          onLoadSuccess={onDocumentLoadSuccess}
          loading={
            <div className="flex flex-col items-center justify-center h-64 gap-3 text-muted-foreground">
              <Loader2 className="size-8 animate-spin text-primary" />
              <span className="text-xs font-medium">Đang tải PDF…</span>
            </div>
          }
          error={
            <div className="flex flex-col items-center justify-center h-64 gap-3">
              <AlertCircle className="size-8 text-destructive/60" />
              <div className="text-center">
                <p className="text-sm font-semibold text-destructive">Không thể mở tệp PDF</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Kiểm tra liên kết hoặc định dạng tệp.
                </p>
              </div>
            </div>
          }
          className="transition-all duration-200"
        >
          <Page
            pageNumber={pageNumber}
            scale={zoom}
            className="shadow-xl rounded-xl overflow-hidden ring-1 ring-border/30 bg-white"
            loading={
              <div
                className="flex items-center justify-center bg-white rounded-xl shadow-lg"
                style={{ width: 600 * zoom, height: 800 * zoom }}
              >
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
              </div>
            }
          />
        </Document>
      </div>

      {/* Title bar at bottom */}
      <div className="px-4 py-2 border-t border-border/80 bg-card/90 text-xs text-muted-foreground truncate font-medium">
        {title}
      </div>
    </div>
  );
}
