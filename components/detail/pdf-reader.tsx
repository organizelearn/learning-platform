"use client";

import { pdfjs } from "react-pdf";
import type { DetailItem } from "./load";
import PdfView from "./pdf-view";
import { useProgress } from "./use-progress";

// Bundled with the app: opening a private file must not call another site.
pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export default function PdfReader({ item, file }: { item: DetailItem; file: string }) {
  const { save, error } = useProgress(item.id);
  return <PdfView file={file} place={item.progressCurrent} save={save} error={error} />;
}
