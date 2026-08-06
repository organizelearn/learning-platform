"use client";

import { useRef, useState, useEffect, useTransition } from "react";
import Image from "next/image";
import { PlayCircle, AlertCircle, ExternalLink } from "lucide-react";
import { updateProgress } from "@/app/actions/items";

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

  function scheduleProgressSave(seconds: number) {
    if (saveTimer) clearTimeout(saveTimer);
    const t = setTimeout(() => {
      startTransition(async () => {
        await updateProgress(itemId, Math.floor(seconds));
      });
    }, 2000);
    setSaveTimer(t);
  }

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
  }, [embedUrl]);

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
      <div className="flex flex-col gap-3">
        <div className="rounded-xl overflow-hidden border border-border bg-black aspect-video w-full shadow-lg">
          <iframe
            ref={iframeRef}
            src={finalEmbedUrl}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="w-full h-full border-0"
          />
        </div>

        <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-2">
          <h1 className="text-card font-display font-semibold leading-snug">{title}</h1>
          {description && (
            <p className="text-meta text-muted-foreground leading-relaxed line-clamp-3">
              {description}
            </p>
          )}
          {progressPct !== null && (
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-1.5 rounded-full bg-progress-track overflow-hidden">
                <div
                  className="h-full bg-progress rounded-full transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="tabular text-utility text-progress-text font-medium">
                {progressPct}%
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Native video (uploaded file or direct URL) ─────────────────────────────
  if (directUrl) {
    return (
      <div className="flex flex-col gap-3">
        <div className="rounded-xl overflow-hidden border border-border bg-black shadow-lg">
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

        <div className="rounded-xl border border-border bg-card p-4 flex flex-col gap-2">
          <h1 className="text-card font-display font-semibold leading-snug">{title}</h1>
          {description && (
            <p className="text-meta text-muted-foreground leading-relaxed line-clamp-3">
              {description}
            </p>
          )}
          {progressPct !== null && (
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 h-1.5 rounded-full bg-progress-track overflow-hidden">
                <div
                  className="h-full bg-progress rounded-full transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="tabular text-utility text-progress-text font-medium">
                {progressPct}%
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── No playable source ────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-3">
      {thumbnailUrl && (
        <div className="relative aspect-video rounded-xl overflow-hidden border border-border bg-muted">
          <Image src={thumbnailUrl} alt="" fill className="object-cover" />
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <AlertCircle className="size-12 text-white/70" />
          </div>
        </div>
      )}
      <div className="rounded-xl border border-border bg-card p-6 flex flex-col items-center gap-3 text-center">
        <PlayCircle className="size-12 text-muted-foreground/30" strokeWidth={1} />
        <div>
          <h1 className="text-card font-display font-semibold">{title}</h1>
          <p className="text-meta text-muted-foreground mt-1">
            Video này không có nguồn phát. Bạn có thể mở liên kết gốc.
          </p>
        </div>
        {(directUrl || embedUrl) && (
          <a
            href={directUrl ?? embedUrl ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-meta bg-primary text-primary-foreground hover:bg-primary/80 transition-colors"
          >
            <ExternalLink className="size-4" />
            Mở liên kết gốc
          </a>
        )}
      </div>
    </div>
  );
}
