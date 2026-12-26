"use client";

import dynamic from "next/dynamic";
import { Download, ExternalLink } from "lucide-react";
import { humanSize } from "@/lib/detect";
import { Button } from "../ui/button";
import type { DetailItem } from "./load";

const PdfReader = dynamic(() => import("./pdf-reader"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-muted-foreground">Đang mở trình đọc…</p>,
});

export function DocumentDetail({ item }: { item: DetailItem }) {
  const { file, link, mime, type } = item;
  return (
    <div className="grid gap-4">
      {file && mime === "application/pdf" && <PdfReader item={item} file={file} />}
      {file && type === "image" && (
        // Private files need this browser's session, not the Next image proxy.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={file} alt={item.title} className="max-h-[80dvh] w-full rounded-xl border bg-muted object-contain" />
      )}
      {!file && type === "image" && link && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={link} alt={item.title} referrerPolicy="no-referrer" className="max-h-[80dvh] w-full rounded-xl border bg-muted object-contain" />
      )}
      {file && mime?.startsWith("audio/") && <audio controls src={file} className="w-full" />}
      <div className="flex flex-wrap items-center gap-2">
        {file && (
          <>
            <Button asChild variant="outline"><a href={file} target="_blank" rel="noreferrer"><ExternalLink /> Mở tệp</a></Button>
            <Button asChild variant="outline"><a href={file + "?download"} download><Download /> Tải xuống {humanSize(item.size)}</a></Button>
          </>
        )}
        {link && <Button asChild variant="outline"><a href={link} target="_blank" rel="noreferrer"><ExternalLink /> Mở liên kết gốc</a></Button>}
        {!file && !link && <p className="text-muted-foreground">Mục này không có tệp hay liên kết.</p>}
      </div>
      {link && <p className="break-all text-meta text-muted-foreground">{link}</p>}
    </div>
  );
}
