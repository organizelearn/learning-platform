import { lazy, Suspense, useCallback, useRef, useState } from "react";
import { ExternalLink, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { attempt, call, fileUrl, titleOf, type Anchor, type Item } from "./bridge";
import Reader, { type Snippet } from "./reader";

const Pdf = lazy(() => import("./pdf"));

function Player({ item, seek, place }: { item: Item; seek?: number; place: (at: Anchor) => void }) {
  const { id } = item;
  const total = item.position?.total;
  const saved = item.position?.seconds ?? 0;
  const [start] = useState(seek ?? (total && saved >= total - 5 ? 0 : saved));
  const last = useRef(start);
  const report = (media: HTMLMediaElement, now: boolean) => {
    const seconds = Math.floor(media.currentTime);
    place({ seconds });
    if (seconds === last.current || (!now && Math.abs(seconds - last.current) < 15)) return;
    last.current = seconds;
    const length = Number.isFinite(media.duration) ? Math.ceil(media.duration) : undefined;
    void attempt(() => call("update", id, { position: { seconds, ...(length ? { total: length } : {}) } }));
  };
  const props = {
    src: fileUrl(item),
    controls: true,
    onLoadedMetadata: (e: React.SyntheticEvent<HTMLMediaElement>) => {
      if (start) e.currentTarget.currentTime = start;
    },
    onTimeUpdate: (e: React.SyntheticEvent<HTMLMediaElement>) => report(e.currentTarget, false),
    onPause: (e: React.SyntheticEvent<HTMLMediaElement>) => report(e.currentTarget, true),
  };
  return item.view === "video"
    ? <video {...props} className="max-h-[78dvh] w-full rounded-xl border bg-black" />
    : <audio {...props} className="w-full" />;
}

export default function Viewer({ item, items, targetHash, hashNonce, tocOpen, setTocOpen, onTocCount, openItem, seek, jumps, place, compose }: {
  item: Item;
  items?: Item[];
  targetHash?: string;
  hashNonce?: number;
  tocOpen?: boolean;
  setTocOpen?: (open: boolean) => void;
  onTocCount?: (count: number, wide: boolean) => void;
  openItem?: (id: string, hash?: string) => void;
  // Where a note points to.
  seek?: Anchor;
  // How many times a note was followed: the same note can be followed twice.
  jumps: number;
  place: (at: Anchor) => void;
  compose: (snippet: Snippet) => void;
}) {
  const { id, view } = item;
  const save = useCallback(async (page: number, total: number) => {
    place({ page });
    return (await attempt(async () => (await call("update", id, { position: { page, total } }), true))) ?? false;
  }, [id, place]);
  if (item.kind === "link")
    return (
      <div className="grid justify-items-start gap-3 rounded-xl border bg-card p-6">
        <p className="break-all">{item.url}</p>
        <Button onClick={() => attempt(() => call("openLink", id))}><ExternalLink /> Mở trong trình duyệt</Button>
        <small className="text-muted-foreground">Thư viện không tự tải trang này.</small>
      </div>
    );
  if (view === "markdown" || view === "text")
    return (
      <Reader
        key={id}
        item={item}
        items={items}
        targetHash={targetHash}
        hashNonce={hashNonce}
        tocOpen={tocOpen}
        setTocOpen={setTocOpen}
        onTocCount={onTocCount}
        openItem={openItem}
        compose={compose}
      />
    );
  if (item.missing) return null;
  if (view === "pdf")
    return (
      <Suspense fallback={<p className="p-8 text-center text-muted-foreground">Đang mở trình đọc…</p>}>
        <Pdf key={jumps} file={fileUrl(item)} place={seek?.page ?? item.position?.page ?? null} save={save} />
      </Suspense>
    );
  if (view === "image")
    // eslint-disable-next-line @next/next/no-img-element -- this window has no Next.js
    return <img src={fileUrl(item)} alt={titleOf(item)} className="max-h-[80dvh] w-full rounded-xl border bg-muted object-contain" />;
  if (view === "video" || view === "audio") return <Player key={jumps} item={item} seek={seek?.seconds} place={place} />;
  return (
    <div className="grid justify-items-start gap-3 rounded-xl border bg-card p-6">
      <p>Loại tệp này mở bằng ứng dụng khác trên máy.</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => attempt(() => call("openFile", id))}><ExternalLink /> Mở tệp</Button>
        <Button variant="outline" onClick={() => attempt(() => call("showFile", id))}><FolderOpen /> Hiện trong Explorer</Button>
      </div>
    </div>
  );
}
