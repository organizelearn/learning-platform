"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "../ui/button";
import type { DetailItem } from "./load";
import { useProgress } from "./use-progress";

const YOUTUBE = "https://www.youtube-nocookie.com";
const clock = (s: number) =>
  [s >= 3600 ? Math.floor(s / 3600) : -1, Math.floor(s / 60) % 60, s % 60]
    .filter((n) => n >= 0).map((n, i) => (i ? String(n).padStart(2, "0") : n)).join(":");

export function VideoDetail({ item }: { item: DetailItem }) {
  const { save, error } = useProgress(item.id);
  // The page refreshes after each save. The player keeps the place it opened with.
  const [start] = useState(() =>
    item.progressCurrent && item.progressTotal && item.progressCurrent >= item.progressTotal - 5 ? 0 : item.progressCurrent ?? 0);
  const last = useRef(start);
  const frame = useRef<HTMLIFrameElement>(null);

  // Every 15 seconds while playing, and at once when it stops.
  const report = useCallback((at: number, length: number | undefined, now: boolean) => {
    const seconds = Math.floor(at);
    if (seconds === last.current || (!now && Math.abs(seconds - last.current) < 15)) return;
    last.current = seconds;
    void save(seconds, length && Number.isFinite(length) ? Math.ceil(length) : undefined);
  }, [save]);

  const youtube = item.video?.provider === "youtube";
  useEffect(() => {
    if (!youtube) return;
    let length: number | undefined, at = 0;
    const hear = (event: MessageEvent) => {
      if (event.origin !== YOUTUBE || event.source !== frame.current?.contentWindow) return;
      try {
        const { info } = JSON.parse(event.data);
        if (typeof info?.duration === "number" && info.duration > 0) length = info.duration;
        if (typeof info?.currentTime === "number") at = info.currentTime;
        if (at > 0) report(at, length, info?.playerState === 0 || info?.playerState === 2);
      } catch { /* Not a player message. */ }
    };
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, [youtube, report]);

  const id = item.video && encodeURIComponent(item.video.videoId);
  const src = item.video && (youtube
    ? `${YOUTUBE}/embed/${id}?enablejsapi=1&rel=0&start=${start}`
    : `https://player.vimeo.com/video/${id}?dnt=1#t=${start}s`);
  return (
    <div className="grid gap-4">
      {src ? (
        <iframe ref={frame} src={src} title={item.title} allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
          allow="encrypted-media; fullscreen; picture-in-picture" className="aspect-video w-full rounded-xl border bg-black"
          onLoad={() => youtube && frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening" }), YOUTUBE)} />
      ) : item.file ? (
        <video src={item.file} controls className="max-h-[75dvh] w-full rounded-xl border bg-black"
          onLoadedMetadata={(e) => { if (start) e.currentTarget.currentTime = start; }}
          onTimeUpdate={(e) => report(e.currentTarget.currentTime, e.currentTarget.duration, false)}
          onPause={(e) => report(e.currentTarget.currentTime, e.currentTarget.duration, true)} />
      ) : (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">Không phát được video này tại đây.</p>
      )}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        {item.link && <Button asChild variant="outline"><a href={item.link} target="_blank" rel="noreferrer"><ExternalLink /> Mở liên kết gốc</a></Button>}
        {item.file && <Button asChild variant="outline"><a href={item.file + "?download"} download>Tải xuống</a></Button>}
        {!!item.progressCurrent && (
          <span className="tabular text-meta text-progress-text">
            Đã xem tới {clock(item.progressCurrent)}{item.progressTotal ? " / " + clock(item.progressTotal) : ""}
          </span>
        )}
      </div>
      {item.video?.provider === "vimeo" && <p className="text-meta text-muted-foreground">Vị trí xem của Vimeo chưa tự lưu.</p>}
    </div>
  );
}
