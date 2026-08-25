"use client";

import { useRef, useState, useEffect, useCallback, useTransition } from "react";
import Image from "next/image";
import { PlayCircle, AlertCircle, ExternalLink, Video } from "lucide-react";
import { updateProgress } from "@/app/actions/items";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Props = {
  itemId: string;
  title: string;
  thumbnailUrl?: string | null;
  description?: string | null;
  embedUrl: string | null;
  directUrl: string | null;
  progressCurrent: number;
  progressTotal: number | null;
};

export function VideoDetail({
  itemId,
  title,
  thumbnailUrl,
  description,
  embedUrl,
  directUrl,
  progressCurrent,
  progressTotal,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [, startTransition] = useTransition();
  const [saveTimer, setSaveTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  // Restore position for native video
  useEffect(() => {
    if (videoRef.current && progressCurrent > 0) {
      videoRef.current.currentTime = progressCurrent;
    }
  }, [progressCurrent]);

  const scheduleProgressSave = useCallback(
    (seconds: number) => {
      if (saveTimer) clearTimeout(saveTimer);
      const t = setTimeout(() => {
        startTransition(async () => {
          await updateProgress(itemId, Math.floor(seconds));
        });
      }, 2000);
      setSaveTimer(t);
    },
    [itemId, saveTimer]
  );

  // Track YouTube progress
  useEffect(() => {
    if (!embedUrl || !embedUrl.includes("youtube.com")) return;
    
    const handleMessage = (e: MessageEvent) => {
      if (e.origin !== "https://www.youtube.com") return;
      try {
        const data = JSON.parse(e.data);
        if (data.event === "infoDelivery" && data.info && data.info.currentTime !== undefined) {
          scheduleProgressSave(data.info.currentTime);
        }
      } catch {}
    };

    window.addEventListener("message", handleMessage);
    
    const timer = setInterval(() => {
      if (iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          JSON.stringify({ event: "listening" }),
          "https://www.youtube.com"
        );
      }
    }, 5000);

    return () => {
      window.removeEventListener("message", handleMessage);
      clearInterval(timer);
    };
  }, [embedUrl, scheduleProgressSave]);

  const progressPct =
    progressTotal && progressTotal > 0
      ? Math.round(Math.min(1, progressCurrent / progressTotal) * 100)
      : null;

  // ── YouTube / Vimeo embed ──────────────────────────────────────────────────
  if (embedUrl) {
    // Append enablejsapi=1 for YouTube tracking
    const finalEmbedUrl = embedUrl.includes("youtube.com") 
      ? embedUrl + (embedUrl.includes("?") ? "&" : "?") + "enablejsapi=1" 
      : embedUrl;

    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-3xl overflow-hidden border border-border/80 bg-black aspect-video w-full shadow-lg">
          <iframe
            ref={iframeRef}
            src={finalEmbedUrl}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="w-full h-full border-0"
          />
        </div>

        <Card className="rounded-3xl border-border/80 bg-card p-5 shadow-xs flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs px-2.5 py-0.5">Video bài giảng</Badge>
          </div>
          <h1 className="text-xl sm:text-2xl font-display font-bold leading-snug tracking-tight text-foreground">
            {title}
          </h1>
          {description && (
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-3">
              {description}
            </p>
          )}
          {progressPct !== null && (
            <div className="flex items-center gap-3 pt-2 border-t border-border/40">
              <span className="text-xs font-medium text-muted-foreground">Tiến độ xem:</span>
              <Progress value={progressPct} className="h-1.5 rounded-full flex-1" />
              <span className="tabular text-xs text-progress-text font-bold">
                {progressPct}%
              </span>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // ── Native video (uploaded file or direct URL) ─────────────────────────────
  if (directUrl) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-3xl overflow-hidden border border-border/80 bg-black shadow-lg">
          <video
            ref={videoRef}
            src={directUrl}
            controls
            className="w-full max-h-[70vh]"
            onTimeUpdate={(e) => scheduleProgressSave(e.currentTarget.currentTime)}
            onPause={(e) => {
              if (saveTimer) clearTimeout(saveTimer);
              startTransition(async () => {
                await updateProgress(itemId, Math.floor(e.currentTarget.currentTime));
              });
            }}
          >
            Trình duyệt không hỗ trợ phát video.
          </video>
        </div>

        <Card className="rounded-3xl border-border/80 bg-card p-5 shadow-xs flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs px-2.5 py-0.5">Video tải lên</Badge>
          </div>
          <h1 className="text-xl sm:text-2xl font-display font-bold leading-snug tracking-tight text-foreground">
            {title}
          </h1>
          {description && (
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-3">
              {description}
            </p>
          )}
          {progressPct !== null && (
            <div className="flex items-center gap-3 pt-2 border-t border-border/40">
              <span className="text-xs font-medium text-muted-foreground">Tiến độ xem:</span>
              <Progress value={progressPct} className="h-1.5 rounded-full flex-1" />
              <span className="tabular text-xs text-progress-text font-bold">
                {progressPct}%
              </span>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // ── No playable source ────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-4">
      {thumbnailUrl && (
        <div className="relative aspect-video rounded-3xl overflow-hidden border border-border bg-muted">
          <Image src={thumbnailUrl} alt="" fill className="object-cover" />
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <AlertCircle className="size-12 text-white/70" />
          </div>
        </div>
      )}
      <Card className="rounded-3xl border border-dashed border-border/80 bg-card p-8 flex flex-col items-center gap-3.5 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground/50">
          <Video className="size-7" />
        </div>
        <div>
          <h1 className="text-lg font-display font-semibold text-foreground">{title}</h1>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            Video này không có luồng phát trực tiếp. Bạn có thể mở liên kết gốc để xem.
          </p>
        </div>
        {(directUrl || embedUrl) && (
          <Button asChild className="rounded-xl gap-2 shadow-xs mt-2">
            <a
              href={directUrl ?? embedUrl ?? "#"}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="size-4" />
              Mở liên kết gốc
            </a>
          </Button>
        )}
      </Card>
    </div>
  );
}
