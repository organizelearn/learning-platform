"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { createFromText, createUploadItems, finalizeUploads } from "@/app/actions/items";
import { editLibrary } from "@/app/actions/library";
import { detectFromText, humanSize } from "@/lib/detect";
import type { UploadTarget } from "@/lib/storage";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Textarea } from "./ui/textarea";

type Upload = { id: string; file: File };
const modes = { text: "Thêm nhanh", files: "Tệp", board: "Canvas", collection: "Bộ sưu tập" };
const names = { book: "Sách", image: "Hình ảnh", document: "Tài liệu", note: "Ghi chú", video: "Video" };

export function QuickAdd({ compact, initial = "text" }: {
  compact?: boolean;
  initial?: keyof typeof modes;
}) {
  const router = useRouter();
  const [open, show] = useState(false);
  const [mode, select] = useState(initial);
  const [text, change] = useState("");
  const [files, setFiles] = useState<Upload[]>([]);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [id, setId] = useState("");

  async function upload() {
    const prepared = await createUploadItems(files.map(({ id, file }) => ({
      id, filename: file.name, mime: file.type || "application/octet-stream", size: file.size,
    })));
    if (!prepared.ok) throw Error(prepared.error);
    const res = await fetch("/api/upload/presign", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: files.map((f) => f.id) }),
    });
    const { targets, error } = await res.json();
    if (!res.ok) throw Error(error);
    const done: string[] = [];
    for (const { file, id } of files) {
      const target: UploadTarget = targets.find((t: Upload) => t.id === id);
      if (!target) continue;
      const put = await fetch(target.url, {
        method: target.method, headers: target.headers, body: file,
      }).catch(() => null);
      if (put?.ok || (put?.status === 409 && target.url.startsWith("/api/upload/local?"))) done.push(id);
    }
    if (done.length) await finalizeUploads(done);
    setFiles(files.filter((f) => !done.includes(f.id)));
    if (done.length < files.length) throw Error("Một số tệp chưa tải được. Bấm lưu để thử lại.");
    return "/";
  }
  async function submit() {
    if (busy) return;
    wait(true);
    fail("");
    try {
      let path: string;
      if (mode === "files") path = await upload();
      else if (mode === "text") {
        const result = await createFromText({ id, text });
        if (!result.ok) throw Error(result.error);
        path = result.href;
      } else {
        const result = await editLibrary({ op: mode, id, title: text });
        if (!result.ok) throw Error(result.error);
        path = mode === "board" ? "/canvas" : "/bo-suu-tap";
      }
      toast.success("Đã thêm vào thư viện");
      show(false);
      setFiles([]);
      change("");
      router.push(path);
      router.refresh();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Chưa lưu được, hãy thử lại.");
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (busy) return;
      if (value) { setId(crypto.randomUUID()); fail(""); }
      show(value);
    }}>
      <DialogTrigger asChild>
        <Button aria-label="Thêm mục" className={compact ? "size-12 rounded-full shadow-lg" : "h-10 px-4"}>
          <Plus />{!compact && "Thêm mục"}
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-auto sm:max-w-lg">
        <DialogTitle>Thêm vào thư viện</DialogTitle>
        <div className="flex flex-wrap gap-1">
          {Object.entries(modes).map(([key, title]) => (
            <Button disabled={busy} key={key} variant={mode === key ? "secondary" : "ghost"}
              onClick={() => { select(key as keyof typeof modes); fail(""); change(""); }}>
              {title}
            </Button>
          ))}
        </div>
        {mode === "files" ? (
          <label className="grid cursor-pointer gap-2 rounded-xl border border-dashed p-5">
            <Upload className="text-primary" /> Chọn tệp trên máy
            <input type="file" multiple disabled={busy} className="w-full" onChange={(e) =>
              setFiles(Array.from(e.target.files ?? [], (file) => ({ id: crypto.randomUUID(), file })))} />
            {files.map(({ id, file }) => <small className="break-all" key={id}>{file.name} · {humanSize(file.size)}</small>)}
          </label>
        ) : (
          <>
            <Textarea aria-label="Nội dung" autoFocus value={text} disabled={busy}
              maxLength={mode === "text" ? 20000 : 150} onChange={(e) => change(e.target.value)}
              placeholder={mode === "text" ? "Dán liên kết, mã ISBN hoặc viết ghi chú…" : "Nhập tên…"} />
            {mode === "text" && text.trim() && <small>Loại mục · {names[detectFromText(text).type]}</small>}
          </>
        )}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <Button disabled={busy || (mode === "files" ? !files.length : !text.trim())} onClick={submit}>
          {busy ? "Đang lưu…" : "Lưu vào thư viện"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
